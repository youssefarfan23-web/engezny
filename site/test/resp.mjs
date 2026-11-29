import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
const W = (process.env.WS ? process.env.WS.split(',').map(Number) : [320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920, 2560]); const out = {}; let bad = 0;
for (const night of (process.env.NIGHT ? [true] : [false])) for (const w of W) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.evaluateOnNewDocument((n) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); if (n) localStorage.setItem('engezny.theme.v1', '"night"'); }, night);
  await p.setViewport({ width: w, height: 900, isMobile: w < 800, hasTouch: w < 800 }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(600); await p.click('.eg-wel-go'); await sleep(400);
  await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-pf-gcard .eg-pf-chip')]; b[0].click(); b[3].click(); }); 
  const scan = async (name) => { await sleep(500); const r = await p.evaluate(() => { const iw = document.documentElement.clientWidth; const o = []; for (const e of document.querySelectorAll('body *')) { if (e.closest('.eg-bg,.eg-side ul,.eg-fx,svg,[aria-hidden=true]')) continue; const cs = getComputedStyle(e); if (cs.position === 'fixed' || cs.display === 'none') continue; const r = e.getBoundingClientRect(); if (r.width && (r.right > iw + 1 || r.left < -1)) o.push((e.className || e.tagName).toString().slice(0, 40) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); } return { sw: document.documentElement.scrollWidth, iw, o: o.slice(0, 4) }; }); const key = `${night ? 'N' : 'L'}${w} ${name}`; if (r.sw > r.iw + 1 || r.o.length) { bad++; console.log('BAD', key, JSON.stringify(r)); } };
  await p.click('.eg-pf-pop .eg-wel-go'); await scan('home');
  const nav = async (re) => { if (w < 1024) { await p.click('.eg-menu-btn').catch(() => {}); await sleep(300); } await p.evaluate((s) => { const b = [...document.querySelectorAll('.eg-links button, .eg-mnav button')].find(x => new RegExp(s).test(x.textContent) && x.offsetParent); b && b.click(); }, re); };
  await nav('التصنيفات'); await scan('cats');
  await p.evaluate(() => document.querySelector('.fv-cc')?.click()); await scan('category');
  await p.evaluate(() => document.querySelector('.eg-side-for button')?.click()); await scan('foryou');
  await nav('تخصصي'); await scan('profs-page');
  await nav('المفضلة'); await scan('favs');
  await nav('دخول'); await scan('auth');
  if (errs.length) { bad++; console.log('ERR', night, w, errs[0]); }
  if (w === 390 || w === 1920) { await p.evaluate(() => window.scrollTo(0, 0)); }
  await cx.close();
}
console.log(bad ? 'ISSUES ' + bad : 'no overflow, no console errors in all combos'); await br.close(); srv.close(); process.exit(0);
