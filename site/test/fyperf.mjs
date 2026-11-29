import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); const out = {};
for (const [label, W, mobile, cpu] of [['mobile390_cpu4x', 390, true, 4]]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage();
  await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
  await p.setViewport({ width: W, height: 900, isMobile: mobile, hasTouch: false });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1200);
  await p.click('.eg-wel-go').catch(()=>{}); await sleep(500);
  await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-pf-gcard .eg-pf-chip')]; for (const i of [0,1,2,3,4]) b[i].click(); }); await sleep(200);
  await p.click('.eg-pf-pop .eg-wel-go'); await sleep(700);
  await p.evaluate(() => [...document.querySelectorAll('.eg-pf-home .eg-link')][0].click()); await sleep(900);
  const c = await p.createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  const M = () => p.metrics(); const r = {};
  const a = await M(); const t0 = Date.now();
  await p.evaluate(() => [...document.querySelectorAll('.fy-acts .fv-pill')][0].click());
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); r.enter_edit_ms = Date.now() - t0; await sleep(500);
  r.dom_nodes = await p.evaluate(() => document.getElementsByTagName('*').length);
  r.cards = await p.$$eval('.eg-card', e => e.length);
  // open first section if collapsed
  const hasCard = r.cards > 0;
  let hs = await p.$$('.fy-head-row .fv-handle');
  // section drag via mouse: move handle 0 down past handle 1 (both visible)
  { const z0 = await M(); const A0 = await hs[0].boundingBox(); for (let i = 0; i < 30; i++) await p.mouse.move(A0.x + 5 + i, A0.y + 5); const z1 = await M(); r.baseline_30_moves_main_ms = Math.round((z1.TaskDuration - z0.TaskDuration) * 1000); }
  const s0 = await M(); const t1 = Date.now();
  const A = await hs[0].boundingBox(); const B = await hs[1].boundingBox();
  await p.mouse.move(A.x + A.width/2, A.y + A.height/2); await p.mouse.down();
  for (let i = 1; i <= 30; i++) { await p.mouse.move(A.x + A.width/2, A.y + (B.y - A.y) * i / 30 + 40); }
  await p.mouse.up(); await sleep(500);
  const s1 = await M(); r.sec_script = Math.round((s1.ScriptDuration-s0.ScriptDuration)*1000); r.sec_layout = Math.round((s1.LayoutDuration-s0.LayoutDuration)*1000); r.sec_style = Math.round((s1.RecalcStyleDuration-s0.RecalcStyleDuration)*1000); r.section_drag_wall_ms = Date.now() - t1; r.section_drag_main_ms = Math.round((s1.TaskDuration - s0.TaskDuration) * 1000);
  // tool drag in first section (open it if needed)
  let th = await p.$$('.fy-sec:first-child .fv-card-handle');
  if (!th.length) { await p.evaluate(() => document.querySelector('.fy-sec:first-child .fy-head').click()); await sleep(600); th = await p.$$('.fy-sec:first-child .fv-card-handle'); }
  r.first_section_cards = th.length;
  const q0 = await M(); const t2 = Date.now(); const C = await th[0].boundingBox(); const D = await th[1].boundingBox();
  await p.mouse.move(C.x + C.width/2, C.y + C.height/2); await p.mouse.down();
  for (let i = 1; i <= 30; i++) { await p.mouse.move(C.x + (D.x - C.x) * i / 30, C.y + (D.y - C.y) * i / 30 + 4); }
  await p.mouse.up(); await sleep(500);
  const q1 = await M(); r.tool_drag_wall_ms = Date.now() - t2; r.tool_drag_main_ms = Math.round((q1.TaskDuration - q0.TaskDuration) * 1000);
  out[label] = r; await cx.close();
}
console.log(JSON.stringify(out, null, 1)); await br.close(); process.exit(0);
