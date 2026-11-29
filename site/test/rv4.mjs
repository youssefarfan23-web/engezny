import puppeteer from 'puppeteer-core'; import { start } from './server.mjs'; import assert from 'node:assert/strict';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--lang=ar'], headless: 'new' });
let n = 0; const ok = (m, c) => { assert.ok(c, m); n++; console.log('ok -', m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function ctx(w = 390, h = 800) { const c = await br.createBrowserContext(); const p = await c.newPage(); await p.setViewport({ width: w, height: h, isMobile: w < 500, hasTouch: w < 500 }); await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar-EG', 'ar'] }); Object.defineProperty(navigator, 'language', { get: () => 'ar-EG' }); }); p.on('pageerror', (e) => console.log('PAGEERR', e.message)); await p.goto('http://localhost:18080/', { waitUntil: 'networkidle0' }); await sleep(900); return { c, p }; }
const txt = (p, sel) => p.$eval(sel, (e) => e.textContent).catch(() => null);
const clickText = async (p, sel, t) => { const h = await p.evaluateHandle((sel, t) => [...document.querySelectorAll(sel)].find((e) => e.textContent.trim().includes(t)), sel, t); const el = h.asElement(); if (!el) throw new Error('no ' + sel + ' ' + t); await el.click(); };
const closeWel = async (p) => { if (await p.$('.eg-wel-go')) { await p.click('.eg-wel-go'); await sleep(200); } };
const menuGo = async (p, t) => { const vis = await p.$eval('.eg-menu-btn', (e) => getComputedStyle(e).display !== 'none'); if (vis) { await p.click('.eg-menu-btn'); await sleep(200); await clickText(p, '.eg-mnav button', t); } };
const type = async (p, sel, v) => { await p.$eval(sel, (e) => { e.scrollIntoView({ block: 'center' }); e.focus(); e.select(); }); await p.keyboard.press('Backspace'); await p.type(sel, v); };

const probe = () => { const vw = innerWidth; const bad = []; document.querySelectorAll('body *').forEach(e => { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return; if (e.closest('.eg-bg,.eg-fx,svg,canvas,.eg-chips,.eg-tabs,[data-scroll],.eg-side,aside')) return; const r = e.getBoundingClientRect(); if (!r.width || !r.height) return; if (r.right > vw + 1 || r.left < -1) bad.push((e.className || e.tagName).toString().slice(0, 40) + ' ' + Math.round(r.left) + '-' + Math.round(r.right)); }); return { hs: document.documentElement.scrollWidth > vw + 1, sw: document.documentElement.scrollWidth, bad: [...new Set(bad)].slice(0, 5) }; };
let fails = 0; const rep = (n, r) => { const g = !r.hs && r.bad.length === 0; if (!g) fails++; console.log((g ? 'ok' : 'FAIL') + ' ' + n, JSON.stringify(r)); };
for (const W of [320, 390]) {
  const H = W === 320 ? 640 : 844;
  let A = await ctx(W, H); let p = A.p; await sleep(700);
  // welcome popup (fresh visitor)
  if (await p.$('.eg-wel-go')) { rep('welcome popup ' + W, await p.evaluate(probe)); await p.screenshot({ path: `shots/rv4/welcome-${W}.png` });
    const fit = await p.evaluate(() => { const m = document.querySelector('.eg-wel,.eg-modal'); if (!m) return null; const r = m.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight, sc: m.scrollHeight > m.clientHeight }; }); console.log('welcome box', JSON.stringify(fit)); await closeWel(p); }
  else console.log('no welcome popup at', W);
  await sleep(500);
  const pop = await p.$('.eg-pf-pop'); if (pop) { rep('profession popover ' + W, await p.evaluate(probe)); await p.screenshot({ path: `shots/rv4/profpop-${W}.png` }); }

  await p.evaluate(() => { location.hash = '#/auth/login'; }); await sleep(600); rep('auth login ' + W, await p.evaluate(probe)); await p.screenshot({ path: `shots/rv4/login-${W}.png`, fullPage: true });
  await p.evaluate(() => { location.hash = '#/auth/signup'; }); await sleep(600); rep('auth signup ' + W, await p.evaluate(probe)); await p.screenshot({ path: `shots/rv4/signup-${W}.png`, fullPage: true });
  await p.evaluate(() => { location.hash = '#/auth/recover'; }); await sleep(600); rep('auth recover ' + W, await p.evaluate(probe)); await p.screenshot({ path: `shots/rv4/recover-${W}.png`, fullPage: true });
  // signup for real (mock backend) then recovery modal + settings
  await p.evaluate(() => { location.hash = '#/auth/login'; }); await sleep(500); await clickText(p, '.eg-alt .eg-link', 'إنشاء حساب'); await sleep(400);
  await type(p, '#au', 'rv' + W); await sleep(900); await type(p, '#ap', 'Blue-Falcon-2026'); await type(p, '#ap2', 'Blue-Falcon-2026'); await p.click('button[type=submit]'); await p.waitForSelector('.eg-codes', { timeout: 20000 });
  rep('recovery codes modal ' + W, await p.evaluate(probe)); await p.screenshot({ path: `shots/rv4/codes-${W}.png` });
  await p.click('.eg-modal .eg-check input'); await p.click('.eg-modal .eg-btn:not(.is-ghost)'); await sleep(800);
  for (const t of ['account', 'security', 'devices', 'personal']) { await p.evaluate((t) => { location.hash = '#/settings/' + t; }, t); await sleep(700); rep('settings ' + t + ' ' + W, await p.evaluate(probe)); await p.screenshot({ path: `shots/rv4/set-${t}-${W}.png`, fullPage: true }); }
  const lo = await p.$$eval('button', (b) => b.length); console.log('btns', lo);
}
console.log('FAILS', fails); await br.close(); process.exit(0);
