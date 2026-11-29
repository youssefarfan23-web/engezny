import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); const out = {};
for (const [label, w, h, mobile, cpu] of [['mobile 390 (CPU 4x slower)', 390, 800, true, 4], ['desktop 1280', 1280, 800, false, 1]]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
  const c = await p.createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await p.setViewport({ width: w, height: h, isMobile: mobile, hasTouch: mobile });
  const t0 = Date.now(); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1200);
  const load = Date.now() - t0;
  await p.click('.eg-wel-go').catch(() => {}); await sleep(600); const skip = await p.$('.eg-pf-pop .eg-link'); if (skip) { await skip.click(); await sleep(500); }
  const r = { load_ms: load };
  const M = async () => (await p.metrics()); const task = async (fn) => { const a = await M(); const t = Date.now(); await fn(); const b = await M(); return { wall_ms: Date.now() - t, main_thread_ms: Math.round((b.TaskDuration - a.TaskDuration) * 1000), script_ms: Math.round((b.ScriptDuration - a.ScriptDuration) * 1000), layout_ms: Math.round((b.LayoutDuration - a.LayoutDuration) * 1000), style_ms: Math.round((b.RecalcStyleDuration - a.RecalcStyleDuration) * 1000) }; };
  r.idle_3s = await task(() => sleep(3000));
  r.dom_nodes_home = await p.evaluate(() => document.getElementsByTagName('*').length);
  // FPS during idle for 2s
  r.fps_idle = await p.evaluate(() => new Promise(res => { let n = 0; const s = performance.now(); const f = (t) => { n++; if (t - s < 2000) requestAnimationFrame(f); else res(Math.round(n / ((t - s) / 1000))); }; requestAnimationFrame(f); }));
  // search typing
  await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-seg.eg-mode button')][0]; b && b.click(); }); await sleep(400);
  r.type_search = await task(async () => { await p.type('.eg-search input', 'logo maker', { delay: 40 }); await sleep(500); });
  await p.evaluate(() => { const i = document.querySelector('.eg-search input'); i.select(); }); await p.keyboard.press('Backspace'); await sleep(300);
  const nav = async (re) => { await p.evaluate((s) => { const b = [...document.querySelectorAll('.eg-links button, .eg-mnav button')].find(x => new RegExp(s).test(x.textContent) && x.offsetParent); b && b.click(); }, re); };
  if (mobile) { await p.click('.eg-menu-btn'); await sleep(300); }
  r.nav_to_categories = await task(async () => { await nav('التصنيفات'); await sleep(900); });
  r.dom_nodes_cats = await p.evaluate(() => document.getElementsByTagName('*').length);
  r.nav_to_ai_category = await task(async () => { await p.evaluate(() => document.querySelector('.fv-cc').click()); await sleep(900); });
  r.cards_in_dom = await p.$$eval('.eg-card', e => e.length); r.dom_nodes_cat = await p.evaluate(() => document.getElementsByTagName('*').length);
  r.fav_toggle = await task(async () => { await p.evaluate(() => { const b = document.querySelector('.eg-card .eg-fav, .eg-card button[aria-pressed]'); b && b.click(); }); await sleep(400); });
  r.scroll_category = await task(async () => { for (let i = 0; i < 8; i++) { await p.evaluate(() => window.scrollBy(0, 600)); await sleep(120); } });
  r.errors = errs.length; out[label] = r; await cx.close();
}
console.log(JSON.stringify(out, null, 1)); await br.close(); srv.close(); process.exit(0);
