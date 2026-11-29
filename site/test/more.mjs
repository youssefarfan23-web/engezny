import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
for (const w of [360, 390, 1280]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
  await p.setViewport({ width: w, height: 800, isMobile: w < 500, hasTouch: w < 500 }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(800);
  await p.click('.eg-wel-go').catch(() => {}); await sleep(500);
  await p.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find(x => /التصنيفات|تصفح كل/.test(x.innerText)); b && b.click(); }); await sleep(700);
  await p.evaluate(() => { const b = [...document.querySelectorAll('.fv-cc')].find(x => /البرمجة/.test(x.innerText)); b.click(); }); await sleep(800);
  const n0 = await p.$$eval('.eg-card', e => e.length); ok(n0 === 24, `w${w} first 24 cards (${n0})`);
  await p.evaluate(() => document.querySelector('.fy-more').scrollIntoView({ block: 'center' }));
  const pos = await p.evaluate(() => { const b = document.querySelector('.fy-more').getBoundingClientRect(), pr = document.querySelector('.fy-more').parentElement.getBoundingClientRect(); return { off: Math.abs((b.left + b.width / 2) - (pr.left + pr.width / 2)) }; });
  ok(pos.off < 3, `w${w} button centered (off ${pos.off.toFixed(1)}px)`);
  await p.click('.fy-more'); await sleep(500);
  const n1 = await p.$$eval('.eg-card', e => e.length); ok(n1 > 24, `w${w} expanded (${n1})`);
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.6)); await sleep(300);
  const y0 = await p.evaluate(() => scrollY);
  await p.evaluate(() => { const c = [...document.querySelectorAll('.eg-card')].filter(x => { const r = x.getBoundingClientRect(); return r.top > 100 && r.bottom < innerHeight; })[0]; c.querySelector('.eg-fav').click(); }); await sleep(700);
  const n2 = await p.$$eval('.eg-card', e => e.length), y1 = await p.evaluate(() => scrollY);
  ok(n2 === n1, `w${w} list stays open after heart (${n2}/${n1})`); ok(Math.abs(y1 - y0) < 5, `w${w} scroll kept (${y0} -> ${y1})`);
  await p.evaluate(() => { const c = [...document.querySelectorAll('.eg-card')].filter(x => { const r = x.getBoundingClientRect(); return r.top > 100 && r.bottom < innerHeight; })[0]; c.querySelector('.eg-fav').click(); }); await sleep(500);
  ok(await p.$$eval('.eg-card', e => e.length) === n1, `w${w} still open after un-favorite`);
  if (w === 390) { await p.evaluate(() => window.scrollTo(0, 0)); await p.evaluate(() => document.querySelector('.fy-more') && document.querySelector('.fy-more').scrollIntoView({ block: 'center' })); await p.screenshot({ path: 'shots/more-390.png' }); }
  ok(errs.length === 0, `w${w} no console errors`); await cx.close();
}
console.log(fail ? 'FAILED ' + fail : 'all passed'); await br.close(); srv.close(); process.exit(0);
