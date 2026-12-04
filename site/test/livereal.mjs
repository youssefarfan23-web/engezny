import puppeteer from 'puppeteer-core'; import { execSync } from 'node:child_process'; import fs from 'node:fs';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
const p = await (await br.createBrowserContext()).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.evaluateOnNewDocument(() => { window.__egLiveMs = 5000; window.__egIdleMs = 3000; Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); try { localStorage.setItem('engezny.pf', '1'); localStorage.setItem('eg-theme', 'dark'); } catch {} });
await p.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true });
await p.goto('https://engezny.pages.dev/#/learn', { waitUntil: 'load' }); await sleep(4000);
await p.evaluate(() => document.querySelectorAll('[class*=wel]').forEach(e => e.remove()));
await p.evaluate(() => { const i = document.querySelector('.x-courses input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'blender'); i.dispatchEvent(new Event('input', { bubbles: true })); [...document.querySelectorAll('.x-courses .x-chip')].find(c => /English|إنجليزي|English/.test(c.textContent))?.click(); });
await sleep(500);
const snap = () => p.evaluate(async () => ({ m: window.__marker, v: document.querySelector('.x-courses input')?.value, y: Math.round(scrollY), n: document.querySelector('.x-cn')?.textContent, on: [...document.querySelectorAll('.x-courses .x-chip.is-on')].map(e => e.textContent).join('|'), ver: (await (await fetch('/version.json', { cache: 'no-store' })).json()).build }));
await p.evaluate(() => { document.querySelector('.x-courses').scrollIntoView(); window.scrollBy(0, 220); window.__marker = 1; }); await sleep(800);
await p.evaluate(() => document.activeElement && document.activeElement.blur());
const b = await snap(); console.log('BEFORE', JSON.stringify(b)); await p.screenshot({ path: 'shots/lr-before.png' });
fs.writeFileSync('/tmp/lr-ready', '1');
// wait for deploy signal (new version) up to 100s
let a; for (let i = 0; i < 45; i++) { await sleep(2500); try { a = await snap(); } catch { continue; } if (a.m === undefined) break; }
await sleep(20000); a = await snap(); console.log('AFTER', JSON.stringify(a)); await p.screenshot({ path: 'shots/lr-after.png' });
console.log('reloaded:', a.m === undefined, 'newbuild:', a.ver !== b.ver, 'text kept:', a.v === b.v, 'filters kept:', a.on === b.on, 'count kept:', a.n === b.n, 'scroll kept:', Math.abs(a.y - b.y) < 60, 'errs', errs.length);
await br.close(); process.exit(0);
