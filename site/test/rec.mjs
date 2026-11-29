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

let A = await ctx(1280, 900); const p = A.p; await sleep(800); await closeWel(p);
await p.evaluate(() => { location.hash = '#/auth/login'; }); await sleep(800);
await clickText(p, '.eg-alt .eg-link', 'نسيت'); await sleep(600);
console.log('R1', await p.evaluate(() => location.hash + ' ' + !!document.querySelector('#ac')));
await p.evaluate(() => { location.hash = '#/auth/login'; }); await sleep(600);
const h = await p.evaluateHandle(() => [...document.querySelectorAll('.eg-alt .eg-link')].find(b => b.textContent.includes('نسيت'))); await h.asElement().click(); await sleep(600);
console.log('R2', await p.evaluate(() => location.hash + ' ' + !!document.querySelector('#ac')));
await br.close(); process.exit(0);
