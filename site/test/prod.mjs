import puppeteer from 'puppeteer-core'; import assert from 'node:assert/strict';
const SITE = 'https://engezny.pages.dev/'; const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let n = 0; const ok = (m, c) => { if (!c) { console.log('FAIL -', m); } else { n++; console.log('ok -', m); } };
async function ctx(w) { const c = await br.createBrowserContext(); const p = await c.newPage(); await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); }); await p.setViewport({ width: w, height: 850 }); p.on('pageerror', (e) => console.log('PAGEERR', e.message)); await p.goto(SITE, { waitUntil: 'networkidle0' }); await sleep(900); if (await p.$('.eg-wel-go')) await p.click('.eg-wel-go'); return p; }
const type = async (p, sel, v) => { await p.$eval(sel, (e) => { e.scrollIntoView({ block: 'center' }); e.focus(); e.select(); }); await p.keyboard.press('Backspace'); await p.type(sel, v); };
const clickText = async (p, sel, t) => { const h = await p.evaluateHandle((sel, t) => [...document.querySelectorAll(sel)].find((e) => e.offsetParent && e.textContent.includes(t)), sel, t); const el = h.asElement(); if (!el) throw new Error('no ' + t); await el.click(); };
const U = 'zz_test_' + Math.random().toString(36).slice(2, 7), PW = 'Blue-Falcon-2026';
const A = await ctx(1280); const t0 = Date.now();
const t = async (f) => { const s = Date.now(); const r = await f(); return [r, Date.now() - s]; };
ok('no Instinct bar/branding in page', !(await A.evaluate(() => /instinct|made for/i.test(document.body.innerText))));
await A.evaluate(() => document.querySelectorAll('.eg-fav')[1].click()); await sleep(300);
await A.evaluate(() => [...document.querySelectorAll('.eg-loginbtn')].find((b) => b.offsetParent).click()); await sleep(300); await clickText(A, '.eg-alt .eg-link', 'إنشاء');
await type(A, '#au', U); await A.waitForFunction(() => /متاح/.test(document.querySelector('#au-h')?.textContent || ''), { timeout: 30000 }); ok('live username check on production', true);
await type(A, '#ap', PW); await type(A, '#ap2', PW); const s1 = Date.now(); await A.click('button[type=submit]');
await A.waitForSelector('.eg-codes', { timeout: 60000 }); ok('signup succeeded on real backend, ms=' + (Date.now() - s1), true);
const codes = await A.$$eval('.eg-codes code', (e) => e.map((x) => x.textContent)); ok('8 recovery codes', codes.length === 8);
await A.click('.eg-modal .eg-check input'); await A.click('.eg-modal .eg-btn:not(.is-ghost)'); await sleep(1500);
ok('logged in, greeting', !!(await A.$('.eg-greet'))); await A.evaluate(() => document.querySelector('.eg-theme').click()); await sleep(5000);
ok('favorites/theme pushed (sync idle, no error bar)', !(await A.$('.eg-sync.is-bad')));
// second device
const B = await ctx(390); await B.click('.eg-menu-btn'); await sleep(300); await clickText(B, '.eg-mnav button', 'دخول'); await sleep(300);
await type(B, '#au', U.toUpperCase()); await type(B, '#ap', 'wrong'); await B.click('button[type=submit]'); await B.waitForSelector('.eg-err', { timeout: 40000 }); ok('wrong password rejected', /غلط/.test(await B.$eval('.eg-err', (e) => e.textContent)));
await type(B, '#ap', PW); const s2 = Date.now(); await B.click('button[type=submit]'); await B.waitForSelector('.eg-greet', { timeout: 60000 }); ok('login on 2nd device (uppercase username) ms=' + (Date.now() - s2), true);
await sleep(1500); ok('2nd device got night theme and favorite from device 1', await B.evaluate(() => document.querySelector('.eg-app').dataset.theme === 'night' && document.querySelectorAll('.eg-fav[aria-pressed="true"]').length >= 1));
await B.screenshot({ path: 'shots/prod-390.png' });
// sessions on A
await A.evaluate(() => document.querySelector('.eg-acct').click()); await sleep(400); await clickText(A, '.eg-tabs button', 'الأجهزة'); await A.waitForSelector('.eg-sess li', { timeout: 40000 }); await sleep(500);
ok('2 devices listed', (await A.$$('.eg-sess li')).length === 2); await A.screenshot({ path: 'shots/prod-devices.png' });
await clickText(A, '.eg-sess .eg-btn', 'إنهاء الجلسة'); await sleep(300); await clickText(A, '.eg-modal .eg-btn', 'أيوه'); await sleep(5000);
await B.evaluate(() => window.dispatchEvent(new Event('focus'))); await sleep(7000);
ok('revoked device logged out', await B.evaluate(() => !localStorage.getItem('engezny.auth.v1') && !sessionStorage.getItem('engezny.auth.v1')));
// persistence: remember off -> session storage; reload A keeps login
await A.reload({ waitUntil: 'networkidle0' }); await sleep(3000); ok('reload keeps login (same tab session)', !!(await A.$('.eg-acct')));
console.log('TEST_USER', U); console.log(n + ' prod checks passed'); await br.close(); process.exit(0);
