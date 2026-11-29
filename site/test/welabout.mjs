import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = process.env.SITE ? null : start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
for (const [night, w] of [[false, 390], [true, 390], [false, 1280], [true, 1280]]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage();
  await p.evaluateOnNewDocument((n) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); if (n) localStorage.setItem('engezny.theme.v1', '"night"'); }, night);
  await p.setViewport({ width: w, height: 800, isMobile: w < 800, hasTouch: w < 800 }); await p.goto(process.env.SITE || 'http://localhost:18080/', { waitUntil: 'load' }); await sleep(1200);
  const r = await p.evaluate(() => { const a = document.querySelector('.eg-about'); const wl = document.querySelector('.eg-wel'); return { welcomeShown: !!wl, aboutInDom: !!a, aboutVisible: !!a && a.offsetParent !== null }; });
  await p.evaluate(() => document.querySelector('.eg-about')?.scrollIntoView({ block: 'center' })); await sleep(500);
  console.log(night ? 'night' : 'light', w, JSON.stringify(r)); await p.screenshot({ path: `shots/welabout-${night ? 'night' : 'light'}-${w}.png` }); await cx.close();
}
await br.close(); srv && srv.close(); process.exit(0);
