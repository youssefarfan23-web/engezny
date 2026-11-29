import { start } from './server.mjs'; import puppeteer from 'puppeteer-core'; import http from 'http'; import fs from 'fs'; import crypto from 'crypto';
const pl = Buffer.from(JSON.stringify({ u: 'youssefarfanofficial', exp: Date.now() + 3600e3 })).toString('base64url');
const TOK = pl + '.' + crypto.createHmac('sha256', 'testsecret').update(pl).digest('base64url');
const srv = http.createServer((q, r) => { const f = q.url.startsWith('/catalog') ? '/downloads/engezny-admin/catalog.json' : q.url.startsWith('/search.js') ? '/downloads/engezny-admin/search.js' : '/downloads/engezny-admin/index.html'; r.writeHead(200, { 'Content-Type': f.endsWith('json') ? 'application/json' : f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(8123);
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };

const api = (m, p, b) => fetch('http://localhost:8799' + p, { method: m, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + TOK, 'x-session': TOK }, body: b ? JSON.stringify(b) : undefined }).then(r => r.json());
const srv0 = start(); const W = 1280; const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
await p.setViewport({ width: W, height: 900 }); await p.setRequestInterception(true);
p.on('request', (r) => { const u = r.url(); if (u.includes('engezny-api.youssefarfan23.workers.dev')) r.continue({ url: u.replace('https://engezny-api.youssefarfan23.workers.dev', 'http://localhost:8799') }); else if (u.includes('engezny.pages.dev')) r.abort(); else r.continue(); });
await p.goto('http://localhost:8123/', { waitUntil: 'networkidle0' });
await p.evaluate((t) => sessionStorage.setItem('eg.admin', JSON.stringify({ sess: t, who: 'x', exp: Date.now() + 1e6 })), TOK);
await p.reload({ waitUntil: 'networkidle0' }); await sleep(800);
let r = await api('PUT', '/api/admin/content/bpages', { value: { cats: { off: true, seoTitle: '<b>x</b>' } } }); ok('html in seo rejected', r.error === 'bad_value');
r = await api('PUT', '/api/admin/content/bpages', { value: { home: { off: true, seoTitle: 'ت' } } }); ok('home saved but never off', r.ok);
let pj = await (await fetch('http://localhost:8799/api/public')).json(); ok('home off forced false', pj.content.bpages.home.off === false);
// admin UI
await p.evaluate(() => go('pages')); await sleep(800);
ok('bp card shown', !!(await p.$('#bpc')) && (await p.$$('#bpc [data-bp]')).length === 4);
await p.evaluate(() => { const c = document.querySelector('[data-bp="favs"]'); const o = c.querySelector('[data-f=off]'); o.checked = true; const t = c.querySelector('[data-f=seoTitle]'); t.value = 'مفضلتي'; });
await p.click('#bpsv'); await sleep(1200);
pj = await (await fetch('http://localhost:8799/api/public')).json(); ok('favs archived saved via admin UI', pj.content.bpages.favs.off === true && pj.content.bpages.favs.seoTitle === 'مفضلتي');
await p.evaluate(() => go('pages')); await sleep(600);
ok('admin shows favs as archived', (await p.$eval('[data-bp="favs"] .badge', e => e.textContent)).includes('مؤرشفة'));
await p.screenshot({ path: 'shots/adm15-bp.png', fullPage: false });
const a = await p.$('#bpc'); await a.screenshot({ path: 'shots/adm15-bp-card.png' });
ok('admin no errors', errs.length === 0);
// site
const mk = async () => { const q = await br.newPage(); q.errs = []; q.on('pageerror', e => q.errs.push(e.message)); await q.setCacheEnabled(false); await q.setRequestInterception(true);
  q.on('request', r => { const u = r.url(); if (u.includes('engezny-api.youssefarfan23.workers.dev')) r.continue({ url: u.replace('https://engezny-api.youssefarfan23.workers.dev', 'http://localhost:8799') }); else r.continue(); });
  await q.setViewport({ width: 1280, height: 800 }); await q.evaluateOnNewDocument(() => { try { localStorage.setItem('engezny.lang.v1', '"ar"'); localStorage.removeItem('engezny.overlay.v1'); } catch (e) {} }); return q; };
const s = await mk(); await s.goto('http://localhost:18080/#/favs', { waitUntil: 'networkidle0' }); await sleep(2500);
let t = await s.evaluate(() => document.body.innerText); ok('site favs page shows unavailable', t.includes('مش متاحة'));
ok('site nav has no favs link', (await s.$('.eg-favlink')) === null);
ok('site title from admin', (await s.title()) === 'مفضلتي'); await s.screenshot({ path: 'shots/site-bp-favs.png' });
await s.goto('http://localhost:18080/#/cats', { waitUntil: 'networkidle0' }); await sleep(1500); t = await s.evaluate(() => document.body.innerText); ok('cats still works', !t.includes('مش متاحة'));
// restore via log
const al = await api('GET', '/api/admin/audit'); const ev = (al.rows || []).find(e => e.target === 'bpages'); ok('logged in activity log', !!ev);
r = await api('PUT', '/api/admin/content/bpages', { value: { favs: { off: false } } }); pj = await (await fetch('http://localhost:8799/api/public')).json(); ok('unarchive works', pj.content.bpages.favs.off === false);
ok('site no errors', s.errs.length === 0);
console.log('FAILS', fail); await br.close(); process.exit(0);
