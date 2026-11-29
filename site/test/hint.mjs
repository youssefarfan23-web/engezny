import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
let fail = 0;
for (const night of [false, true]) for (const w of [320, 360, 375, 390, 430]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage();
  await p.evaluateOnNewDocument((n) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); if (n) localStorage.setItem('engezny.theme.v1', '"night"'); }, night);
  await p.setViewport({ width: w, height: 800, isMobile: true, hasTouch: true }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(700); await p.click('.eg-wel-go').catch(() => {}); await sleep(500);
  const r = await p.evaluate(() => { const e = document.querySelector('.eg-modehint').getBoundingClientRect(); const s = document.querySelector('.eg-search, .eg-seg.eg-mode').getBoundingClientRect(); return { l: Math.round(e.left), r: Math.round(innerWidth - e.right), sl: Math.round(s.left), sr: Math.round(innerWidth - s.right), bs: getComputedStyle(document.querySelector('.eg-modehint')).boxSizing }; });
  const good = r.l >= 8 && r.r >= 8 && Math.abs(r.l - r.r) <= 1; if (!good) fail++;
  console.log(night ? 'night' : 'light', w, JSON.stringify(r), good ? 'ok' : 'BAD');
  if (w === 390) await p.screenshot({ path: `shots/hint-${night ? 'night' : 'light'}-390-${process.argv[2] || 'x'}.png`, clip: { x: 0, y: 0, width: 390, height: 800 } });
  await cx.close();
}
console.log(fail ? 'FAILED ' + fail : 'all centered'); await br.close(); srv.close(); process.exit(0);
