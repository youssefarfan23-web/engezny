import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t));
const p = await br.newPage(); await p.setViewport({ width: 390, height: 800, isMobile: true, deviceScaleFactor: 2 });
await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1200); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(300);
const C = 2 * Math.PI * 24; let worst = 0, n = 0;
const read = () => p.evaluate((C) => { const f = document.querySelector('.eg-ring-fg'); const off = parseFloat(f.style.strokeDashoffset); const max = document.documentElement.scrollHeight - innerHeight; return { shown: 1 - off / C, real: scrollY / max, y: scrollY, max }; }, C);
const pts = []; for (let i = 0; i <= 20; i++) pts.push(i / 20); const seq = [...pts, ...pts.slice().reverse()];
for (const f of seq) { const max = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight); await p.evaluate((y) => scrollTo(0, y), f * max); await sleep(60); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); const r = await read(); const d = Math.abs(r.shown - r.real); worst = Math.max(worst, d); n++; if (d > 0.01) console.log('MISMATCH', f, r); }
console.log('checked', n, 'positions up and down, worst ring-vs-scroll error', worst.toFixed(4), 'page height', await p.evaluate(() => document.documentElement.scrollHeight));
// frame proof: 25/50/75/100%
const shots = []; for (const f of [0.25, 0.5, 0.75, 1]) { const max = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight); await p.evaluate((y) => scrollTo(0, y), f * max); await sleep(500); const b = await p.$('.eg-totop'); const bb = await b.boundingBox(); const fn = `shots/ring-${f * 100}.png`; await p.screenshot({ path: fn, clip: { x: bb.x - 8, y: bb.y - 8, width: bb.width + 16, height: bb.height + 16 } }); shots.push(fn); }
console.log(shots.join(' ')); await br.close(); process.exit(0);
