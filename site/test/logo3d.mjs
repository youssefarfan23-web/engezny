import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (n, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + n); if (!c) fail++; };
for (const [W, night] of [[1280, false], [390, true], [390, false], [320, false]]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.evaluateOnNewDocument((n) => { try { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); if (n) localStorage.setItem('engezny.theme.v1', '"night"'); } catch (e) {} }, night);
  await p.setViewport({ width: W, height: 900, isMobile: W < 700, deviceScaleFactor: 3 });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1200); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(300);
  const tag = `${W}-${night ? 'night' : 'light'}`;
  const m1 = await p.evaluate(() => { const b = document.querySelector('.eg-brand').getBoundingClientRect(), l = document.querySelector('.eg-l3').getBoundingClientRect(); const t = document.querySelector('.eg-wm').getBoundingClientRect(); return { l: [l.x, l.width, l.height], t: [t.x, t.width], b: [b.x, b.width], tr: getComputedStyle(document.querySelector('.eg-l3-in')).transform }; });
  const clip = await p.evaluate(() => { const r = document.querySelector('.eg-brand').getBoundingClientRect(); return { x: Math.max(0, r.x - 8), y: Math.max(0, r.y - 4), width: Math.min(innerWidth, r.width + 16), height: r.height + 8 }; });
  const tr = new Set(); for (let i = 0; i < 6; i++) { tr.add(await p.evaluate(() => getComputedStyle(document.querySelector('.eg-l3-in')).transform)); if (i < 3) await p.screenshot({ path: `shots/logo3d-${tag}-f${i}.png`, clip }); await sleep(900); }
  ok(tag + ' logo rotates (' + tr.size + ' distinct transforms in 6 samples)', tr.size >= 5);
  ok(tag + ' fixed size ' + m1.l[1] + 'x' + m1.l[2], m1.l[1] >= 30 && m1.l[2] >= 30);
  ok(tag + ' no horizontal overflow', !(await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)));
  ok(tag + ' no errors', errs.length === 0); await cx.close();
}
await br.close(); process.exit(fail ? 1 : 0);
