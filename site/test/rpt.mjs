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
 const n = await p.$$eval('.x-rp-btn', e => e.length); const cards = await p.$$eval('.eg-card', e => e.length); console.log('cards', cards, 'report buttons', n);
 await p.evaluate(() => document.querySelector('.eg-card')?.scrollIntoView({ block: 'start' })); await sleep(300); await p.screenshot({ path: `shots/s8-card-${dark ? 'night' : 'day'}.png` });
 await cx.close();
}
srv.close?.(); await br.close(); process.exit(0);
