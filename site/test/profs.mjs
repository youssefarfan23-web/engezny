import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const live = process.env.SITE; const srv = live ? null : start();
const base = live || 'http://localhost:18080/';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const sleep = (t) => new Promise(r => setTimeout(r, t));
for (const w of [390, 1280]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
  await p.setViewport({ width: w, height: 900, isMobile: w < 500 });
  await p.goto(base, { waitUntil: 'networkidle0' }); await sleep(800);
  await p.click('.eg-wel-go'); await sleep(700);
  ok(!!(await p.$('.eg-pf-pop')), `w${w} popup shows on first visit after welcome`);
  ok(await p.$$eval('.eg-pf-gcard', e => e.length) === 6, `w${w} 6 profession groups`);
  await p.evaluate(() => document.querySelectorAll('.eg-pf-ghead[aria-expanded=false]').forEach(b => b.click())); await sleep(200);
  const allc = await p.$$eval('.eg-pf-gcard .eg-pf-chip', e => e.map(x => x.textContent)); ok(allc.length === 33 && new Set(allc).size === 33, `w${w} 33 unique professions across groups (${allc.length})`);
  await p.type('.eg-pf-search input', 'seo'); await sleep(200); const sr = await p.$$eval('.eg-pf-gcard .eg-pf-chip', e => e.length); ok(sr >= 2 && sr < 33, `w${w} profession search filters (${sr})`);
  await p.evaluate(() => { const i = document.querySelector('.eg-pf-search input'); i.select(); }); await p.keyboard.press('Backspace'); await sleep(200);
  if (w === 390) await p.screenshot({ path: 'shots/profs-popup-390.png' });
  await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-pf-gcard .eg-pf-chip')]; b[0].click(); b[1].click(); }); await sleep(200);
  ok(await p.$$eval('.eg-pf-chip[aria-pressed=true]', e => e.length) === 2 && await p.$$eval('.eg-pf-sel li', e => e.length) === 2, `w${w} multi-select works (2)`);
  await p.click('.eg-pf-pop .eg-wel-go'); await sleep(900);
  ok(!(await p.$('.eg-pf-pop')), `w${w} popup closes on save`);
  const foryou = await p.$$eval('.eg-pf-home .eg-card', e => e.length); ok(foryou === 8, `w${w} Tools For You block on home (8 cards)`);
  if (w === 1280) await p.screenshot({ path: 'shots/profs-home-1280.png' });
  // categories page order differs, count still 23 all present
  await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-links button, .eg-mnav button')].find(x => /التصنيفات/.test(x.textContent)); b && b.click(); }); await sleep(900);
  const names = await p.$$eval('.fv-cc-t b', e => e.map(x => x.textContent));
  ok(names.length === 33, `w${w} categories page still has all 33 (${names.length})`);
  ok(/الفيديو|الصوت|الصور|الخطوط|الألوان|توليد/.test(names[0]), `w${w} first category fits profession: ${names.slice(0, 3).join(', ')}`);
  await p.evaluate(() => [...document.querySelectorAll('.eg-pf-own button')][1].click()); await sleep(400);
  const n2 = await p.$$eval('.fv-cc-t b', e => e.map(x => x.textContent)); ok(n2[0] !== names[0] && n2.length === 33, `w${w} original-order toggle works`);
  if (w === 1280) await p.screenshot({ path: 'shots/profs-cats-1280.png' });
  // reload keeps selection (guest local)
  await p.reload({ waitUntil: 'networkidle0' }); await sleep(1200);
  ok(!(await p.$('.eg-pf-pop')), `w${w} no popup again after choosing`);
  await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-wel-go')][0]; b && b.click(); }); await sleep(500);
  ok(await p.$$eval('.eg-pf-home .eg-card', e => e.length) === 8, `w${w} selection persisted after reload`);
  // search still full
  await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-seg.eg-mode button')][0]; b && b.click(); }); await sleep(300);
  await p.type('.eg-search input', 'firefly'); await sleep(500);
  ok(await p.$$eval('.eg-card', e => e.length) >= 1, `w${w} full search still works`);
  await p.close();
}
// skip path
const p = await (await br.createBrowserContext()).newPage(); await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
await p.setViewport({ width: 1280, height: 900 }); await p.goto(base, { waitUntil: 'networkidle0' }); await sleep(800);
await p.click('.eg-wel-go'); await sleep(600); await p.click('.eg-pf-pop .eg-link'); await sleep(500);
ok(!(await p.$('.eg-pf-pop')), 'skip closes popup'); 
await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-links button')].find(x => /تخصصي/.test(x.textContent)); b && b.click(); }); await sleep(600);
ok(await p.$$eval('.eg-pf-gcard', e => e.length) === 6, 'profession page reachable after skip (edit later)');
console.log(fail ? 'FAILED ' + fail : 'all profession checks passed');
await br.close(); if (srv) srv.close(); process.exit(0);
