import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); const out = {};
for (const [label, w, mobile, cpu] of [['mobile390_cpu4x', 390, true, 4], ['desktop1280', 1280, false, 1]]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
  const c = await p.createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await p.setViewport({ width: w, height: 900, isMobile: mobile, hasTouch: mobile });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1200);
  await p.click('.eg-wel-go').catch(() => {}); await sleep(700);
  await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-pf-gcard .eg-pf-chip')]; for (const i of [0, 1, 2, 3, 4]) b[i].click(); }); await sleep(300);
  const M = () => p.metrics();
  const a = await M(); const t0 = Date.now();
  await p.click('.eg-pf-pop .eg-wel-go'); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); const first = Date.now() - t0;
  await sleep(300);
  // go to foryou page
  const a2 = await M(); const t1 = Date.now();
  await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-pf-home .eg-link')][0]; b && b.click(); });
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); const nav = Date.now() - t1; await sleep(900);
  const b2 = await M();
  const r = { to_foryou_wall_ms: nav, to_foryou_main_thread_ms: Math.round((b2.TaskDuration - a2.TaskDuration) * 1000) - 900 * 0, script_ms: Math.round((b2.ScriptDuration - a2.ScriptDuration) * 1000), layout_ms: Math.round((b2.LayoutDuration - a2.LayoutDuration) * 1000), style_ms: Math.round((b2.RecalcStyleDuration - a2.RecalcStyleDuration) * 1000) };
  r.cards_in_dom = await p.$$eval('.eg-card', e => e.length); r.dom_nodes = await p.evaluate(() => document.getElementsByTagName('*').length);
  r.sections = await p.$$eval('.fy-sec', e => e.length);
  const s1 = await M(); await sleep(3000); const s2 = await M(); r.idle_3s_main_ms = Math.round((s2.TaskDuration - s1.TaskDuration) * 1000);
  const s3 = await M(); for (let i = 0; i < 8; i++) { await p.evaluate(() => window.scrollBy(0, 700)); await sleep(120); } const s4 = await M(); r.scroll_main_ms = Math.round((s4.TaskDuration - s3.TaskDuration) * 1000); r.scroll_style_ms = Math.round((s4.RecalcStyleDuration - s3.RecalcStyleDuration) * 1000);
  const f0 = await M(); await p.evaluate(() => { const b = document.querySelector('.eg-card .eg-fav'); b && b.click(); }); await sleep(400); const f1 = await M(); r.fav_main_ms = Math.round((f1.TaskDuration - f0.TaskDuration) * 1000);
  r.fps_idle = await p.evaluate(() => new Promise(res => { let n = 0; const s = performance.now(); const f = (t) => { n++; if (t - s < 2000) requestAnimationFrame(f); else res(Math.round(n / ((t - s) / 1000))); }; requestAnimationFrame(f); }));
  r.errors = errs.length; if (errs.length) r.err0 = errs[0]; out[label] = r;
  await p.evaluate(() => window.scrollTo(0, 0)); await sleep(300); await p.screenshot({ path: `shots/foryou-${label}.png` }); await cx.close();
}
console.log(JSON.stringify(out, null, 1)); await br.close(); srv.close(); process.exit(0);
