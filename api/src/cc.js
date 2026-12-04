// Engezny Control Center: privacy-safe usage analytics on free D1.
// No cookies, no stored IPs, no visitor ids across days. A visitor is a salted hash of (day + ip + user agent) kept for 2 days only, to count each visitor once per day.
// Everything else is a daily aggregate (a number per day, kind and key). Search words are stored anonymously and never linked to an account.
const KINDS = new Set(['pv', 'to', 'crs', 'q', 'q0', 'ft']);
const cairoDay = (off = 0) => new Date(Date.now() + 2 * 3600 * 1000 - off * 86400000).toISOString().slice(0, 10);
const cairoHour = () => String(new Date(Date.now() + 2 * 3600 * 1000).getUTCHours()).padStart(2, '0');
let ready = false;
export async function ensureCC(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS ev_cnt (day TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, kind, key))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS ev_day (day TEXT PRIMARY KEY, visitors INTEGER NOT NULL DEFAULT 0, pv INTEGER NOT NULL DEFAULT 0, dur INTEGER NOT NULL DEFAULT 0, bounces INTEGER NOT NULL DEFAULT 0, ret INTEGER NOT NULL DEFAULT 0)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS ev_vis (day TEXT NOT NULL, h TEXT NOT NULL, first INTEGER NOT NULL, last INTEGER NOT NULL, pv INTEGER NOT NULL DEFAULT 0, lp TEXT NOT NULL DEFAULT \'\', seen TEXT NOT NULL DEFAULT \'\', PRIMARY KEY (day, h))'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS cc_sugg (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, title TEXT NOT NULL, problem TEXT NOT NULL, evidence TEXT NOT NULL, solution TEXT NOT NULL, impact TEXT NOT NULL, prio TEXT NOT NULL, status TEXT NOT NULL DEFAULT \'new\', note TEXT NOT NULL DEFAULT \'\', upd INTEGER NOT NULL, sig TEXT NOT NULL DEFAULT \'\')'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS cc_alert (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, kind TEXT NOT NULL, sev TEXT NOT NULL, title TEXT NOT NULL, detail TEXT NOT NULL, starred INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL DEFAULT 0, sig TEXT NOT NULL DEFAULT \'\')'),
  ]);
  ready = true;
}
const clean = (s, n) => String(s == null ? '' : s).normalize('NFKC').replace(/[\u0000-\u001f\u007f<>"'`\\]/g, '').trim().slice(0, n);
async function visHash(env, day, ip, ua) {
  const b = new TextEncoder().encode((env.SESSION_SECRET || 'x') + '|v|' + day + '|' + ip + '|' + String(ua).slice(0, 120));
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 9).map((x) => x.toString(16).padStart(2, '0')).join('');
}
// terms that look personal are never stored: emails, links, long digit runs, very long text
const sensitive = (t) => /@|https?:|www\.|\d{5,}|[a-z0-9]{28,}/i.test(t);
const routeKey = (k) => clean(k, 60).replace(/[^\w\u0600-\u06FF/.-]/g, '').slice(0, 50) || 'home';

/** POST /api/ev  body {e:[{t,k,z}]} (max 12). Returns quickly; never errors the page. */
export async function ccTrack(env, req, limited) {
  let b = null; try { b = await req.json(); } catch { return { ok: true, n: 0 }; }
  const ev = Array.isArray(b && b.e) ? b.e.slice(0, 12) : [];
  if (!ev.length) return { ok: true, n: 0 };
  const ip = req.headers.get('CF-Connecting-IP') || 'x';
  if (await limited(env, 'ev:' + ip, 240, 3600000)) return { ok: true, n: 0 };
  await ensureCC(env);
  const day = cairoDay(), t = Date.now(); const h = await visHash(env, day, ip, req.headers.get('User-Agent') || '');
  const st = [];
  // visitor row: first event of the day creates it
  let v = await env.DB.prepare('SELECT first,last,pv,lp,seen FROM ev_vis WHERE day=? AND h=?').bind(day, h).first();
  const isNew = !v;
  if (isNew) {
    // returning = the same hash existed yesterday (hashes rotate daily, so this uses the day-before row only while it still exists, and only a boolean is kept)
    st.push(env.DB.prepare('INSERT OR IGNORE INTO ev_vis (day,h,first,last,pv,lp,seen) VALUES (?,?,?,?,0,\'\',\'\')').bind(day, h, t, t));
    st.push(env.DB.prepare('INSERT INTO ev_day (day, visitors) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET visitors = visitors + 1').bind(day));
    v = { first: t, last: t, pv: 0, lp: '', seen: '' };
  }
  const add = (kind, key, n = 1) => st.push(env.DB.prepare('INSERT INTO ev_cnt (day,kind,key,n) VALUES (?,?,?,?) ON CONFLICT(day,kind,key) DO UPDATE SET n = n + ?').bind(day, kind, key, n, n));
  let pv = v.pv, lp = v.lp, seen = v.seen, pvAdd = 0, counted = 0;
  for (const e of ev) {
    const kind = e && e.t; if (!KINDS.has(kind)) continue;
    if (kind === 'pv') {
      const k = routeKey(e.k); if (k === lp) continue;
      add('pv', k); pvAdd++; pv++; counted++;
      if (lp) add('flow', lp + '>' + k);
      else add('entry', k);
      lp = k;
    } else if (kind === 'to' || kind === 'crs' || kind === 'ft') {
      const k = clean(e.k, 40).replace(/[^\w\u0600-\u06FF.-]/g, ''); if (!k) continue;
      const mark = kind + ':' + k + ';'; if (kind !== 'ft' && seen.includes(mark)) continue; // a tool or course counts once per visitor per day
      if (seen.length < 900) seen += mark; add(kind, k); counted++;
    } else if (kind === 'q') {
      const term = clean(e.k, 40).toLowerCase(); if (term.length < 2 || sensitive(term)) continue;
      const mark = 'q:' + term + ';'; if (seen.includes(mark)) continue; if (seen.length < 900) seen += mark;
      add(Number(e.z) === 0 ? 'q0' : 'q', term); counted++;
    }
  }
  if (!counted) { if (isNew) await env.DB.batch(st); return { ok: true, n: 0 }; }
  const dur = Math.max(0, Math.min(t - v.last, 30 * 60000)); const hr = cairoHour();
  if (pvAdd) { add('hour', hr, pvAdd); st.push(env.DB.prepare('INSERT INTO ev_day (day, pv) VALUES (?,?) ON CONFLICT(day) DO UPDATE SET pv = pv + ?').bind(day, pvAdd, pvAdd)); }
  // bounce = a visitor with exactly one page view; session length = sum of gaps between events (each gap capped at 30 min)
  const bDelta = (v.pv === 0 && pv === 1 ? 1 : 0) + (v.pv === 1 && pv > 1 ? -1 : 0);
  st.push(env.DB.prepare('UPDATE ev_day SET dur = dur + ?, bounces = bounces + ? WHERE day=?').bind(dur, bDelta, day));
  st.push(env.DB.prepare('UPDATE ev_vis SET last=?, pv=?, lp=?, seen=? WHERE day=? AND h=?').bind(t, pv, lp, seen, day, h));
  if (Math.random() < 0.03) { st.push(env.DB.prepare('DELETE FROM ev_vis WHERE day < ?').bind(cairoDay(1))); st.push(env.DB.prepare('DELETE FROM ev_cnt WHERE day < ?').bind(cairoDay(400))); }
  await env.DB.batch(st);
  return { ok: true, n: counted };
}

const dayOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
function range(url) {
  const p = url.searchParams.get('p') || '7';
  let from, to = cairoDay();
  if (p === 'today') from = to; else if (p === 'year') from = to.slice(0, 4) + '-01-01';
  else if (p === 'custom') { from = url.searchParams.get('from'); to = url.searchParams.get('to'); if (!dayOk(from) || !dayOk(to) || from > to) { from = cairoDay(6); to = cairoDay(); } if ((Date.parse(to) - Date.parse(from)) / 86400000 > 800) from = cairoDay(799); }
  else { const n = Math.min(400, Math.max(1, Number(p) || 7)); from = cairoDay(n - 1); }
  return { from, to };
}
const days = (from, to) => { const o = []; for (let t = Date.parse(from); t <= Date.parse(to); t += 86400000) o.push(new Date(t).toISOString().slice(0, 10)); return o; };

/** Everything shown on the Overview page, for one period. Only real recorded numbers; "since" says when each series started. */
export async function ccOverview(env, url) {
  await ensureCC(env); const { from, to } = range(url);
  const all = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).all()).results || [];
  const top = (kind, lim = 10) => all('SELECT key, SUM(n) n FROM ev_cnt WHERE kind=? AND day BETWEEN ? AND ? GROUP BY key ORDER BY n DESC, key LIMIT ?', kind, from, to, lim);
  const daily = await all('SELECT day, visitors, pv, dur, bounces FROM ev_day WHERE day BETWEEN ? AND ? ORDER BY day', from, to);
  const hits = await all('SELECT day, hits FROM stats WHERE day BETWEEN ? AND ? ORDER BY day', from, to);
  const sum = daily.reduce((a, d) => ({ v: a.v + d.visitors, pv: a.pv + d.pv, dur: a.dur + d.dur, b: a.b + d.bounces }), { v: 0, pv: 0, dur: 0, b: 0 });
  const since = (await env.DB.prepare('SELECT MIN(day) d FROM ev_day').first() || {}).d || null;
  const sinceHits = (await env.DB.prepare('SELECT MIN(day) d FROM stats').first() || {}).d || null;
  const sc = async (sql) => (await env.DB.prepare(sql).first() || {}).n || 0;
  const tools = await sc('SELECT COUNT(*) n FROM tools WHERE hidden=0'), cats = await sc('SELECT COUNT(*) n FROM cats WHERE hidden=0');
  const sessionsPer = daily.length ? daily.map((d) => d.visitors) : [];
  const hourRows = await top('hour', 24), pageTop = await top('pv', 12);
  const pagesLow = await all('SELECT key, SUM(n) n FROM ev_cnt WHERE kind=\'pv\' AND day BETWEEN ? AND ? GROUP BY key ORDER BY n ASC, key LIMIT 8', from, to);
  const dd = days(from, to); const byDay = Object.fromEntries(daily.map((d) => [d.day, d])); const hitDay = Object.fromEntries(hits.map((d) => [d.day, d.hits]));
  return {
    ok: true, from, to, since, sinceHits,
    totals: { visitors_sum: sum.v, pageviews: sum.pv, avg_session_sec: sum.v ? Math.round(sum.dur / sum.v / 1000) : null, bounce_rate: sum.v ? Math.round((sum.b / sum.v) * 100) : null, pv_per_visit: sum.v ? Math.round((sum.pv / sum.v) * 10) / 10 : null, site_visits: hits.reduce((a, d) => a + d.hits, 0), sessions_note: 'visitors are counted once per day; the same person on two days counts twice' },
    series: dd.map((d) => ({ day: d, visitors: byDay[d] ? byDay[d].visitors : 0, pv: byDay[d] ? byDay[d].pv : 0, visits: hitDay[d] || 0 })),
    top: { pages: pageTop, pages_low: pagesLow, tools: await top('to'), courses: await top('crs'), searches: await top('q'), searches_none: await top('q0'), features: await top('ft'), entry: await top('entry', 6), flow: await top('flow', 10) },
    hours: hourRows, content: { tools, cats }, collecting: !since,
  };
}
export const ccRange = range;

// ---- private admin notes about an account (never shown to the user) ----
export async function ccNotes(env) { await ensureCC(env); await env.DB.prepare('CREATE TABLE IF NOT EXISTS cc_note (uid TEXT PRIMARY KEY, note TEXT NOT NULL, upd INTEGER NOT NULL)').run(); return { ok: true, notes: ((await env.DB.prepare('SELECT uid, note, upd FROM cc_note').all()).results || []) }; }
export async function ccSetNote(env, req) {
  await ensureCC(env); await env.DB.prepare('CREATE TABLE IF NOT EXISTS cc_note (uid TEXT PRIMARY KEY, note TEXT NOT NULL, upd INTEGER NOT NULL)').run();
  let b = null; try { b = await req.json(); } catch { return [{ ok: false, error: 'bad_value' }, 400]; }
  const uid = typeof b.id === 'string' && /^u_[A-Za-z0-9]{6,40}$/.test(b.id) ? b.id : ''; const note = typeof b.note === 'string' ? b.note.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, 1000) : null;
  if (!uid || note === null) return [{ ok: false, error: 'bad_value' }, 400];
  const t = Date.now();
  if (!note.trim()) await env.DB.prepare('DELETE FROM cc_note WHERE uid=?').bind(uid).run(); else await env.DB.prepare('INSERT OR REPLACE INTO cc_note (uid,note,upd) VALUES (?,?,?)').bind(uid, note, t).run();
  await env.DB.prepare('INSERT INTO audit (ts,action,target,detail) VALUES (?,?,?,?)').bind(t, 'user_note', 'user:' + uid, note.trim() ? 'note saved' : 'note removed').run();
  return [{ ok: true }, 200];
}
