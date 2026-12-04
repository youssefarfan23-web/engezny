// Admin with the real CSP header (from admin/_headers) served locally, forged-session against local worker :8799. Visits every tab and reports CSP violations.
import puppeteer from 'puppeteer-core'; import http from 'http'; import fs from 'fs'; import crypto from 'crypto';
const hdrs = fs.readFileSync('/downloads/engezny-admin/_headers', 'utf8').split('\n').filter(l => /^\s+\S+:/.test(l)).map(l => l.trim().split(/:\s(.*)/s).slice(0, 2));
const pl = Buffer.from(JSON.stringify({ u: 'youssefarfanofficial', exp: Date.now() + 3600e3 })).toString('base64url'); const TOK = pl + '.' + crypto.createHmac('sha256', 'testsecret').update(pl).digest('base64url');
const srv = http.createServer((q, r) => { const f = q.url.startsWith('/catalog') ? 'catalog.json' : q.url.startsWith('/search.js') ? 'search.js' : q.url.startsWith('/ext-seed.js') ? 'ext-seed.js' : 'index.html'; const h = Object.fromEntries(hdrs); h['Content-Type'] = f.endsWith('json') ? 'application/json' : f.endsWith('.js') ? 'text/javascript' : 'text/html'; r.writeHead(200, h); r.end(fs.readFileSync('/downloads/engezny-admin/' + f)); }).listen(8123);
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
const p = await br.newPage(); const errs = []; p.on('pageerror', e => errs.push('PE ' + e.message)); p.on('console', m => /Content Security|Refused|violat/i.test(m.text()) && errs.push('CSP ' + m.text().slice(0, 220))); p.on('dialog', d => d.accept());
await p.setViewport({ width: 1280, height: 900 }); await p.setRequestInterception(true);
p.on('request', (r) => { const u = r.url(); if (u.includes('engezny-api.youssefarfan23.workers.dev')) r.continue({ url: u.replace('https://engezny-api.youssefarfan23.workers.dev', 'http://localhost:8799') }); else if (u.includes('engezny.pages.dev')) r.respond({ status: 200, contentType: 'text/html', body: '<html>site</html>' }); else r.continue(); });
await p.goto('http://localhost:8123/', { waitUntil: 'networkidle0' });
await p.evaluate((t) => sessionStorage.setItem('eg.admin', JSON.stringify({ sess: t, who: 'x', exp: Date.now() + 1e6 })), TOK);
await p.reload({ waitUntil: 'networkidle0' }); await sleep(800);
const B = 'http://localhost:8799'; const HH = { 'content-type': 'application/json', authorization: 'Bearer ' + TOK, origin: 'http://localhost:8123' };
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok - ' : 'FAIL - ') + m); if (!c) fail++; };
const ev = (ip, e, ua = 'UA-' + ip) => fetch(B + '/api/ev', { method: 'POST', headers: { 'content-type': 'text/plain', 'CF-Connecting-IP': ip, 'User-Agent': ua }, body: JSON.stringify({ e }) }).then(r => r.json());
const ov = async (q = '?p=7') => (await fetch(B + '/api/admin/cc/overview' + q, { headers: HH })).json();
const base = await ov();
ok(base.ok && base.totals.visitors_sum === 0 && base.totals.pageviews === 0, 'starts empty: no invented numbers');
// visitor A: 3 pages, a tool, a tool again (dedupe), a search, a zero-result search, a feature
await ev('1.1.1.1', [{ t: 'pv', k: 'home' }, { t: 'pv', k: 'home' }, { t: 'pv', k: 'cat/ai' }, { t: 'to', k: '23' }, { t: 'to', k: '23' }, { t: 'q', k: 'Blender', z: 4 }, { t: 'q', k: 'zzqq', z: 0 }, { t: 'ft', k: 'fav_add' }]);
await ev('1.1.1.1', [{ t: 'pv', k: 'learn/video' }, { t: 'crs', k: 'Some_Course' }]);
// visitor B: one page only (bounce); sensitive terms must be dropped; bad kinds ignored
await ev('2.2.2.2', [{ t: 'pv', k: 'home' }, { t: 'q', k: 'me@mail.com', z: 1 }, { t: 'q', k: 'call 0123456789', z: 0 }, { t: 'xx', k: 'bad' }, { t: 'pv', k: '<script>alert(1)</script>' }]);
await ev('3.3.3.3', [{ t: 'pv', k: 'prompt' }]);
const o = await ov(); const T = o.totals, P = Object.fromEntries(o.top.pages.map(x => [x.key, x.n]));
console.log(JSON.stringify({ T, P, tools: o.top.tools, s: o.top.searches, s0: o.top.searches_none, f: o.top.features, fl: o.top.flow }));
ok(T.pageviews === 6 && T.visitors_sum === 3, 'pageviews 6 (home dup skipped), 3 visitors');
ok(P.home === 2 && P.prompt === 1 && P['cat/ai'] === 1, 'per-page counts right');
ok(o.top.tools.length === 1 && o.top.tools[0].n === 1, 'tool counted once per visitor per day');
ok(o.top.searches.length === 1 && o.top.searches[0].key === 'blender' && o.top.searches_none.length === 1 && o.top.searches_none[0].key === 'zzqq', 'searches kept anonymously, zero-result separate, email/number terms dropped');
ok(T.bounce_rate === 33, 'bounce rate 33% (one of three visitors left after one page)');
ok(o.top.features.some(x => x.key === 'fav_add') && o.top.courses[0].key === 'Some_Course', 'feature + course counted');
ok(!JSON.stringify(o).includes('<') && !JSON.stringify(o).includes('1.1.1.1'), 'no script text, no IP in output');
ok((await fetch(B + '/api/admin/cc/overview', { headers: { origin: 'http://localhost:8123' } })).status === 401, 'overview needs the owner session (401 without)');
ok((await fetch(B + '/api/ev', { method: 'POST', body: '{bad' }).then(r => r.json())).ok === true, 'bad body is harmless');
// UI
await p.evaluate(() => document.querySelector('[data-t=cc]').click()); await sleep(1800);
const txt = await p.evaluate(() => document.querySelector('#pane').innerText);
ok(/Control Center/.test(txt) && /blender/.test(txt) && /zzqq/.test(txt), 'admin Control Center shows the recorded data');
ok(await p.evaluate(() => !!document.querySelector('#pane svg')), 'chart drawn');
await p.screenshot({ path: 'shots/cc1-desktop.png', fullPage: true });
await p.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true }); await sleep(600);
ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal overflow on phone');
await p.screenshot({ path: 'shots/cc1-phone.png', fullPage: false });
ok(errs.length === 0, 'no CSP/page errors ' + errs.join('|'));
console.log(fail ? 'FAILED ' + fail : 'ALL OK'); await br.close(); process.exit(0);
