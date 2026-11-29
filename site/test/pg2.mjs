import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let pass = 0, fail = 0; const ok = (m, c) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
for (const [W, night, lang] of [[1280, false, 'ar'], [1280, true, 'ar'], [390, false, 'ar'], [390, true, 'ar'], [390, false, 'en']]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => { if (r.url().includes('/api/')) return r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true,"v":1,"tools":[],"cats":[],"profs":[],"content":{}}' }); r.continue(); });
  await p.evaluateOnNewDocument((l) => { try { localStorage.setItem('engezny.lang.v1', JSON.stringify(l)); } catch (e) {} }, lang);
  await p.setViewport({ width: W, height: 900, isMobile: W < 700, hasTouch: W < 700 });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1800); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(300); await p.keyboard.press('Escape'); await sleep(300);
  if (night) await p.evaluate(() => document.querySelector('.eg-app').setAttribute('data-theme', 'night'));
  const r = await p.evaluate(() => { const c = document.querySelector('.pg-cta'), para = document.querySelector('.eg-hero > p'), mh = document.querySelector('.eg-modehint'); const R = (e) => e.getBoundingClientRect(); return { afterPara: R(c).top >= R(para).bottom - 1, aboveHint: R(c).bottom <= R(mh).top + 1, go: c.querySelector('.pg-cta-go')?.innerText, tag: c.tagName, ov: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1, y: Math.round(R(c).top) }; });
  console.log(W, night, lang, JSON.stringify(r));
  ok(W + ' under paragraph', r.afterPara); ok('above explainer', r.aboveHint); ok('is a button with label', r.tag === 'BUTTON' && /افتح الأداة|Open tool/.test(r.go)); ok('no h-scroll', r.ov);
  await p.evaluate(() => document.querySelector('.pg-cta').scrollIntoView({ block: 'center' })); await sleep(300);
  await p.screenshot({ path: `shots/pg2-${W}-${night ? 'night' : 'light'}-${lang}.png` });
  // keyboard: focus and Enter opens page
  await p.focus('.pg-cta'); const fo = await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle); ok('focus ring', fo !== 'none');
  await p.keyboard.press('Enter'); await sleep(500); ok('Enter opens prompt page', !!(await p.$('.pg-box')));
  ok('errors ' + errs.join('|'), errs.length === 0); await cx.close();
}
console.log('pass', pass, 'fail', fail); await br.close(); process.exit(0);
