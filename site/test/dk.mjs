import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
let fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; }; const sleep = (t) => new Promise(r => setTimeout(r, t));
const type = async (p, sel, v) => { await p.$eval(sel, (e) => { e.scrollIntoView({ block: 'center' }); e.focus(); e.select(); }); await p.keyboard.press('Backspace'); await p.type(sel, v); };
const mk = async () => { const cx = await br.createBrowserContext(); const p = await cx.newPage(); await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); }); await p.setViewport({ width: 1280, height: 900 }); await p.goto('http://localhost:18080/', { waitUntil: 'networkidle0' }); await sleep(800); await p.click('.eg-wel-go'); await sleep(600); return p; };
for (const w of [390, 1280]) {
const mk2 = async () => { const cx = await br.createBrowserContext(); const p = await cx.newPage(); await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); localStorage.setItem('engezny.theme.v1', '"night"'); }); await p.setViewport({ width: w, height: 900, isMobile: w < 500 }); await p.goto('http://localhost:18080/', { waitUntil: 'networkidle0' }); await sleep(800); await p.click('.eg-wel-go'); await sleep(600); return p; };
const A = await mk2(); const errs = []; A.on('pageerror', e => errs.push(e.message));
await A.evaluate(() => { document.querySelector('.eg-wel-x')?.click(); document.querySelectorAll('.eg-pf-ghead').forEach(h => h.getAttribute('aria-expanded') !== 'true' && h.click()); const b = [...document.querySelectorAll('.eg-pf-chip')]; if (b[0]) { b[0].click(); b[1] && b[1].click(); } }); await sleep(300);
if (await A.$('.eg-pf-pop .eg-wel-go')) { await A.click('.eg-pf-pop .eg-wel-go'); await sleep(800); }
await A.evaluate(() => { document.querySelector('.eg-wel-x')?.click(); document.querySelector('.eg-pf-pop .eg-link')?.click(); }); await sleep(400); if (!(await A.evaluate(() => [...document.querySelectorAll('.eg-loginbtn')].some((b) => b.offsetParent)))) { await A.evaluate(() => document.querySelector('.eg-menu-btn')?.click()); await sleep(500); }
await A.evaluate(() => { const b = [...document.querySelectorAll('.eg-banner button, .eg-banner a, .eg-link')].find(x => x.offsetParent && /سجّل حساب|إنشاء حساب/.test(x.textContent)); b && b.click(); }); await sleep(500);
await A.evaluate(() => { const x = [...document.querySelectorAll('.eg-alt .eg-link')].find(x => /إنشاء حساب/.test(x.textContent)); x && x.click(); }); await sleep(400);
await type(A, '#au', 'Dk' + w); await sleep(900); await type(A, '#ap', 'Blue-Falcon-2026'); await type(A, '#ap2', 'Blue-Falcon-2026'); await A.screenshot({ path: `shots/dk-signup-${w}.png` }); await A.click('button[type=submit]');
await A.waitForSelector('.eg-codes', { timeout: 20000 }); await A.screenshot({ path: `shots/dk-codes-${w}.png` }); await A.click('.eg-modal .eg-check input'); await A.click('.eg-modal .eg-btn:not(.is-ghost)'); await sleep(1500);
await A.evaluate(() => { const b = document.querySelector('.eg-acct') || [...document.querySelectorAll('button')].find(x => x.getAttribute('aria-current') !== null && false); b && b.click(); }); await sleep(800);
await A.screenshot({ path: `shots/dk-settings-${w}.png` });
const tabs = await A.$$('[role=tab]'); for (let i = 1; i < tabs.length; i++) { await tabs[i].click(); await sleep(500); await A.screenshot({ path: `shots/dk-settings-tab${i}-${w}.png` }); }
await A.evaluate(() => { const b = [...document.querySelectorAll('.eg-links button')].find(x => /التصنيفات/.test(x.textContent)); b && b.click(); }); await sleep(800); await A.screenshot({ path: `shots/dk-cats-${w}.png` });
await A.evaluate(() => { const l = [...document.querySelectorAll('.fv-cats-page a, .fv-cats-page button.fv-cat, .fv-cats-page li button')]; const x = l[l.length - 1]; x && x.click(); }); await sleep(900); await A.screenshot({ path: `shots/dk-newcat-${w}.png` });
console.log(w, 'tabs', tabs.length, 'errors', errs.length, errs[0] || '');
}
await br.close(); srv.close && srv.close(); process.exit(0);
