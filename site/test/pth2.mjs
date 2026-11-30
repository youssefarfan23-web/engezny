import puppeteer from 'puppeteer-core'; import fs from 'fs'; import { start } from './server.mjs';
const seed = JSON.parse(fs.readFileSync('src/ext-seed.json', 'utf8')); const paths = JSON.parse(JSON.stringify(seed.paths));
const g = paths[0].learn[0]; // photoshop group: set views on 2 lists
const idx = g.lists.findIndex(l => l.lang === 'ar' && l.t.includes('Nour Design')); g.lists[idx].v = 120000; g.lists[idx].vd = '2026-11-29';
const en = g.lists.findIndex(l => l.lang === 'en'); g.lists[en].v = 900000; g.lists[en].vd = '2026-11-29';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok - ' : 'FAIL - ') + m); if (!c) fail++; };
for (const dark of [false, true]) {
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
 await p.setRequestInterception(true);
 p.on('request', r => { const u = r.url(); if (u.includes('workers.dev/api/public')) r.respond({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true, v: 1, tools: [], cats: [], profs: [], content: { paths } }) }); else if (u.includes('workers.dev') || u.includes('script.google')) r.abort(); else r.continue(); });
 await p.evaluateOnNewDocument((d) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); try { localStorage.setItem('eg-theme', d ? 'dark' : 'light'); } catch {} }, dark);
 await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }]);
 await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 }); await p.goto('http://localhost:18080/#/path/designer', { waitUntil: 'load' }); await sleep(2500);
 await p.click('.eg-wel-go').catch(() => {}); await sleep(300);
 const r = await p.evaluate(() => { const grp = document.querySelector('.x-lg'); return { items: [...grp.querySelectorAll('.x-pls li')].map(li => (li.querySelector('.x-lang').className.slice(-2)) + '|' + (li.querySelector('.x-views')?.innerText || '-')), alts: [...grp.querySelectorAll('.x-palts')].map(x => x.innerText), routes: [...document.querySelectorAll('.x-route-unk')].length }; });
 console.log(JSON.stringify(r.items)); ok(r.items[0].startsWith('ar|👁') && r.items[1].startsWith('ar|-') , 'ar with views first, then other ar'); ok(r.items.findIndex(x => x.startsWith('en|👁')) >= r.items.findIndex(x => x.startsWith('en')) && r.items.findIndex(x => x.startsWith('en')) > r.items.findLastIndex(x => x.startsWith('ar')), 'en after all ar; en with views first among en');
 ok(r.alts.length === 1 && /Photopea/.test(r.alts[0]) && /GIMP/.test(r.alts[0]), 'free alternatives shown: ' + r.alts[0].replace(/\n/g, ' '));
 await p.evaluate(() => document.querySelector('.x-palts').scrollIntoView({ block: 'center' })); await sleep(300); await p.screenshot({ path: `shots/s3b-${dark ? 'night' : 'day'}.png` });
 ok(errs.length === 0, 'no errors'); await cx.close();
}
srv.close?.(); await br.close(); console.log(fail ? 'FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);
