import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
for (const night of [false, true]) for (const prof of [false, true]) for (const w of [320, 360, 390, 430]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage();
  await p.evaluateOnNewDocument((n) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); if (n) localStorage.setItem('engezny.theme.v1', '"night"'); }, night);
  await p.setViewport({ width: w, height: 800, isMobile: true, hasTouch: true }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(700); await p.click('.eg-wel-go'); await sleep(500);
  if (prof) { await p.evaluate(() => document.querySelector('.eg-pf-gcard .eg-pf-chip').click()); await p.click('.eg-pf-pop .eg-wel-go'); } else { await p.click('.eg-pf-pop .eg-link'); } await sleep(700);
  const vis = () => p.evaluate(() => { const b = document.querySelector('.eg-side li:first-child button'); const r = b.getBoundingClientRect(); return b.textContent.includes('كل الأدوات') && r.right <= innerWidth + 1 && r.left >= 0 && r.width > 40; });
  let good = await vis();
  await p.evaluate(() => { const ul = document.querySelector('.eg-side ul'); ul.scrollLeft = -600; }); await sleep(300); good = good && await vis(); // scrolled away: still pinned
  if (prof) { await p.evaluate(() => document.querySelector('.eg-side-for button').click()); await sleep(500); good = good && await vis(); }
  ok(good, `${night ? 'night' : 'light'} w${w} ${prof ? 'with' : 'no'} professions: كل الأدوات first and visible (also after scrolling strip)`);
  if (w === 390 && prof) { await p.evaluate(() => document.querySelector('.eg-side ul').scrollLeft = -600); await sleep(300); await p.screenshot({ path: `shots/strip-${night ? 'night' : 'light'}-390.png`, clip: { x: 0, y: 0, width: 390, height: 160 } }); }
  await cx.close();
}
console.log(fail ? 'FAILED ' + fail : 'all passed'); await br.close(); srv.close(); process.exit(0);
