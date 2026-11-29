import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
for (const w of [320, 390]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage();
  await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
  await p.setViewport({ width: w, height: 800, isMobile: true, hasTouch: true }); await p.goto('https://engezny.pages.dev/', { waitUntil: 'load' }); await sleep(1500); await p.click('.eg-wel-go'); await sleep(500);
  await p.evaluate(() => document.querySelector('.eg-pf-gcard .eg-pf-chip').click()); await p.click('.eg-pf-pop .eg-wel-go'); await sleep(800);
  await p.evaluate(() => document.querySelector('.eg-side-for button').click()); await sleep(800);
  await p.evaluate(() => document.querySelector('.eg-side ul').scrollLeft = -700); await sleep(400);
  console.log(w, await p.evaluate(() => { const r = document.querySelector('.eg-side li:first-child button').getBoundingClientRect(); return [document.querySelector('.eg-side li:first-child button').textContent, Math.round(r.left), Math.round(r.right), document.querySelector('.eg-side ul').scrollLeft]; }));
  await p.screenshot({ path: `shots/strip-live-${w}.png`, clip: { x: 0, y: 0, width: w, height: 190 } }); await cx.close();
}
await br.close(); process.exit(0);
