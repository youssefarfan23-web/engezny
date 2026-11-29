import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
for (const w of [320, 360, 390, 430, 1280]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
  await p.setViewport({ width: w, height: 800, isMobile: w < 500, hasTouch: w < 500 }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(800);
  await p.click('.eg-wel-go'); await sleep(600);
  await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-pf-gcard .eg-pf-chip')]; b[0].click(); b[1].click(); }); await sleep(200);
  await p.click('.eg-pf-pop .eg-wel-go'); await sleep(800);
  const home = await p.$eval('.eg-pf-home', e => getComputedStyle(e).display).catch(() => 'none');
  const chip = await p.evaluate(() => [...document.querySelectorAll('.eg-side-for button')].some(b => b.offsetParent));
  ok(chip, `w${w} أدواتك chip visible in strip/sidebar`); ok(w < 900 ? home === 'none' : home !== 'none', `w${w} home block ${w < 900 ? 'hidden on phone' : 'kept on desktop'}`);
  if (w === 390) await p.screenshot({ path: 'shots/mob-home-390.png' });
  await p.evaluate(() => document.querySelector('.eg-side-for button').click()); await sleep(800);
  ok(await p.$$eval('.fy-sec', e => e.length) > 0, `w${w} chip opens grouped foryou`);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `w${w} no horizontal overflow`);
  if (w === 390) await p.screenshot({ path: 'shots/mob-foryou-390.png' });
  ok(errs.length === 0, `w${w} no console errors`); await cx.close();
}
console.log(fail ? 'FAILED ' + fail : 'all passed'); await br.close(); srv.close(); process.exit(0);
