import { start } from './server.mjs'; import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const srv = start(); let used = 0; const MAX = 5; const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
for (const [w, lang] of [[390, 'ar'], [1280, 'en']]) {
  used = 0; const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.evaluateOnNewDocument((l) => { Object.defineProperty(navigator, 'languages', { get: () => [l] }); }, lang);
  await p.setViewport({ width: w, height: 900, isMobile: w < 500, hasTouch: w < 500 }); await p.setRequestInterception(true);
  const left = () => ({ ok: true, left: Math.max(0, MAX - used), max: MAX, reset_in: used ? 86000 : 0 });
  p.on('request', r => { const u = r.url(), m = r.method();
    if (!u.includes('/api/prompt')) return r.continue();
    if (m === 'OPTIONS') return r.respond({ status: 204, headers: H });
    if (u.includes('prompt-left')) return r.respond({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify(left()) });
    if (used >= MAX) return r.respond({ status: 429, contentType: 'application/json', headers: H, body: JSON.stringify({ ok: false, error: 'daily_cap', retry_after: 86000, ...left() }) });
    used++; r.respond({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify({ ok: true, prompt: 'Test prompt ' + used, ...left() }) }); });
  await p.goto('http://localhost:18080/#/prompt', { waitUntil: 'networkidle0' }); await sleep(1200); await p.evaluate(() => document.querySelector('.eg-wel-x,.eg-wel-go')?.click());
  const q = () => p.evaluate(() => { const e = document.querySelector('.pg-quota'); return e ? { left: e.dataset.left, big: e.querySelector('.pg-q-n').innerText, top: e.getBoundingClientRect().top < document.querySelector('#pg-tool').getBoundingClientRect().top, t: e.innerText.replace(/\n/g, ' ') } : null; });
  let st = await q(); console.log(lang, st && st.t); ok(`${lang} big 5 at start, above the form, short note`, st && st.big === '5' && st.top && st.t.length < 90);
  if (w === 390) await p.screenshot({ path: 'shots/quota-ar-390-start.png' });
  await p.click('#pg-tool'); await sleep(300); await p.type('.pg-pop input', 'cursor'); await sleep(400); await p.click('.pg-pop li'); await sleep(200);
  await p.type('#pg-req', 'refactor utils/date.ts to date-fns v3');
  for (let i = 1; i <= 5; i++) { await p.click('.pg-go'); await sleep(700); st = await q(); ok(`${lang} after request ${i}: left ${MAX - i}`, st.left === String(MAX - i) && st.big === String(MAX - i)); }
  if (w === 390) await p.screenshot({ path: 'shots/quota-ar-390-zero.png' });
  await p.click('.pg-go'); await sleep(700); const et = await p.evaluate(() => document.querySelector('.pg-err')?.innerText || ''); console.log('ERR', et.replace(/\n/g, ' '));
  ok(`${lang} 6th shows daily limit message`, lang === 'ar' ? /حد اليومي/.test(et) : /daily prompt limit/.test(et)); st = await q(); ok(`${lang} counter stays 0`, st.left === '0');
  await p.reload({ waitUntil: 'networkidle0' }); await sleep(1200); await p.evaluate(() => document.querySelector('.eg-wel-x,.eg-wel-go')?.click()); st = await q(); ok(`${lang} after refresh still 0 (from server)`, st && st.left === '0');
  if (w === 390) { await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: 'shots/quota-ar-390-top.png' }); }
  ok(`${lang} overflow none`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); ok(`${lang} no page errors`, errs.length === 0); await cx.close();
}
console.log('FAILS', fail); await br.close(); srv.close(); process.exit(0);
