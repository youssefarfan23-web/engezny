import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
for (const night of [false, true]) for (const w of [390, 320]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage();
  await p.evaluateOnNewDocument((n) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); if (n) localStorage.setItem('engezny.theme.v1', '"night"'); }, night);
  await p.setViewport({ width: w, height: 700, isMobile: true, hasTouch: true }); await p.goto('https://engezny.pages.dev/', { waitUntil: 'load' }); await sleep(1500);
  await p.click('.eg-wel-go').catch(() => {}); await sleep(600); const sk = await p.$('.eg-pf-pop .eg-link'); if (sk) await sk.click(); await sleep(600);
  const dis = await p.$('.eg-vbanner button, .eg-visitor button'); 
  await p.evaluate(() => document.querySelector('.eg-modehint').scrollIntoView({ block: 'center' })); await sleep(500);
  const r = await p.evaluate(() => { const e = document.querySelector('.eg-modehint').getBoundingClientRect(); return [Math.round(e.left), Math.round(innerWidth - e.right)]; });
  await p.screenshot({ path: `shots/aibox-live-${night ? 'night' : 'light'}-${w}.png` }); console.log(night, w, 'margins L/R', r, 'popup open:', !!(await p.$('.eg-pf-pop'))); await cx.close();
}
await br.close(); process.exit(0);
