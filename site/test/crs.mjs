const setQ = (p, v) => p.evaluate((v) => { const i = document.querySelector('.x-courses input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); }, v);
import puppeteer from 'puppeteer-core'; import fs from 'fs'; import { start } from './server.mjs';
const seed = JSON.parse(fs.readFileSync('src/ext-seed.json', 'utf8')); const paths = JSON.parse(JSON.stringify(seed.paths));
const g = paths[0].learn[0]; // photoshop group: set views on 2 lists
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok - ' : 'FAIL - ') + m); if (!c) fail++; };
for (const [W, vw, vh] of [['m', 390, 844], ['d', 1280, 900]]) for (const dark of [false, true]) {
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
 await p.setRequestInterception(true);
 p.on('request', r => { const u = r.url(); if (u.includes('workers.dev/api/public')) r.respond({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true, v: 1, tools: [], cats: [], profs: [], content: { paths } }) }); else if (u.includes('workers.dev') || u.includes('script.google')) r.abort(); else r.continue(); });
 await p.evaluateOnNewDocument((d) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); try { localStorage.setItem('eg-theme', d ? 'dark' : 'light'); } catch {} }, dark);
 await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }]);
 await p.setViewport({ width: vw, height: vh, deviceScaleFactor: 1, isMobile: vw < 500, hasTouch: vw < 500 }); await p.goto('http://localhost:18080/#/learn', { waitUntil: 'load' }); await sleep(2500);
 await p.click('.eg-wel-go').catch(() => {}); await sleep(300);

 const cnt = () => p.evaluate(() => document.querySelectorAll('.x-ccard').length); const sleep2 = sleep;
 ok(await cnt() === 24, 'first page shows 24 cards, got ' + await cnt());
 ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal overflow');
 const total = await p.evaluate(() => document.querySelector('.x-cn').innerText); console.log(total);
 await p.screenshot({ path: `shots/s14-${W}-${dark ? 'night' : 'day'}-list.png` });
 await p.type('.x-courses input', 'blendr'); await sleep(400); const nb = await cnt(); ok(nb > 0 && nb < 24, 'typo search "blendr" finds Blender courses (' + nb + ')');
 await p.evaluate(() => { const i = document.querySelector('.x-courses input'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'xqzwvk'); i.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(300);
 console.log('after zzz', await cnt(), await p.evaluate(() => document.querySelector('.x-courses input').value)); ok(await cnt() === 0 && !!(await p.$('.x-empty')), 'empty state when nothing matches'); await p.screenshot({ path: `shots/s14-${W}-${dark ? 'night' : 'day'}-empty.png` });
 await p.click('.x-empty button'); await sleep(300); ok(await cnt() === 24, 'reset restores list');
 await p.evaluate(() => [...document.querySelectorAll('.x-chip')].find(b => b.innerText.includes('Blender') || b.innerText.includes('ثري دي')).click()); await sleep(300); const n3 = await cnt(); ok(n3 > 0 && n3 < 24, 'skill filter 3D (' + n3 + ')');
 await p.tap('.x-cgo'); await sleep(600); ok(await p.evaluate(() => location.hash.startsWith('#/course/')), 'details route opened');
 await p.screenshot({ path: `shots/s14-${W}-${dark ? 'night' : 'day'}-detail.png` });
 ok(await p.evaluate(() => !!document.querySelector('.x-cgo-lg[target=_blank]')), 'original link button');
 await p.goBack(); await sleep(500); ok(await cnt() > 0, 'back returns to list');
 await p.goto('http://localhost:18080/#/course/' + await p.evaluate(() => 'x'), { waitUntil: 'load' }); await sleep(800); ok(!!(await p.$('.x-cpage .x-empty')), 'unknown course shows message');
 const key = await (async () => { await p.goto('http://localhost:18080/#/learn', { waitUntil: 'load' }); await sleep(1500); await setQ(p, 'copilot'); await sleep(300); return p.evaluate(() => { document.querySelector('.x-ccard button').click(); return 1; }); })(); await sleep(600);
 ok(await p.evaluate(() => !!document.querySelector('.x-csw')), 'details with confirmed software shows the section'); await p.screenshot({ path: `shots/s14-${W}-${dark ? 'night' : 'day'}-sw.png` });
 await p.evaluate(() => { history.back(); }); await sleep(500);
 await p.goto('http://localhost:18080/#/course/' + await p.evaluate(() => 'none'), { waitUntil: 'load' });
 await p.goto('http://localhost:18080/#/learn', { waitUntil: 'load' }); await sleep(1200);
 await setQ(p, 'udemy'); await sleep(300); await p.evaluate(() => document.querySelector('.x-ccard button').click()); await sleep(500);
 ok(await p.evaluate(() => !document.querySelector('.x-csw')), 'no software section when none confirmed');

 ok(errs.length === 0, 'no errors'); await cx.close();
}
srv.close?.(); await br.close(); console.log(fail ? 'FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);
