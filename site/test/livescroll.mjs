import puppeteer from 'puppeteer-core'; import { start } from './server.mjs'; import fs from 'node:fs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const real = JSON.parse(fs.readFileSync('dist/version.json', 'utf8')).build; let ver = real, desc = 'D1';
const H = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
for (const kind of ['build', 'data', 'filter', 'typed', 'menu']) {
 ver = real; desc = 'D1';
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.setRequestInterception(true);
 p.on('request', r => { const u = r.url(); if (u.endsWith('/version.json')) r.respond({ status: 200, headers: H, body: JSON.stringify({ build: ver }) }); else if (u.includes('workers.dev/api/public')) r.respond({ status: 200, headers: H, body: JSON.stringify({ ok: true, v: Date.now(), tools: [{ id: 23, desc }], cats: [], profs: [], content: {} }) }); else if (u.includes('workers.dev') || u.includes('script.google')) r.abort(); else r.continue(); });
 await p.evaluateOnNewDocument(() => { window.__egLiveMs = 1500; window.__egIdleMs = 3000; Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
 await p.setViewport({ width: 390, height: 800 }); await p.goto('http://localhost:18080/#/cat/ai', { waitUntil: 'load' }); await sleep(2500);
 await p.click('.eg-wel-go').catch(() => {}); await sleep(500); await p.click('.eg-pf-pop .eg-link').catch(() => {}); await sleep(300);
 for (let i = 0; i < 3; i++) { const m = await p.$('.fy-more'); if (m) { await m.click(); await sleep(250); } }
 if (kind === 'filter') { await p.evaluate(() => document.querySelectorAll('.eg-seg')[0].querySelectorAll('button')[1].click()); await sleep(500); }
 if (kind === 'typed') { await p.type('.eg-search input', 'نص مهم'); await p.evaluate(() => document.activeElement.blur()); }
 if (kind === 'menu') { await p.click('.eg-menu-btn'); await sleep(400); }
 const target = kind === 'filter' ? 700 : 3000; await p.evaluate(y => window.scrollTo(0, y), kind === 'menu' ? 0 : target); await sleep(600);
 const y0 = await p.evaluate(() => Math.round(scrollY)); await p.evaluate(() => { window.__marker = 1; });
 if (kind === 'build') ver = 'nb-' + Date.now(); else desc = 'D' + Date.now();
 await sleep(14000);
 const reloaded = await p.evaluate(() => window.__marker === undefined); const y1 = await p.evaluate(() => Math.round(scrollY));
 console.log(kind, 'before', y0, 'after', y1);
 if (kind === 'typed' || kind === 'menu') { ok(!reloaded, kind + ': NOT reloaded, nothing lost'); ok(await p.$('.eg-live-note') !== null, kind + ': small notice shown'); if (kind === 'typed') ok((await p.$eval('.eg-search input', e => e.value)) === 'نص مهم', 'typed search text still there'); }
 else { ok(reloaded, kind + ': page reloaded by itself'); ok(Math.abs(y1 - y0) <= 6, kind + ': same scroll position'); }
 if (kind === 'filter') ok(await p.evaluate(() => document.querySelectorAll('.eg-seg')[0].querySelectorAll('button')[1].getAttribute('aria-pressed') === 'true'), 'selected filter restored');
 ok((await p.evaluate(() => location.hash)).startsWith('#/cat/ai'), kind + ': same page'); ok(errs.length === 0, kind + ': no errors'); await cx.close();
}
console.log(fail ? 'FAILED ' + fail : 'all passed'); srv.close?.(); await br.close(); process.exit(0);
