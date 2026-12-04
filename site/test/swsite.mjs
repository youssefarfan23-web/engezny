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
 await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 }); await p.goto('http://localhost:18080/#/path/motion', { waitUntil: 'load' }); await sleep(2500);
 await p.click('.eg-wel-go').catch(() => {}); await sleep(300);
 const r = await p.evaluate(() => ({ sw: [...document.querySelectorAll('.x-sw')].map(e => e.closest('li').querySelector('a[dir=auto]').innerText + ' => ' + [...e.querySelectorAll('.x-sw-i > a:first-child')].map(a => a.innerText).join(',')), li: document.querySelectorAll('.x-pls li').length, title: document.querySelector('.x-sw b')?.innerText, rtl: getComputedStyle(document.querySelector('.x-sw')).direction })); console.log(JSON.stringify(r)); ok(r.sw.length >= 3, 'sw sections only on confirmed courses (' + r.sw.length + ' of ' + r.li + ')'); ok(r.li > r.sw.length, 'others have no section');
 await p.evaluate(() => document.querySelector('.x-sw').scrollIntoView({ block: 'center' })); await sleep(300); await p.screenshot({ path: `shots/s13-${dark ? 'night' : 'day'}.png` });
 ok(errs.length === 0, 'no errors'); await cx.close();
}
srv.close?.(); await br.close(); console.log(fail ? 'FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);
