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
await p.evaluate(() => document.querySelector('[data-t=paths]').click()); await sleep(1000);
console.log('paths', await p.evaluate(() => document.querySelectorAll('details.card').length));
await p.evaluate(() => document.querySelector('details.card').open = true); await sleep(200);
console.log('inputs in first', await p.evaluate(() => document.querySelector('details.card').querySelectorAll('[data-f]').length));
await p.screenshot({ path: 'shots/s3-admin.png' });
// save seed unchanged through the UI (must pass the Worker validation)
await p.evaluate(() => document.querySelector('#pt_sv').click()); await sleep(1500);
let pub = await (await fetch('http://localhost:8799/api/public')).json(); console.log('saved paths', pub.content.paths?.length, 'lists', pub.content.paths?.flatMap(x => x.learn.flatMap(g => g.lists)).length);
// edit a title via UI and add a playlist row
await p.evaluate(() => { const d = document.querySelector('details.card'); d.open = true; const i = d.querySelector('[data-f="0.ar"]'); i.value = 'مصمم جرافيك (معدّل)'; d.querySelector('[data-add="0.learn.0.lists"]').click(); }); await sleep(300);
await p.evaluate(() => { const d = document.querySelector('details.card'); d.open = true; const t = d.querySelector('[data-f="0.learn.0.lists.6.t"]'); t.value = 'قايمة تجربة'; d.querySelector('[data-f="0.learn.0.lists.6.url"]').value = 'https://evil.example.com/x'; document.querySelector('#pt_sv').click(); }); await sleep(1200);
console.log('bad url msg', await p.evaluate(() => document.querySelector('#sm')?.innerText.slice(0, 60)));
await p.evaluate(() => { const d = document.querySelector('details.card'); d.open = true; d.querySelector('[data-f="0.learn.0.lists.6.url"]').value = 'https://www.youtube.com/playlist?list=PLg9ps5Gu0MiBJt0okQBHazj6Zl6016BLa'; document.querySelector('#pt_sv').click(); }); await sleep(1500);
pub = await (await fetch('http://localhost:8799/api/public')).json(); console.log('after edit', pub.content.paths[0].ar, pub.content.paths[0].learn[0].lists.length);
const bad = async (v) => (await fetch(API, { method: 'PUT', headers: HH, body: JSON.stringify({ value: v }) })).status;
const base = JSON.parse(JSON.stringify(pub.content.paths));
let b1 = JSON.parse(JSON.stringify(base)); b1[0].learn[0].programs[0].routes[0].k = 'free'; b1[0].learn[0].programs[0].routes[0].url = ''; console.log('free w/o url rejected', await bad(b1));
let b2 = JSON.parse(JSON.stringify(base)); b2[0].ar = '<img src=x>'; console.log('html rejected', await bad(b2));
let b3 = JSON.parse(JSON.stringify(base)); b3[0].learn[0].lists[0].d = ''; console.log('no date rejected', await bad(b3));
let b4 = JSON.parse(JSON.stringify(base)); b4[0].learn[0].programs[0].url = 'javascript:alert(1)'; console.log('js url rejected', await bad(b4));
console.log('no auth', (await fetch(API, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: '{}' })).status);
await fetch(API, { method: 'DELETE', headers: HH });
const V = JSON.parse(JSON.stringify(base)); V[0].learn[0].lists[0].v = 5000; console.log('views without date rejected', await bad(V)); V[0].learn[0].lists[0].vd = '2026-11-29'; console.log('views with date ok', await bad(V)); V[0].learn[0].programs[0].alts = [1,2,3,4,5,6,7]; console.log('7 alts rejected', await bad(V));
console.log('alts kept', JSON.stringify(pub.content.paths[0].learn[0].programs[0].alts));
console.log('errs', JSON.stringify(errs));
await br.close(); process.exit(0);
