import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (n, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + n); if (!c) fail++; };
for (const [W, night, lang] of [[390, false, 'ar'], [390, true, 'ar'], [1280, false, 'ar'], [1280, true, 'ar'], [320, false, 'ar'], [390, false, 'en']]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.evaluateOnNewDocument((n, l) => { try { Object.defineProperty(navigator, 'languages', { get: () => [l] }); localStorage.setItem('engezny.lang.v1', JSON.stringify(l)); if (n) localStorage.setItem('engezny.theme.v1', '"night"'); } catch (e) {} }, night, lang);
  await p.setViewport({ width: W, height: 900, isMobile: W < 700, deviceScaleFactor: 2 });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1200); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(400);
  const tag = `${W}-${night ? 'night' : 'light'}-${lang}`; const t = await p.evaluate(() => document.body.innerText);
  if (lang === 'ar') { ok(tag + ' new headline', t.includes('أي حاجة عايز تنجزها، ليها أداة')); ok(tag + ' new description', t.includes('اكتشف الأدوات اللي هتوفر وقتك وتسهّل عليك إنجاز أي حاجة')); ok(tag + ' about text', t.includes('وأسهّل على أي حد الوصول للأداة اللي يحتاجها')); ok(tag + ' no designer-only wording', !/لكل مصمم|للمصممين/.test(t)); }
  else { ok(tag + ' en headline', t.includes('Whatever you want to get done')); ok(tag + ' no designer-only', !/every designer|for designers/i.test(t)); }
  const hero = await p.$('.eg-hero'); await hero.screenshot({ path: `shots/hero-${tag}.png` });
  await p.evaluate(() => document.querySelector('.eg-about')?.scrollIntoView({ block: 'center' })); await sleep(700); const ab = await p.$('.eg-about'); await ab.screenshot({ path: `shots/about-${tag}.png` });
  ok(tag + ' no overflow', !(await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth))); ok(tag + ' no errors', errs.length === 0); await cx.close();
}
await br.close(); process.exit(fail ? 1 : 0);
