import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
for (const w of [390, 1280]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); localStorage.setItem('engezny.theme.v1', '"night"'); });
  await p.setViewport({ width: w, height: 900, isMobile: w < 500 }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(900);
  const th = await p.evaluate(() => document.querySelector('.eg-app').dataset.theme); console.log(w, 'theme', th);
  await p.click('.eg-wel-go'); await sleep(700); await p.screenshot({ path: `shots/dark-popup-${w}.png` });
  await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-pf-gcard .eg-pf-chip')]; for (const i of [0, 1, 2]) b[i].click(); }); await sleep(300);
  await p.screenshot({ path: `shots/dark-picker-${w}.png` });
  await p.click('.eg-pf-pop .eg-wel-go'); await sleep(900); await p.screenshot({ path: `shots/dark-home-${w}.png` });
  await p.evaluate(() => { const b = document.querySelector('.eg-pf-home .eg-link'); b && b.click(); }); await sleep(900); await p.screenshot({ path: `shots/dark-foryou-${w}.png` });
  await p.evaluate(() => window.scrollBy(0, 700)); await sleep(300); await p.screenshot({ path: `shots/dark-foryou2-${w}.png` });
  console.log(w, 'errors', errs.length, errs[0]||''); await cx.close();
}
await br.close(); srv.close(); process.exit(0);
