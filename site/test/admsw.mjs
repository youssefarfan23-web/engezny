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


const API = 'http://localhost:8799/api/admin/content/paths'; const HH = { 'content-type': 'application/json', authorization: 'Bearer ' + TOK, origin: 'http://localhost:8123' };
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok - ' : 'FAIL - ') + m); if (!c) fail++; };
await p.evaluate(() => document.querySelector('[data-t=paths]').click()); await sleep(1000);
await p.evaluate(() => document.querySelector("#pt_rs").click()); await sleep(1500); await p.evaluate(() => document.querySelector("[data-t=paths]").click()); await sleep(800);
await sleep(200);
ok(await p.evaluate(() => document.querySelectorAll('[data-rsw]').length) >= 10, 'admin shows linked software rows');
await p.evaluate(() => document.querySelector('#pt_sv').click()); await sleep(1500);
let pub = await (await fetch('http://localhost:8799/api/public')).json(); const L = pub.content.paths.flatMap(x => x.learn.flatMap(g => g.lists)); ok(L.filter(l => l.sw && l.sw.length).length === 16, 'saved through UI, 16 courses keep software');
// remove one link via UI, then add via search: duplicate must not be offered
await p.evaluate(() => { const b = [...document.querySelectorAll('[data-rsw]')][0]; b.click(); }); await sleep(300);
await p.evaluate(() => { const d = [...document.querySelectorAll('details.card')].find(x => x.querySelector('[data-qs]')); d.open = true; const q = d.querySelector('[data-qs]'); q.value = 'blendr'; q.dispatchEvent(new Event('input')); }); await sleep(300);
const res = await p.evaluate(() => [...document.querySelectorAll('[data-ps]')].map(b => b.innerText)); console.log(res.join(' | ')); ok(res.some(x => /blender/i.test(x)), 'typo search finds Blender (sfilter)');
await p.screenshot({ path: 'shots/s13-admin.png' });
// worker validation
const base = JSON.parse(JSON.stringify(pub.content.paths)); const tgt = base.flatMap(x => x.learn.flatMap(g => g.lists)).find(l => l.sw && l.sw.length);
const put = async (v) => (await fetch(API, { method: 'PUT', headers: HH, body: JSON.stringify({ value: v }) })).status;
tgt.sw = [tgt.sw[0], { ...tgt.sw[0] }]; ok(await put(base) === 400, 'duplicate software in one course rejected');
tgt.sw = [{ id: 166, u: '', d: '2026-12-04' }]; ok(await put(base) === 400, 'link without confirming page rejected');
tgt.sw = [{ id: 166, u: 'http://x.com', d: '2026-12-04' }]; ok(await put(base) === 400, 'non-https evidence rejected');
tgt.sw = [{ id: 166, u: 'https://www.figma.com/', d: '2026-12-04' }]; ok(await put(base) === 200, 'valid link accepted');
const same = base.flatMap(x => x.learn.flatMap(g => g.lists)).filter(l => l.sw && l.sw.some(z => z.id === 166)).length; ok(same >= 2, 'same software in several courses allowed (' + same + ')');
ok(errs.length === 0, 'no CSP/page errors ' + errs.join(';'));
await br.close(); srv.close?.(); console.log(fail ? 'FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);
