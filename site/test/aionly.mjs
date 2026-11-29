import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (n, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + n); if (!c) fail++; };
const click = (p, txt) => p.evaluate((t) => { const b = [...document.querySelectorAll('button,a')].find(x => x.innerText.includes(t)); if (b) { b.click(); return true; } return false; }, txt);
for (const [W, night, lang] of [[390, false, 'ar'], [1280, true, 'ar'], [390, true, 'en'], [1280, false, 'de']]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.evaluateOnNewDocument((n, l) => { try { Object.defineProperty(navigator, 'languages', { get: () => [l] }); if (n) localStorage.setItem('engezny.theme.v1', '"night"'); localStorage.setItem('engezny.lang.v1', JSON.stringify(l)); } catch (e) {} }, night, lang);
  await p.setViewport({ width: W, height: 900, isMobile: W < 700 });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1500);
  const tag = `${W}-${night ? 'night' : 'light'}-${lang}`;
  // close welcome if any, open picker popup if shown
  await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(500);
  let pop = await p.$('.eg-pf-pop'); if (!pop) { await p.evaluate(() => { const b = [...document.querySelectorAll('.fv-cta')][0]; b && b.click(); }); await sleep(500); }
  await p.evaluate(() => { for (const h of document.querySelectorAll('.eg-pf-ghead')) if (h.getAttribute('aria-expanded') !== 'true') h.click(); }); await sleep(300);
  const names = await p.$$eval('.eg-pf-chip', e => e.map(x => x.innerText));
  ok(tag + ' new profession in picker', names.some(n => /الذكاء الاصطناعي بس|here for AI only/.test(n)));
  await p.evaluate(() => { const c = [...document.querySelectorAll('.eg-pf-chip')]; c.find(x => /graphic|مصمم جرافيك|Graphic/i.test(x.innerText)).click(); c.find(x => /الذكاء الاصطناعي بس|AI only/.test(x.innerText)).click(); }); await sleep(300);
  const sel = await p.$$eval('.eg-pf-chip[aria-pressed=true]', e => e.length); ok(tag + ' exclusive selection (1 chosen)', sel === 1);
  await p.screenshot({ path: `shots/aionly-picker-${tag}.png` });
  await p.evaluate(() => document.querySelector('.eg-pf-act .eg-wel-go').click()); await sleep(900);
  if (await p.$('.eg-pf-pop') === null && !/مفيش ترشيحات|No personal picks/.test(await p.evaluate(() => document.body.innerText))) { await p.evaluate(() => { const b = document.querySelector('.eg-side-for button') || [...document.querySelectorAll('nav button, header button')].find(x => /تخصصي|أدواتك|For you|Your tools|Für dich|Deine/i.test(x.innerText)); b && b.click(); }); await sleep(800); }
  const body = await p.evaluate(() => document.body.innerText);
  ok(tag + ' foryou page shows friendly empty state, no tools grid', /مفيش ترشيحات|No personal picks/.test(body) && !(await p.$('.eg-pf-page')) && (await p.$$('.eg-foryou .eg-card, .fy-grid .eg-card')).length === 0);
  await p.screenshot({ path: `shots/aionly-foryou-${tag}.png` });
  const ls = await p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /prof/.test(k))));
  ok(tag + ' saved aionly', /aionly/.test(ls));
  await p.reload({ waitUntil: 'load' }); await sleep(1500);
  ok(tag + ' no popup after reload', !(await p.$('.eg-pf-pop')));
  await p.evaluate(() => { location.hash = ''; }); await click(p, lang === 'ar' ? 'الرئيسية' : 'Home'); await sleep(600);
  const home = await p.evaluate(() => document.body.innerText); const nCards = await p.$$eval('.eg-card', e => e.length);
  ok(tag + ' home still shows tools (' + nCards + ' cards) and AI cta', nCards > 4 && /أدوات الذكاء الاصطناعي|AI tools/.test(home));
  await p.screenshot({ path: `shots/aionly-home-${tag}.png` });
  const ov = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth); ok(tag + ' no overflow', !ov); ok(tag + ' no errors ' + errs.join('|'), errs.length === 0);
  await cx.close();
}
await br.close(); srv.close && srv.close(); process.exit(fail ? 1 : 0);
