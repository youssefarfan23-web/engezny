import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); const out = {};
for (const [label, W, mobile, cpu] of [['mobile390_cpu4x', 390, true, 4]]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage();
  await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); window.__lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach(e => window.__lt.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); } catch {} });
  await p.setViewport({ width: W, height: 900, isMobile: mobile, hasTouch: false });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1200);
  await p.click('.eg-wel-go').catch(()=>{}); await sleep(500);
  await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-pf-gcard .eg-pf-chip')]; for (const i of [0,1,2,3,4]) b[i].click(); }); await sleep(200);
  await p.click('.eg-pf-pop .eg-wel-go'); await sleep(700);
  await p.evaluate(() => [...document.querySelectorAll('.eg-pf-home .eg-link')][0].click()); await sleep(1000);
  const c = await p.createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  const r = {}; const i0 = await p.metrics(); await sleep(3000); const i1 = await p.metrics(); r.idle_3s_main_ms = Math.round((i1.TaskDuration - i0.TaskDuration) * 1000); if (process.env.NOBG) await p.addStyleTag({ content: '.eg-bg, .eg-bg *, .eg-fx, canvas { animation: none !important; display: none !important }' }); await p.evaluate(() => { window.__lt = []; });
  const M = () => p.metrics(); const a = await M(); const t0 = Date.now();
  await p.evaluate(() => { window.__t0 = performance.now(); [...document.querySelectorAll('.fy-acts .eg-link')][0].click(); });
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); r.first_paint_after_click_ms = Date.now() - t0;
  let n = 0, last = -1; for (let i = 0; i < 60; i++) { await sleep(200); n = await p.$$eval('.eg-card', e => e.length); if (n === last && i > 3) break; last = n; }
  const b = await M(); r.total_main_ms = Math.round((b.TaskDuration - a.TaskDuration) * 1000); r.cards = n; r.dom = await p.evaluate(() => document.getElementsByTagName('*').length);
  r.longtasks = await p.evaluate(() => window.__lt); r.max_longtask = Math.max(0, ...r.longtasks);
  // collapse all
  const a2 = await M(); await p.evaluate(() => [...document.querySelectorAll('.fy-acts .eg-link')][0].click()); await sleep(1500); const b2 = await M(); r.collapse_main_ms = Math.round((b2.TaskDuration - a2.TaskDuration) * 1000);
  out[label] = r; await p.screenshot({ path: `shots/fyexp-${label}.png` }); await cx.close();
}
console.log(JSON.stringify(out)); await br.close(); process.exit(0);
