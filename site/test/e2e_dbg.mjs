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

// ---- guest, phone
let A = await ctx(390); let p = A.p; await closeWel(p);
ok('guest: banner shown', !!(await p.$('.eg-banner')));
await p.click('.eg-menu-btn'); await sleep(300);
ok('guest: login entry in menu', await p.evaluate(() => [...document.querySelectorAll('.eg-mnav button')].some((b) => /دخول/.test(b.textContent))));
await p.click('.eg-menu-btn'); await sleep(200);
await p.click('.eg-fav'); await sleep(300); await p.evaluate(() => document.querySelectorAll('.eg-fav')[3].click()); await sleep(300);
ok('guest: 2 favorites saved to localStorage', await p.evaluate(() => JSON.parse(localStorage.getItem('engezny.favs.v1')).length === 2));
await p.reload({ waitUntil: 'networkidle0' }); await sleep(600); await closeWel(p);
ok('guest: favorites survive reload', await p.evaluate(() => document.querySelectorAll('.eg-fav[aria-pressed="true"]').length >= 2));
await p.evaluate(() => document.querySelector('.eg-banner-x').click()); await sleep(100); await p.reload({ waitUntil: 'networkidle0' }); await sleep(500);
ok('guest: banner stays dismissed', !(await p.$('.eg-banner')));
// ---- signup
await menuGo(p, 'دخول'); await sleep(300); await clickText(p, '.eg-alt .eg-link', 'إنشاء حساب'); await sleep(300);
await type(p, '#au', 'ab'); await sleep(300); ok('signup: short name flagged live', /٣ حروف|3/.test(await txt(p, '#au-h')));
await type(p, '#au', 'bad name'); await sleep(300); ok('signup: bad chars flagged', /مسموح/.test(await txt(p, '#au-h')));
await type(p, '#au', 'Youssef'); await sleep(900); console.log('HINT', await txt(p, '#au-h')); ok('signup: available shown', /متاح/.test(await txt(p, '#au-h')));
srv.B.call({ action: 'signup', username: 'taken_one', key: 'x'.repeat(44) });
await type(p, '#au', 'taken_one'); await sleep(900); ok('signup: taken + suggestions', /مستخدم/.test(await txt(p, '#au-h')) && (await p.$$('.eg-sug button')).length > 0);
await p.click('.eg-sug button'); await sleep(900); ok('signup: suggestion fills name & is available', /متاح/.test(await txt(p, '#au-h')));
await type(p, '#au', 'Youssef'); await sleep(800);
await type(p, '#ap', '12345678'); await type(p, '#ap2', '12345678'); await p.click('button[type=submit]'); await sleep(300); ok('signup: weak password rejected', /ضعيفة/.test(await txt(p, '.eg-err')));
await type(p, '#ap', 'Blue-Falcon-2026'); await type(p, '#ap2', 'Blue-Falcon-2025'); await p.click('button[type=submit]'); await sleep(300); ok('signup: mismatch rejected', /مش زي/.test(await txt(p, '.eg-err')));
ok('signup: remember-me off by default', await p.$eval('.eg-auth .eg-check input', (e) => !e.checked));
await p.screenshot({ path: 'shots/signup-390.png', fullPage: true });
await type(p, '#ap2', 'Blue-Falcon-2026'); await p.click('button[type=submit]'); await p.waitForSelector('.eg-codes', { timeout: 20000 });
const codes = await p.$$eval('.eg-codes code', (e) => e.map((x) => x.textContent)); ok('signup: 8 recovery codes shown', codes.length === 8);
ok('signup: continue disabled until saved checked', await p.$eval('.eg-modal .eg-btn:not(.is-ghost)', (e) => e.disabled)); await p.screenshot({ path: 'shots/recovery-390.png' });
await p.click('.eg-modal .eg-check input'); await p.click('.eg-modal .eg-btn:not(.is-ghost)'); await sleep(800);
ok('signup: logged in, greeting card with nickname', /Youssef/.test((await txt(p, '.eg-greet')) || ''));
ok('signup: server stored favorites moved from guest', JSON.parse(srv.B.sheets.Users.rows.find((r) => r[1] === 'Youssef')[9]).favs.length === 2);
ok('signup: remember off => token in sessionStorage not localStorage', await p.evaluate(() => !!sessionStorage.getItem('engezny.auth.v1') && !localStorage.getItem('engezny.auth.v1')));
await p.screenshot({ path: 'shots/home-user-390.png' });
// toggle theme + favorite as user -> stored in account
await p.evaluate(() => document.querySelector('.eg-theme').click()); await p.evaluate(() => document.querySelectorAll('.eg-fav')[5].click()); await sleep(2500);
const row = () => JSON.parse(srv.B.sheets.Users.rows.find((r) => r[1] === 'Youssef')[9]);
ok('sync: theme + 3 favs saved on server', row().theme === 'night' && row().favs.length === 3);
// ---- device 2, desktop, login with remember
let Bx = await ctx(1280, 900); let q = Bx.p; await closeWel(q);
await q.evaluate(() => [...document.querySelectorAll('.eg-loginbtn')].find((b) => b.offsetParent).click()); await sleep(300);
await type(q, '#au', 'YOUSSEF'); await type(q, '#ap', 'wrong-password'); await q.click('button[type=submit]'); await sleep(1500); ok('login: wrong password message', /غلط/.test(await txt(q, '.eg-err')));
await type(q, '#ap', 'Blue-Falcon-2026'); await q.click('.eg-auth .eg-check input'); await q.click('button[type=submit]'); await sleep(2500);
ok('login (case-insensitive): synced 3 favs + night theme on device 2', await q.evaluate(() => document.querySelector('.eg-app').dataset.theme === 'night' && document.querySelectorAll('.eg-fav[aria-pressed="true"]').length >= 3));
ok('login: remember on => localStorage token', await q.evaluate(() => !!localStorage.getItem('engezny.auth.v1')));
await q.screenshot({ path: 'shots/home-user-1280.png' });
await q.evaluate(() => document.querySelectorAll('.eg-fav[aria-pressed="true"]')[0].click()); await sleep(2500);
ok('sync: removal on device 2 reaches server', row().favs.length === 2);
await p.evaluate(() => window.dispatchEvent(new Event('focus'))); await sleep(1500);
ok('sync: device 1 picks up change on focus', await p.evaluate(() => JSON.parse(sessionStorage.getItem('engezny.cache.v1')).data.favs.length === 2));
// recently used
await q.evaluate(() => { document.querySelector('.eg-card-link').addEventListener('click', (e) => e.preventDefault(), { once: true }); document.querySelector('.eg-card-link').click(); }); await sleep(2200);
ok('recent: opening a tool is stored in account', (row().recent || []).length === 1);
// settings + devices
await q.evaluate(() => document.querySelector('.eg-acct').click()); await sleep(400); await q.screenshot({ path: 'shots/settings-1280.png' });
await clickText(q, '.eg-tabs button', 'الأجهزة'); await sleep(1500);
ok('devices: 2 sessions, one marked current', (await q.$$('.eg-sess li')).length === 2 && (await q.$$('.eg-sess li.is-cur')).length === 1);
await q.screenshot({ path: 'shots/devices-1280.png' });
await clickText(q, '.eg-sess .eg-btn', 'إنهاء الجلسة'); await sleep(300); ok('devices: confirmation shown before revoke', !!(await q.$('.eg-modal')));
await clickText(q, '.eg-modal .eg-btn', 'إلغاء'); await sleep(200); ok('devices: cancel keeps session', (await q.$$('.eg-sess li')).length === 2);
await clickText(q, '.eg-sess .eg-btn', 'إنهاء الجلسة'); await clickText(q, '.eg-modal .eg-btn', 'أيوه'); await sleep(1500);
ok('devices: revoke one works', (await q.$$('.eg-sess li')).length === 1);
await p.evaluate(() => window.dispatchEvent(new Event('focus'))); await sleep(1500);
ok('devices: revoked device is logged out with notice', await p.evaluate(() => !sessionStorage.getItem('engezny.auth.v1') && /الجلسة/.test(document.querySelector('.eg-sync')?.textContent || '')));
ok('devices: revoked device keeps its own local guest favorites', await p.evaluate(() => JSON.parse(localStorage.getItem('engezny.favs.v1')).length === 2));
// language persisted in account
await clickText(q, '.eg-tabs button', 'التخصيص'); await sleep(200);
await q.select('#sl', 'en'); await sleep(2500); ok('language: choice saved in account', row().lang === 'en');
ok('language: LTR applied', await q.evaluate(() => document.documentElement.dir === 'ltr'));
await q.screenshot({ path: 'shots/personal-en-1280.png' });
// offline / retry
await fetch('http://localhost:18081/down'); await q.evaluate(() => document.querySelector('.eg-theme') ? document.querySelector('.eg-theme').click() : 0); await sleep(1500);
ok('offline: error banner with retry, nothing lost locally', !!(await q.$('.eg-sync.is-bad')) && await q.evaluate(() => JSON.parse(localStorage.getItem('engezny.cache.v1')).dirty.length > 0));
await q.screenshot({ path: 'shots/offline-1280.png' });
await fetch('http://localhost:18081/up'); await q.click('.eg-sync .eg-link'); await sleep(2500);
ok('offline: retry syncs saved changes', row().theme === 'day' && !(await q.$('.eg-sync.is-bad')));
// password change + logout + login new
await q.evaluate(() => [...document.querySelectorAll('.eg-tabs button')].find((b) => /Security/.test(b.textContent)).click()); await sleep(200);
await type(q, '#po', 'Blue-Falcon-2026'); await type(q, '#pn', 'Red-Panda-2026!'); await type(q, '#pn2', 'Red-Panda-2026!'); await q.click('.eg-set button[type=submit]'); await sleep(2500);
ok('password change ok', !!(await q.$('.eg-ok')));
await clickText(q, 'button', 'Log out'); await sleep(300); await q.evaluate(() => [...document.querySelectorAll('.eg-modal .eg-btn')].find((b) => !b.classList.contains('is-ghost')).click()); await sleep(1000);
ok('logout: token and cache cleared', await q.evaluate(() => !localStorage.getItem('engezny.auth.v1') && !localStorage.getItem('engezny.cache.v1')));
// recovery flow
await q.evaluate(() => [...document.querySelectorAll('.eg-loginbtn')].find((b) => b.offsetParent).click()); await sleep(700); await clickText(q, ".eg-alt .eg-link", "نسيت"); await sleep(500);
q.on('pageerror', e => console.log('PE', e.message)); q.on('console', m => { if (m.type()==='error') console.log('CE', m.text().slice(0,150)); }); await q.evaluate(() => { window.__h=[]; window.addEventListener('hashchange', () => window.__h.push(location.hash)); }); await q.evaluate(() => { window.__c=[]; document.addEventListener('click', e => window.__c.push((e.target.className||e.target.tagName)+'|'+e.defaultPrevented+'|'+(e.target.textContent||'').slice(0,20)), true); }); await clickText(q, '.eg-alt .eg-link', 'نسيت'); await sleep(800); console.log('CL', await q.evaluate(() => JSON.stringify(window.__c) + ' h1=' + document.querySelector('.eg-auth h1')?.textContent + ' alts=' + document.querySelectorAll('.eg-alt').length + ' auth=' + document.querySelectorAll('.eg-auth').length)); console.log('H2', await q.evaluate(() => location.hash + ' ' + JSON.stringify(window.__h) + ' ' + !!document.querySelector('#ac')));
console.log('COV', await q.evaluate(() => { const e=[...document.querySelectorAll('.eg-alt .eg-link')].find(b=>b.textContent.includes('نسيت')); e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); const t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return (t&&(t.className||t.tagName))+' / '+Math.round(r.y)+' vh '+innerHeight; })); await q.screenshot({path:'shots/dbg-rec.png'}); console.log('DBG', await q.evaluate(() => location.hash + ' | ' + [...document.querySelectorAll('.eg-alt .eg-link, .eg-auth h1, .eg-auth h2')].map(e=>e.textContent).join(' / ')));
await type(q, '#au', 'youssef'); await type(q, '#ac', codes[0]); await type(q, '#ap', 'Green-Owl-2026!'); await type(q, '#ap2', 'Green-Owl-2026!'); await q.screenshot({ path: 'shots/recover-1280.png' }); await q.click('button[type=submit]'); await sleep(2500);
ok('recovery: code resets password and returns to login', !!(await q.$('.eg-ok')));
await type(q, '#au', 'youssef'); await type(q, '#ap', 'Green-Owl-2026!'); await q.click('button[type=submit]'); await sleep(2500); ok('recovery: login with new password', !!(await q.$('.eg-acct')));
// 320 layout check
let C = await ctx(320, 700); await closeWel(C.p);
ok('320px: no horizontal overflow (home)', await C.p.evaluate(() => document.documentElement.scrollWidth <= 320));
await menuGo(C.p, 'دخول'); await sleep(300); await C.p.screenshot({ path: 'shots/login-320.png', fullPage: true });
ok('320px: no horizontal overflow (login)', await C.p.evaluate(() => document.documentElement.scrollWidth <= 320));
console.log(`\n${n} e2e checks passed`); await br.close(); srv.close(); process.exit(0);
