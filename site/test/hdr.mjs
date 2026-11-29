import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); const pre = process.argv[2] || 'before';
for (const W of [320, 360, 375, 390, 414, 430, 480, 600, 768, 900, 1000, 1024, 1100, 1280, 1440]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage();
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('engezny.lang.v1', '"ar"'); } catch (e) {} });
  await p.setViewport({ width: W, height: 700, isMobile: W < 700, deviceScaleFactor: 2 });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1200); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(300);
  for (const sc of [0, 900]) { await p.evaluate(y => scrollTo(0, y), sc); await sleep(500);
    const r = await p.evaluate(() => { const h = document.querySelector('header'); if (!h) return 'noheader'; const out = []; const bb = h.querySelector('.eg-brand'), tt = h.querySelector('.eg-tools'); const bo = bb.scrollWidth > bb.clientWidth + 1; const a = bb.getBoundingClientRect(), t = tt.getBoundingClientRect(); const ov = !(a.right <= t.left || t.right <= a.left); let ts = 0; for (const c of tt.children) { const r = c.getBoundingClientRect(); if (r.left < a.right && r.right > a.left) ts = 1; } const wm = bb.querySelector('.eg-wm').getBoundingClientRect(); const wmOver = wm.right > a.right + 1 || wm.left < a.left - 1; if (bo || ov || ts || wmOver) out.push(['PROBLEM', bo, ov, ts, wmOver]); const walk = (e) => { for (const c of e.children) { const b = c.getBoundingClientRect(); if (b.width && b.height) out.push([c.tagName + '.' + String(c.className).slice(0, 28), Math.round(b.left), Math.round(b.right), Math.round(b.top), Math.round(b.bottom)]); } }; walk(h); const hh = h.getBoundingClientRect(); return { h: [Math.round(hh.left), Math.round(hh.right), Math.round(hh.height)], kids: out }; });
    console.log(W, sc, JSON.stringify(r));
    await p.screenshot({ path: `shots/hdr-${pre}-${W}-${sc}.png` }); }
  await cx.close(); }
await br.close(); process.exit(0);
