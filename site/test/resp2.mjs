const setQ = (p, v) => p.evaluate((v) => { const i = document.querySelector('.x-courses input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); }, v);
import puppeteer from 'puppeteer-core'; import fs from 'fs'; import { start } from './server.mjs';
const seed = JSON.parse(fs.readFileSync('src/ext-seed.json', 'utf8')); const paths = JSON.parse(JSON.stringify(seed.paths));
const g = paths[0].learn[0]; // photoshop group: set views on 2 lists
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok - ' : 'FAIL - ') + m); if (!c) fail++; };
const SIZES = [[320,640],[360,740],[412,915],[600,900],[768,1024],[1024,768],[1440,900],[640,360],[360,640]];
const AUDIT = () => { const vw = innerWidth; const bad = []; const inSwipe = (el) => (el.closest('.x-tl .eg-grid') && vw < 900) || (el.closest('.x-chips') && vw <= 640);
 document.querySelectorAll('.eg-page *').forEach((el) => { if (inSwipe(el)) return; const r = el.getBoundingClientRect(); if (!r.width || !r.height) return; const cs = getComputedStyle(el); if (cs.position === 'fixed' || cs.visibility === 'hidden' || cs.display === 'none') return;
  if (r.left < -1 || r.right > vw + 1) bad.push('OUT ' + el.tagName + '.' + String(el.className).slice(0, 40) + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
  if (el.scrollWidth > el.clientWidth + 2 && !['scroll', 'auto'].includes(cs.overflowX) && el.clientWidth > 0 && cs.display !== 'inline' && cs.overflowX !== 'visible') bad.push('CLIP ' + el.tagName + '.' + String(el.className).slice(0, 40)); });
 if (document.documentElement.scrollWidth > vw + 1) bad.push('PAGE-SCROLL ' + document.documentElement.scrollWidth);
 return [...new Set(bad)].slice(0, 8); };
const PAGES = ['#/learn', '#/learn/video', '#/learn/uiux', '#/learn/arabic-type'];
for (const lang of [process.env.L]) for (const dark of [process.env.D === '1']) for (const [vw, vh] of SIZES) {
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
 await p.setRequestInterception(true);
 p.on('request', r => { const u = r.url(); if (u.includes('workers.dev/api/public')) r.respond({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true, v: 1, tools: [], cats: [], profs: [], content: { paths } }) }); else if (u.includes('workers.dev') || u.includes('script.google')) r.abort(); else r.continue(); });
 await p.evaluateOnNewDocument((d, l) => { Object.defineProperty(navigator, 'languages', { get: () => [l] }); Object.defineProperty(navigator, 'language', { get: () => l }); try { localStorage.setItem('eg-theme', d ? 'dark' : 'light'); } catch {} }, dark, lang);
 await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }]);
 await p.setViewport({ width: vw, height: vh, deviceScaleFactor: 1, isMobile: vw < 800, hasTouch: vw < 800 });
 const res = [];
 for (const h of PAGES) { await p.goto('http://localhost:18080/' + h, { waitUntil: 'load' }); await sleep(1300); await p.click('.eg-wel-go').catch(() => {}); await sleep(150); res.push(h + ': ' + JSON.stringify(await p.evaluate(AUDIT))); }
 await p.evaluate(() => { location.hash = '#/learn'; }); await sleep(600);
 // course detail via first card, plus one with software
 await p.goto('http://localhost:18080/#/learn', { waitUntil: 'load' }); await sleep(1300); await p.click('.eg-wel-go').catch(() => {}); await setQ(p, 'copilot'); await sleep(300); await p.evaluate(() => document.querySelector('.x-ccard button').click()); await sleep(600); res.push('course-sw: ' + JSON.stringify(await p.evaluate(AUDIT)));
 if (process.env.SHOT && (vw === 320 || vw === 768 || (vw === 640 && vh === 360))) await p.screenshot({ path: `shots/r-${lang}-${dark ? 'n' : 'd'}-${vw}x${vh}.png` });
 const bad = res.filter(x => !x.endsWith('[]')); console.log((bad.length ? 'FAIL ' : 'ok   ') + lang + (dark ? ' night ' : ' day   ') + vw + 'x' + vh + (bad.length ? '\n   ' + bad.join('\n   ') : '')); if (bad.length) fail++;
 await cx.close(); }
srv.close?.(); await br.close(); console.log(fail ? 'ISSUES ' + fail : 'ALL OK'); process.exit(0);