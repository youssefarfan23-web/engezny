import puppeteer from 'puppeteer-core'; import fs from 'fs'; import { start } from './server.mjs';
const seed = JSON.parse(fs.readFileSync('src/ext-seed.json', 'utf8')); const paths = JSON.parse(JSON.stringify(seed.paths));
const g = paths[0].learn[0]; // photoshop group: set views on 2 lists
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok - ' : 'FAIL - ') + m); if (!c) fail++; };
for (const dark of [false, true]) {
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
 await p.setRequestInterception(true);
 p.on('request', r => { const u = r.url(); if (u.includes('workers.dev/api/public')) r.respond({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true, v: 1, tools: [], cats: [], profs: [], content: { paths } }) }); else if (u.includes('workers.dev') || u.includes('script.google')) r.abort(); else r.continue(); });
 await p.evaluateOnNewDocument((d) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); try { localStorage.setItem('eg-theme', d ? 'dark' : 'light'); } catch {} }, dark);
 await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }]);
 await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 }); await p.goto('http://localhost:18080/#/', { waitUntil: 'load' }); await sleep(2500);
 await p.click('.eg-wel-go').catch(() => {}); await sleep(300);
 const hd = await p.evaluate(() => { const b = [...document.querySelectorAll('.x-row button, .x-ico')].map(x => x.closest('button')?.innerText).filter(Boolean); return b; });
 ok(hd.some(t => /تعلّم مهارات/.test(t) && /Learn skills/.test(t)), 'home row button: ' + JSON.stringify(hd.find(t => /تعلّم/.test(t))));
 await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /تعلّم مهارات/.test(x.innerText) && x.closest('.x-row')); b && b.scrollIntoView({ block: 'center' }); }); await sleep(300); await p.screenshot({ path: `shots/s7-home-${dark ? 'night' : 'day'}.png` });
 await p.evaluate(() => { location.hash = '#/paths'; }); await sleep(1000);
 ok(await p.evaluate(() => /تعلّم مهارات/.test(document.querySelector('h1').innerText) && /كورسات وبرامجها/.test(document.body.innerText)), 'old #/paths opens the page with new title and tagline');
 ok(await p.evaluate(() => location.hash) === '#/learn', 'hash rewritten to ' + await p.evaluate(() => location.hash));
 await p.evaluate(() => window.scrollTo(0, 0)); await sleep(200); await p.screenshot({ path: `shots/s7-head-${dark ? 'night' : 'day'}.png` });
 await p.evaluate(() => { location.hash = '#/path/designer'; }); await sleep(1000); ok(await p.evaluate(() => document.querySelectorAll('.x-prog').length > 0), 'old #/path/designer still opens');
 await p.evaluate(() => { location.hash = '#/learn/video'; }); await sleep(1000); ok(await p.evaluate(() => document.querySelectorAll('.x-prog').length > 0), '#/learn/video opens');
 ok(errs.length === 0, 'no errors'); await cx.close();
}
srv.close?.(); await br.close(); console.log(fail ? 'FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);
