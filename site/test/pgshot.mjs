const setQ = (p, v) => p.evaluate((v) => { const i = document.querySelector('.x-courses input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); }, v);
import puppeteer from 'puppeteer-core'; import fs from 'fs'; import { start } from './server.mjs';
const seed = JSON.parse(fs.readFileSync('src/ext-seed.json', 'utf8')); const paths = JSON.parse(JSON.stringify(seed.paths));
const g = paths[0].learn[0]; // photoshop group: set views on 2 lists
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok - ' : 'FAIL - ') + m); if (!c) fail++; };
for (const [W, vw, vh] of [['w320', 320, 640], ['t768', 768, 1024]]) for (const dark of [false, true]) {
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
 await p.setRequestInterception(true);
 p.on('request', r => { const u = r.url(); if (u.includes('workers.dev/api/public')) r.respond({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true, v: 1, tools: [], cats: [], profs: [], content: { paths } }) }); else if (u.includes('workers.dev') || u.includes('script.google')) r.abort(); else r.continue(); });
 await p.evaluateOnNewDocument((d) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); try { localStorage.setItem('eg-theme', d ? 'dark' : 'light'); } catch {} }, dark);
 await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }]);
 await p.setViewport({ width: vw, height: vh, deviceScaleFactor: 1, isMobile: vw < 500, hasTouch: vw < 500 }); await p.goto('http://localhost:18080/#/learn', { waitUntil: 'load' }); await sleep(2500);
 await p.click('.eg-wel-go').catch(() => {}); await sleep(300);

 await p.goto('http://localhost:18080/#/learn/video', { waitUntil: 'load' }); await sleep(2000); const H = await p.evaluate(() => document.documentElement.scrollHeight); await p.screenshot({ path: `shots/${process.env.PFX}-${W}-${dark ? 'night' : 'day'}.png`, fullPage: true }); console.log(W, dark, 'h', H, 'overflow', await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)); await cx.close(); continue
 await p.goto('http://localhost:18080/#/course/' + await p.evaluate(() => 'x'), { waitUntil: 'load' }); await sleep(800); ok(!!(await p.$('.x-cpage .x-empty')), 'unknown course shows message');
 const key = await (async () => { await p.goto('http://localhost:18080/#/learn', { waitUntil: 'load' }); await sleep(1500); await setQ(p, 'copilot'); await sleep(300); return p.evaluate(() => { document.querySelector('.x-ccard button').click(); return 1; }); })(); await sleep(600);
 await p.goto('http://localhost:18080/#/course/' + await p.evaluate(() => 'none'), { waitUntil: 'load' });
 await p.goto('http://localhost:18080/#/learn', { waitUntil: 'load' }); await sleep(1200);

}
srv.close?.(); await br.close(); console.log(fail ? 'FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);
