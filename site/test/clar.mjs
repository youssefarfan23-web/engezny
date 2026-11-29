import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
await p.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(800);
await p.click('.eg-wel-go').catch(() => {}); await sleep(500);
await p.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find(x => /التصنيفات|تصفح كل/.test(x.innerText)); b && b.click(); }); await sleep(700);
await p.evaluate(() => { const b = [...document.querySelectorAll('.fv-cc')].find(x => /تحسين الجودة/.test(x.innerText)); b.click(); }); await sleep(900);
let n = await p.$$eval('.eg-card', e => e.length); console.log('cards first page', n);
while (await p.$('.fy-more')) { await p.click('.fy-more'); await sleep(300); }
const names = await p.$$eval('.eg-card', e => e.map(x => x.innerText.replace(/\s+/g, ' ').slice(0, 60)));
console.log(names.join('\n')); ok(names.length === 40, 'category shows ' + names.length + ' tools (expected 40)');
const dup = await p.evaluate(() => { const l = [...document.querySelectorAll('.eg-card a[href]')].map(a => a.href); return l.length - new Set(l).size; }); ok(dup === 0, 'no duplicate links (' + dup + ')');
for (const w of ['Real-ESRGAN', 'Remini', 'Artguru', 'Palette']) ok(names.some(x => x.includes(w)), 'has ' + w);
await p.evaluate(() => [...document.querySelectorAll('.eg-card')].find(c => c.innerText.includes('Artguru Image')).scrollIntoView({ block: 'center' })); await p.screenshot({ path: 'shots/clarity-390.png' });
ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no overflow'); ok(errs.length === 0, 'no console errors');
console.log(fail ? 'FAILED ' + fail : 'all passed'); await br.close(); srv.close(); process.exit(0);
