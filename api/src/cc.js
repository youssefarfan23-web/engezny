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

// ---- AI Insights: suggestions only. Reads aggregated numbers, writes ONLY into cc_sugg. It never edits site data. ----
const STATUSES = ['new', 'accepted', 'rejected', 'postponed', 'in_progress', 'done'];
const MIN_VISITORS = 30; // below this the numbers are too small to say anything honest
async function aggregate(env, accountsStats) {
  const all = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).all()).results || [];
  const w = (a, b) => [cairoDay(a), cairoDay(b)];
  const [f1, t1] = w(6, 0), [f0, t0] = w(13, 7);
  const sumD = async (f, t) => (await env.DB.prepare('SELECT COALESCE(SUM(visitors),0) v, COALESCE(SUM(pv),0) pv, COALESCE(SUM(bounces),0) b FROM ev_day WHERE day BETWEEN ? AND ?').bind(f, t).first()) || { v: 0, pv: 0, b: 0 };
  const cur = await sumD(f1, t1), prev = await sumD(f0, t0);
  const top = (kind, f, t, lim = 8) => all('SELECT key, SUM(n) n FROM ev_cnt WHERE kind=? AND day BETWEEN ? AND ? GROUP BY key ORDER BY n DESC LIMIT ?', kind, f, t, lim);
  const since = (await env.DB.prepare('SELECT MIN(day) d FROM ev_day').first() || {}).d || null;
  const days = since ? Math.min(14, Math.floor((Date.parse(cairoDay()) - Date.parse(since)) / 86400000) + 1) : 0;
  return { cur, prev, days, since, q0: await top('q0', f1, t1), q: await top('q', f1, t1), pages: await top('pv', f1, t1, 30), feat: await top('ft', f1, t1), tools: await top('to', f1, t1), accounts: accountsStats || null };
}
const NAVAR = { cats: 'التصنيفات', profs: 'التخصصات', foryou: 'ليك', newest: 'جديد الأسبوع', prompt: 'مولد البرومبت', learn: 'تعلّم مهارات', top: 'الأكثر استخدامًا', stacks: 'ستاكات', favs: 'المفضلة' };
const NAV = ['cats', 'profs', 'foryou', 'newest', 'prompt', 'learn', 'top', 'stacks', 'favs'];
/** Rules over real numbers. Each suggestion carries the numbers it came from. Returns [] when there is not enough data. */
export function makeSuggestions(a) {
  const out = []; const add = (sig, prio, title, problem, evidence, solution, impact) => out.push({ sig, prio, title, problem, evidence, solution, impact });
  if (!a || a.cur.v < MIN_VISITORS) return { enough: false, need: MIN_VISITORS, have: a ? a.cur.v : 0, items: [] };
  const bounce = Math.round((a.cur.b / a.cur.v) * 100);
  if (bounce >= 60) add('bounce', bounce >= 75 ? 'high' : 'medium', 'نسبة كبيرة بتغادر بعد صفحة واحدة', `${bounce}% من الزوار شافوا صفحة واحدة بس وخرجوا.`, `آخر 7 أيام: ${a.cur.v} زائر، ${a.cur.pv} صفحة، ${a.cur.b} مغادرة بعد صفحة واحدة.`, 'راجع أول شاشة: وضّح فايدة الموقع وحط اختصارات للأقسام الأشهر فوق، وتأكد إن البحث ظاهر.', 'زيادة عدد الصفحات لكل زيارة');
  if (a.prev.v >= 20) {
    const ch = Math.round(((a.cur.v - a.prev.v) / a.prev.v) * 100);
    if (ch <= -40) add('traffic_down', 'high', 'انخفاض مفاجئ في الزوار', `الزوار نقصوا ${Math.abs(ch)}% عن الأسبوع اللي قبله.`, `${a.cur.v} زائر هذا الأسبوع مقابل ${a.prev.v} الأسبوع الماضي.`, 'راجع آخر تعديلات اتعملت، وتأكد إن الموقع شغال وإن مفيش لينك مهم اتشال.', 'استرجاع الزوار');
    else if (ch >= 40) add('traffic_up', 'low', 'زيادة ملحوظة في الزوار', `الزوار زادوا ${ch}% عن الأسبوع اللي قبله.`, `${a.cur.v} زائر هذا الأسبوع مقابل ${a.prev.v}.`, 'شوف أكتر الصفحات والأدوات اللي اتفتحت وركّز عليها، وتأكد إن الأدوات دي روابطها شغالة.', 'الاستفادة من الزيادة');
  }
  for (const r of a.q0) if (r.n >= 2) add('q0:' + r.key, r.n >= 5 ? 'high' : 'medium', `ناس بتدوّر على "${r.key}" ومش لاقيين نتايج`, `كلمة البحث "${r.key}" اتكررت من غير أي نتيجة.`, `${r.n} مرة بحث بدون نتايج آخر 7 أيام.`, 'لو فيه أداة أو كورس مناسب، ضيفه أو ضيف الكلمة دي كمرادف. ولو مفيش، فكّر تضيف تصنيف أو أداة للموضوع ده.', 'أقل بحث فاشل وزيادة التفاعل');
  const pv = Object.fromEntries(a.pages.map((r) => [r.key.split('/')[0], (a.pages.filter((x) => x.key.split('/')[0] === r.key.split('/')[0]).reduce((s, x) => s + x.n, 0))]));
  if (pv.cat) pv.cats = (pv.cats || 0) + pv.cat;
  const dead = a.cur.v >= 50 ? NAV.filter((k) => !pv[k]) : [];
  if (dead.length) add('nopages', 'medium', 'أقسام معدّاش عليها زيارات', `${dead.length} قسم مفيش عليهم ولا زيارة آخر 7 أيام: ${dead.map((k) => NAVAR[k]).join('، ')}.`, `0 زيارة لكل قسم منهم، ${a.cur.v} زائر الموقع كله.`, 'خلّي الوصول لهم أوضح من الصفحة الرئيسية، أو راجع اسم القسم ومكانه.', 'تفاعل أكتر مع الأقسام');
  const ft = Object.fromEntries(a.feat.map((r) => [r.key, r.n]));
  if (a.cur.v >= 50 && !ft.prompt) add('feat:prompt', 'low', 'مولد البرومبت مش مستخدم', 'محدش استخدم مولد البرومبت آخر 7 أيام.', `0 استخدام، ${a.cur.v} زائر.`, 'وضّح فايدته من الصفحة الرئيسية أو من صفحة الأدوات المرتبطة بيه.', 'استخدام أعلى للميزة');
  if (a.cur.v >= 50 && !ft.fav_add) add('feat:fav', 'low', 'المفضلة مش مستخدمة', 'محدش أضاف أداة للمفضلة آخر 7 أيام.', `0 إضافة للمفضلة، ${a.cur.v} زائر.`, 'خلّي زرار القلب أوضح، أو ذكّر الزائر بفايدة المفضلة لما يفتح أداة.', 'عودة أكتر للموقع');
  const A = a.accounts;
  if (A && A.retN >= 10 && A.ret != null && A.ret < 30) add('retention', 'medium', 'الاحتفاظ بالحسابات ضعيف', `${A.ret}% بس من الحسابات الأقدم من أسبوع رجعت بعد أول يوم.`, `${A.retN} حساب أقدم من أسبوع، ${A.ret}% رجعوا.`, 'فكّر في سبب يخلي المسجّل يرجع: مفضلة متزامنة أوضح، وجديد الأسبوع، وتنبيه بسيط جوه الموقع.', 'عودة أكتر للمسجّلين');
  return { enough: true, items: out };
}
export async function ccInsightsRun(env, accountsStats) {
  await ensureCC(env); const a = await aggregate(env, accountsStats); const r = makeSuggestions(a);
  if (!r.enough) return { ok: true, enough: false, need: r.need, have: r.have, created: 0 };
  const week = cairoDay(0).slice(0, 4) + 'w' + Math.floor(Date.parse(cairoDay()) / (7 * 86400000)); let created = 0; const t = Date.now();
  for (const s of r.items) {
    const sig = s.sig + '@' + week; const ex = await env.DB.prepare(`SELECT id FROM cc_sugg WHERE sig=? OR (substr(sig,1,instr(sig,'@')-1)=? AND status IN ('new','in_progress','postponed'))`).bind(sig, s.sig).first();
    if (ex) continue;
    await env.DB.prepare(`INSERT INTO cc_sugg (ts,title,problem,evidence,solution,impact,prio,status,note,upd,sig) VALUES (?,?,?,?,?,?,?,'new','',?,?)`).bind(t, s.title, s.problem, s.evidence, s.solution, s.impact, s.prio, t, sig).run(); created++;
  }
  return { ok: true, enough: true, created, found: r.items.length };
}
export async function ccInsightsList(env, url) {
  await ensureCC(env); const st = url.searchParams.get('status');
  const rows = (await (STATUSES.includes(st) ? env.DB.prepare('SELECT id,ts,title,problem,evidence,solution,impact,prio,status,note,upd FROM cc_sugg WHERE status=? ORDER BY id DESC LIMIT 200').bind(st) : env.DB.prepare('SELECT id,ts,title,problem,evidence,solution,impact,prio,status,note,upd FROM cc_sugg ORDER BY id DESC LIMIT 200')).all()).results || [];
  const last = (await env.DB.prepare('SELECT MAX(ts) t FROM cc_sugg').first() || {}).t || 0;
  return { ok: true, items: rows, last };
}
export async function ccInsightSet(env, id, req) {
  await ensureCC(env); let b = null; try { b = await req.json(); } catch { return [{ ok: false, error: 'bad_value' }, 400]; }
  if (!Number.isInteger(id) || (b.status !== undefined && !STATUSES.includes(b.status)) || (b.note !== undefined && typeof b.note !== 'string')) return [{ ok: false, error: 'bad_value' }, 400];
  const row = await env.DB.prepare('SELECT id,status FROM cc_sugg WHERE id=?').bind(id).first(); if (!row) return [{ ok: false, error: 'not_found' }, 404];
  const t = Date.now(); const status = b.status || row.status; const note = b.note !== undefined ? b.note.slice(0, 1000) : null;
  await env.DB.prepare('UPDATE cc_sugg SET status=?, note=COALESCE(?, note), upd=? WHERE id=?').bind(status, note, t, id).run();
  await env.DB.prepare('INSERT INTO audit (ts,action,target,detail) VALUES (?,?,?,?)').bind(t, 'insight', 'insight:' + id, status).run();
  return [{ ok: true }, 200];
}
/** Aggregate-only account numbers for insights (no usernames leave this function). Null when the accounts script is unreachable. */
export async function ccAccountsStats(env) {
  if (!env.ADMIN_KEY || !env.ACCOUNTS_URL) return null;
  try {
    const u = await fetch(env.ACCOUNTS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'adminUsers', adminKey: env.ADMIN_KEY }), redirect: 'follow' }).then((r) => r.json());
    if (!u || !u.ok) return null; const t = Date.now(), D = 86400000, us = u.users || [];
    const old = us.filter((x) => t - x.created > 7 * D), kept = old.filter((x) => x.lastSeen && x.lastSeen - x.created > D);
    return { n: us.length, retN: old.length, ret: old.length ? Math.round((kept.length / old.length) * 100) : null };
  } catch { return null; }
}

/** Account actions for the owner admin. The script checks the admin key itself; the key and any new password key never reach the browser or the audit log. */
const UACT = ['ban', 'unban', 'delete', 'rename', 'avatar_clear', 'set_password', 'create'];
const UACT_ERR = { unauthorized: 'users_key_mismatch', unknown_action: 'accounts_script_old', not_found: 'user_not_found', confirm_mismatch: 'confirm_mismatch', username_taken: 'username_taken', bad_request: 'bad_value' };
export async function ccUserAct(env, req) {
  if (!env.ADMIN_KEY || !env.ACCOUNTS_URL) return [{ ok: false, error: 'users_not_configured' }, 503];
  let b = null; try { b = await req.json(); } catch { return [{ ok: false, error: 'bad_value' }, 400]; }
  if (!b || !UACT.includes(b.op)) return [{ ok: false, error: 'bad_value' }, 400];
  const op = b.op, o = { action: 'adminAct', adminKey: env.ADMIN_KEY, op };
  if (op !== 'create') { if (typeof b.id !== 'string' || !/^u_[A-Za-z0-9]{6,40}$/.test(b.id)) return [{ ok: false, error: 'bad_value' }, 400]; o.id = b.id; }
  const str = (v, n) => typeof v === 'string' && v.length <= n;
  if (op === 'delete') { if (!str(b.confirm, 40) || !b.confirm) return [{ ok: false, error: 'bad_value' }, 400]; o.confirm = b.confirm; }
  if (op === 'rename') { if (!str(b.display, 40) || !b.display.trim()) return [{ ok: false, error: 'bad_value' }, 400]; o.display = b.display; }
  if (op === 'set_password' || op === 'create') { if (!str(b.key, 200) || b.key.length < 20) return [{ ok: false, error: 'bad_value' }, 400]; o.key = b.key; }
  if (op === 'set_password' && b.username != null) { if (!str(b.username, 20)) return [{ ok: false, error: 'bad_value' }, 400]; o.username = b.username; }
  if (op === 'create') { if (!str(b.username, 20) || !str(b.display || '', 40)) return [{ ok: false, error: 'bad_value' }, 400]; o.username = b.username; o.display = b.display || b.username; }
  let r = null; try { r = await fetch(env.ACCOUNTS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(o), redirect: 'follow' }).then((x) => x.json()); } catch { /* below */ }
  if (!r) return [{ ok: false, error: 'accounts_unreachable' }, 502];
  if (!r.ok) { const e = String(r.error || ''); return [{ ok: false, error: UACT_ERR[e] || (/^username_/.test(e) ? e : 'accounts_error') }, e === 'unauthorized' || e === 'unknown_action' ? 502 : 400]; }
  await ensureCC(env);
  const target = 'user:' + (o.id || r.id || '-'); const detail = op === 'create' ? 'account created' : op === 'set_password' ? (o.username ? 'temp password + username changed' : 'temp password set') : op;
  await env.DB.prepare('INSERT INTO audit (ts,action,target,detail) VALUES (?,?,?,?)').bind(Date.now(), 'user_act', target, detail).run();
  if (op === 'delete') await env.DB.prepare('DELETE FROM cc_note WHERE uid=?').bind(o.id).run().catch(() => {});
  if (op === 'delete') await env.DB.prepare('DELETE FROM staff WHERE uid=?').bind(o.id).run().catch(() => {}); // a deleted account loses any staff access
  if (op === 'ban') await env.DB.prepare('UPDATE staff SET enabled=0 WHERE uid=?').bind(o.id).run().catch(() => {}); // a banned account is cut off from the admin (owner can re-enable)
  return [{ ok: true, id: r.id || o.id, recoveryCodes: Array.isArray(r.recoveryCodes) ? r.recoveryCodes : undefined }, 200];
}

// ---- smart alerts: rules over real numbers (no guesses). Same alert never repeats on the same day. ----
export async function ccAlertsRun(env) {
  await ensureCC(env);
  const one = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).first()) || {};
  const found = []; const add = (kind, sev, title, detail) => found.push({ kind, sev, title, detail });
  // traffic: yesterday (a full day) vs the average of the 7 days before it
  const y = cairoDay(1), f = cairoDay(8), tt = cairoDay(2);
  const yv = (await one('SELECT visitors v FROM ev_day WHERE day=?', y)).v || 0;
  const prev = (await env.DB.prepare('SELECT visitors v FROM ev_day WHERE day BETWEEN ? AND ?').bind(f, tt).all()).results || [];
  if (prev.length >= 3) {
    const avg = prev.reduce((a, r) => a + r.v, 0) / prev.length;
    if (avg >= 20 && yv <= avg * 0.5) add('traffic_drop', 'warn', 'الزوار نزلوا بشكل كبير إمبارح', `إمبارح ${yv} زائر، ومتوسط الأيام الـ${prev.length} اللي قبله ${Math.round(avg)}.`);
    if (avg >= 20 && yv >= avg * 3) add('traffic_spike', 'info', 'زيادة كبيرة في الزوار إمبارح', `إمبارح ${yv} زائر، ومتوسط الأيام الـ${prev.length} اللي قبله ${Math.round(avg)}. شوف مصدر الزيارات لو تعرفه.`);
  }
  // searches with no result today
  const q0 = (await env.DB.prepare('SELECT key, SUM(n) n FROM ev_cnt WHERE kind=\'q0\' AND day=? GROUP BY key ORDER BY n DESC LIMIT 1').bind(cairoDay()).first());
  if (q0 && q0.n >= 5) add('search_none', 'info', 'بحث متكرر من غير نتايج النهاردة', `"${String(q0.key).slice(0, 40)}" اتبحث عنه ${q0.n} مرات النهاردة ومفيش نتيجة.`);
  // security: denied admin logins and denied staff requests in the last 24h
  const since = Date.now() - 86400000;
  const dl = (await one('SELECT COUNT(*) n FROM audit WHERE action=\'denied_login\' AND ts > ?', since)).n || 0;
  if (dl >= 3) add('denied_login', 'high', 'محاولات دخول مرفوضة للوحة التحكم', `${dl} محاولة دخول لحساب مش مسموح له آخر 24 ساعة. راجع سجل الأنشطة.`);
  try { const sd = (await one('SELECT COUNT(*) n FROM staff_log WHERE status=403 AND ts > ?', since)).n || 0; if (sd >= 5) add('staff_denied', 'warn', 'محاولات فريق مرفوضة بسبب الصلاحيات', `${sd} طلب من أعضاء الفريق اترفض آخر 24 ساعة. شوف نشاط الفريق.`); } catch { /* no staff table yet */ }
  // moderation queues
  try { const rp = (await one('SELECT COUNT(*) n FROM reports WHERE status=\'pending\'')).n || 0; if (rp >= 5) add('reports_pending', 'info', 'بلاغات زوّار مستنية', `${rp} بلاغ لسه ما اتراجعش.`); } catch { /* optional */ }
  try { const cm = (await one('SELECT COUNT(*) n FROM comments WHERE status=\'pending\'')).n || 0; if (cm >= 10) add('comments_pending', 'info', 'تعليقات مستنية موافقة', `${cm} تعليق لسه ما اتراجعش.`); } catch { /* optional */ }
  // accounts system health
  if (env.ACCOUNTS_URL) {
    let okA = false; try { const r = await fetch(env.ACCOUNTS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'ping' }), redirect: 'follow' }); const j = await r.json(); okA = !!(j && j.ok); } catch { /* down */ }
    if (!okA) add('accounts_down', 'high', 'نظام الحسابات مش بيرد', 'سكربت الحسابات (Google Apps Script) مردش دلوقتي. تسجيل الدخول والتسجيل ممكن يتأثروا.');
  }
  const day = cairoDay(), t = Date.now(); let created = 0;
  for (const a of found) {
    const sig = a.kind + '@' + day;
    if (await one('SELECT id FROM cc_alert WHERE sig=?', sig).then((x) => x.id)) continue;
    await env.DB.prepare('INSERT INTO cc_alert (ts,kind,sev,title,detail,starred,seen,sig) VALUES (?,?,?,?,?,0,0,?)').bind(t, a.kind, a.sev, a.title, a.detail, sig).run(); created++;
  }
  return { ok: true, created, checked: 8 };
}
export async function ccAlertsList(env) {
  await ensureCC(env);
  const rows = (await env.DB.prepare('SELECT id, ts, kind, sev, title, detail, starred, seen FROM cc_alert ORDER BY id DESC LIMIT 100').all()).results || [];
  return { ok: true, items: rows, unseen: rows.filter((r) => !r.seen).length };
}
export async function ccAlertSet(env, id, req) {
  await ensureCC(env); let b = null; try { b = await req.json(); } catch { return [{ ok: false, error: 'bad_value' }, 400]; }
  if (!b || (b.seen !== undefined && typeof b.seen !== 'boolean') || (b.starred !== undefined && typeof b.starred !== 'boolean')) return [{ ok: false, error: 'bad_value' }, 400];
  const x = await env.DB.prepare('SELECT seen, starred FROM cc_alert WHERE id=?').bind(id).first(); if (!x) return [{ ok: false, error: 'not_found' }, 404];
  await env.DB.prepare('UPDATE cc_alert SET seen=?, starred=? WHERE id=?').bind(b.seen === undefined ? x.seen : b.seen ? 1 : 0, b.starred === undefined ? x.starred : b.starred ? 1 : 0, id).run();
  return [{ ok: true }, 200];
}
