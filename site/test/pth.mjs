import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok - ' : 'FAIL - ') + m); if (!c) fail++; };
for (const dark of [false, true]) {
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = [];
 p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() === 'error' && !/Failed to load resource|net::/.test(m.text()) && errs.push(m.text()));
 await p.setRequestInterception(true); p.on('request', r => (r.url().includes('workers.dev') || r.url().includes('script.google') ? r.abort() : r.continue()));
 await p.evaluateOnNewDocument((d) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); try { localStorage.setItem('eg-theme', d ? 'dark' : 'light'); } catch {} }, dark);
 await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }]);
 await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 }); await p.goto('http://localhost:18080/#/paths', { waitUntil: 'load' }); await sleep(2000);
 await p.click('.eg-wel-go').catch(() => {}); await sleep(300);
 const n = await p.$$eval('.x-stk', e => e.length); ok(n === 7, 'paths listed: ' + n);
 if (!dark) await p.screenshot({ path: 'shots/s3-list-day.png' });
 await p.goto('http://localhost:18080/#/path/designer', { waitUntil: 'load' }); await sleep(1200);
 const info = await p.evaluate(() => ({ steps: document.querySelectorAll('.x-steps > li').length, progs: document.querySelectorAll('.x-prog').length, pls: [...document.querySelectorAll('.x-pls a')].map(a => a.href), routes: [...document.querySelectorAll('.x-route')].map(r => r.className.replace('x-route x-route-', '')), badLinks: [...document.querySelectorAll('.x-learn a')].filter(a => !/^https:\/\//.test(a.href) || a.rel !== 'noopener noreferrer').length, ar: [...document.querySelectorAll('.x-pls .x-lang')].map(x => x.className.slice(-2)).join(','), over: document.documentElement.scrollWidth > innerWidth + 1 }));
 ok(info.steps === 5 && info.progs === 5 && info.pls.length === 12, `designer steps ${info.steps}, programs ${info.progs}, playlists ${info.pls.length}`);
 ok(info.pls.every(u => /^https:\/\/www\.youtube\.com\/playlist\?list=/.test(u)) && info.badLinks === 0, 'all playlist links youtube https, rel ok');
 ok(info.routes.includes('free') && info.routes.includes('paid'), 'free and paid routes: ' + info.routes.join(','));
 ok(info.ar.startsWith('ar'), 'Arabic first: ' + info.ar); ok(!info.over, 'no overflow');
 await p.evaluate(() => document.querySelector('.x-learn').scrollIntoView()); await sleep(300); await p.screenshot({ path: `shots/s3-learn-${dark ? 'night' : 'day'}.png` });
 ok(errs.length === 0, 'no errors ' + errs.join('|')); await cx.close();
}
srv.close?.(); await br.close(); console.log(fail ? 'FAILED' : 'ALL OK'); process.exit(fail ? 1 : 0);
