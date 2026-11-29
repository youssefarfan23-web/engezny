import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let bad = 0, n = 0;
const shotW = new Set([320, 390, 768]);
for (const W of [320, 360, 390, 430, 600, 768, 900, 1000, 1100, 1280]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage();
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('engezny.lang.v1', '"ar"'); } catch (e) {} });
  await p.setViewport({ width: W, height: 700, isMobile: W < 700, deviceScaleFactor: 2 });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1000); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(200);
  for (const cnt of ['7', '99+']) for (const night of [false, true]) {
    const r = await p.evaluate((c, nt) => {
      document.querySelectorAll('.eg-favmini,.eg-favlink').forEach(e => { const b = e.querySelector('b,i,em,span:last-child'); if (b) b.textContent = c; });
      document.querySelector('.eg-app')?.setAttribute('data-theme', nt ? 'night' : 'light');
      const h = document.querySelector('header'); const bb = h.querySelector('.eg-brand'), tt = h.querySelector('.eg-tools');
      const a = bb.getBoundingClientRect(), t = tt.getBoundingClientRect();
      let touch = !(a.right <= t.left || t.right <= a.left);
      const wm = [...bb.querySelectorAll('bdi')].map(x => x.getBoundingClientRect());
      const wmOut = wm.some(r => r.right > a.right + 1 || r.left < a.left - 1);
      const clipped = bb.scrollWidth > bb.clientWidth + 1;
      return { touch, wmOut, clipped, h: Math.round(h.getBoundingClientRect().height), bw: Math.round(a.width) };
    }, cnt, night);
    n++; if (r.touch || r.wmOut || r.clipped) { bad++; console.log('PROBLEM', W, cnt, night, JSON.stringify(r)); }
    if (shotW.has(W) && cnt === '99+' && night) { await sleep(100); await p.screenshot({ path: `shots/hdr-new-${W}-night.png` }); }
    if (shotW.has(W) && cnt === '7' && !night) { await p.screenshot({ path: `shots/hdr-new-${W}-light.png` }); }
  }
  await cx.close(); }
console.log('combos', n, 'problems', bad); await br.close(); process.exit(0);
