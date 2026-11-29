import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
for (const dark of [false, true]) {
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); await p.setRequestInterception(true);
 p.on('request', r => (r.url().includes('workers.dev') || r.url().includes('script.google') ? r.abort() : r.continue()));
 await p.evaluateOnNewDocument((d) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); try { localStorage.setItem('eg-theme', d ? 'dark' : 'light'); } catch {} }, dark);
 await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }]);
 await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1800);
 await p.click('.eg-wel-go').catch(() => {}); await sleep(400);
 await p.type('#eg-ai-in', 'عايز أكبر صورة'); await p.keyboard.press('Enter'); await sleep(1200);
 await p.evaluate(() => document.querySelector('#eg-ai-in').scrollIntoView({ block: 'start' })); await sleep(300);
 await p.screenshot({ path: `shots/s1-${dark ? 'night' : 'day'}.png` }); await cx.close();
}
srv.close?.(); await br.close(); process.exit(0);
