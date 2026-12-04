import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
for (const [W, vw, vh] of [['w320', 320, 640], ['w390', 390, 800], ['d1280', 1280, 800]]) for (const dark of [false, true]) {
 const p = await (await br.createBrowserContext()).newPage(); await p.setRequestInterception(true);
 p.on('request', r => { const u = r.url(); if (u.includes('workers.dev/api/public')) r.respond({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true, v: 1, tools: [], cats: [], profs: [], content: {} }) }); else if (u.includes('workers.dev') || u.includes('script.google')) r.abort(); else r.continue(); });
 await p.evaluateOnNewDocument((d) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); try { localStorage.setItem('eg-theme', d ? 'dark' : 'light'); localStorage.setItem('engezny.pf', '1'); } catch {} }, dark);
 await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }]);
 await p.setViewport({ width: vw, height: vh, isMobile: vw < 500, hasTouch: vw < 500 }); await p.goto('http://localhost:18080/#/learn', { waitUntil: 'load' }); await sleep(2500);
 await p.evaluate(() => { document.querySelectorAll('.eg-wel,[class*=wel]').forEach(e => e.remove()); document.querySelector('.x-courses .x-ccard').scrollIntoView(); window.scrollBy(0, -80); }); await sleep(1500);
 const m = await p.evaluate(() => { const e = document.querySelector('.x-ccard .x-cv'), i = e.querySelector('img'); const r = e.getBoundingClientRect(); return [Math.round(r.width), i ? i.complete && i.naturalWidth : 'noimg', document.documentElement.scrollWidth > innerWidth]; });
 console.log(W, dark, JSON.stringify(m)); await p.screenshot({ path: `shots/ic-${W}-${dark ? 'n' : 'd'}.png` });
 if (W === 'w390') { await p.evaluate(() => document.querySelector('.x-ccard button').click()); await sleep(800); await p.screenshot({ path: `shots/ic-det-${dark ? 'n' : 'd'}.png` }); }
 await p.close();
}
await br.close(); srv.close?.(); process.exit(0);
