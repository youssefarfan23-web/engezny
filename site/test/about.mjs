import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
for (const [night, w] of [[false, 390], [true, 390], [false, 1280], [true, 1280]]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  await p.evaluateOnNewDocument((n) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); if (n) localStorage.setItem('engezny.theme.v1', '"night"'); }, night);
  await p.setViewport({ width: w, height: 800, isMobile: w < 800, hasTouch: w < 800 }); await p.goto(process.env.SITE || 'http://localhost:18080/', { waitUntil: 'load' }); await sleep(900); await p.click('.eg-wel-go').catch(() => {}); await sleep(500); const s = await p.$('.eg-pf-pop .eg-link'); if (s) await s.click(); await sleep(400);
  await p.evaluate(() => document.querySelector('.eg-about').scrollIntoView({ block: 'center' })); await sleep(900);
  const r = await p.evaluate(() => { const i = document.querySelector('.eg-about-ava'); const b = i.getBoundingClientRect(); return { ok: i.complete && i.naturalWidth > 0, src: i.currentSrc.split('/').pop(), w: Math.round(b.width), h: Math.round(b.height), sw: document.documentElement.scrollWidth, iw: innerWidth }; });
  console.log(night ? 'night' : 'light', w, JSON.stringify(r), 'errs', errs.length); await p.screenshot({ path: `shots/about-${process.env.SITE ? 'live-' : ''}${night ? 'night' : 'light'}-${w}.png` }); await cx.close();
}
await br.close(); srv.close(); process.exit(0);
