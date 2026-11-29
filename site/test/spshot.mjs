import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const tag = process.argv[2]; const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
for (const w of [390, 360]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage();
  await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
  await p.setViewport({ width: w, height: 844, isMobile: true, hasTouch: true }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(800); await p.click('.eg-wel-go'); await sleep(500); await p.click('.eg-pf-pop .eg-link'); await sleep(500);
  await p.evaluate(() => document.querySelector('.eg-stats').scrollIntoView({ block: 'start' })); await sleep(300); await p.screenshot({ path: `shots/sp-${tag}-home-${w}.png` });
  await p.evaluate(() => document.querySelector('.eg-side ul li:nth-child(8) button').click()); await sleep(800); await p.screenshot({ path: `shots/sp-${tag}-cat-${w}.png` });
  console.log(w, await p.evaluate(() => { const g = document.querySelector('.eg-grid'); const c = g.querySelector('.eg-card'); const cr = c.getBoundingClientRect(); return { cardL: Math.round(cr.left), cardW: Math.round(cr.width), pad: getComputedStyle(c).padding, gap: getComputedStyle(g).rowGap, sw: document.documentElement.scrollWidth }; }));
  await cx.close();
}
await br.close(); srv.close(); process.exit(0);
