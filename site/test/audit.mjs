import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); const out = [];
const W = +process.env.W; const night = !!process.env.NIGHT; const mobile = W < 700; const cpu = mobile ? 4 : 1;
const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = [];
p.on('pageerror', e => errs.push(e.message));
await p.evaluateOnNewDocument((n) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); if (n) localStorage.setItem('engezny.theme.v1', '"night"'); window.__lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach(e => window.__lt.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); } catch {} }, night);
await p.setViewport({ width: W, height: 900, isMobile: mobile, hasTouch: false });
await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1200);
const c = await p.createCDPSession();
const M = () => p.metrics();
const meas = async (name, act, wait = 700) => { await p.evaluate(() => { window.__lt = []; }); const a = await M(); const t = Date.now(); await act(); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); const lat = Date.now() - t; await sleep(wait); const b = await M(); const lt = await p.evaluate(() => window.__lt); out.push({ name, latency_ms: lat, main_ms: Math.round((b.TaskDuration - a.TaskDuration) * 1000) - wait * 0, maxLong: Math.max(0, ...lt), dom: await p.evaluate(() => document.getElementsByTagName('*').length) }); };
const scroll = async (name) => { await p.evaluate(() => { window.__lt = []; }); const a = await M(); const t = Date.now(); for (let i = 0; i < 10; i++) { await p.evaluate(() => window.scrollBy(0, 600)); await sleep(60); } const b = await M(); const lt = await p.evaluate(() => window.__lt); out.push({ name: name + ' scroll x10', wall_ms: Date.now() - t, main_ms: Math.round((b.TaskDuration - a.TaskDuration) * 1000), maxLong: Math.max(0, ...lt) }); await p.evaluate(() => window.scrollTo(0, 0)); await sleep(200); };
const click = (sel, re) => p.evaluate((s, r) => { const l = [...document.querySelectorAll(s)].filter(b => b.offsetParent && (!r || new RegExp(r).test(b.textContent))); l[0] && l[0].click(); }, sel, re);
await p.click('.eg-wel-go').catch(() => {}); await sleep(500);
await c.send('Emulation.setCPUThrottlingRate', { rate: cpu });
await meas('home idle 3s', async () => { await sleep(3000); }, 0);
await scroll('home');
const nav = async (re, name) => { await meas('open ' + name, async () => { if (mobile) { await click('.eg-menu-btn'); await sleep(300); await click('.eg-mnav button, .eg-mnav a', re); } else await click('.eg-links button', re); }, 900); await scroll(name); };
if (mobile) { await meas('open menu', () => click('.eg-menu-btn')); await meas('close menu', () => click('.eg-menu-btn')); }
await meas('toggle theme', () => click('.eg-theme'), 900); await meas('toggle theme back', () => click('.eg-theme'), 900);
await meas('open language menu', () => click('.eg-lang select, .eg-lang'), 400);
const s0 = await p.$('input[type=search]'); if (s0) { await meas('search type 14 chars (home)', async () => { await s0.click(); await p.keyboard.type('logo design ai', { delay: 15 }); }, 900); await scroll('search results'); await p.evaluate(() => { const i = document.querySelector('input[type=search]'); i.value=''; }); } else out.push({ name: 'NO SEARCH INPUT' });
await nav('التصنيفات', 'categories'); await nav('المفضلة', 'favorites');
await nav('التصنيفات', 'categories2'); await meas('open category', async () => { await click('.fv-cats-page a, .fv-cats-page .fv-cat, .fv-cats-page li button'); }, 900); await scroll('category');
await nav('الرئيسية', 'home');
const s = await p.$('.eg-search input'); if (s) { await meas('search type 12 chars', async () => { await s.click(); await p.keyboard.type('logo design ai', { delay: 15 }); }, 900); await scroll('search results'); }
console.log(JSON.stringify({ W, night, errors: errs.length, rows: out })); await br.close(); process.exit(0);
