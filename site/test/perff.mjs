import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const s = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sl = (t) => new Promise(r => setTimeout(r, t));
const cx = await br.createBrowserContext(); const p = await cx.newPage(); const cdp = await p.createCDPSession();
await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }); Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 }); });
await p.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 12 });
await p.goto('http://localhost:18080/', { waitUntil: 'load' });
for (let i = 0; i < 8; i++) { await sl(3000); console.log(`t=${(i + 1) * 3}s`, await p.evaluate(() => document.documentElement.dataset.perf + ' / ' + document.documentElement.dataset.perfWhy)); }
await p.evaluate(() => document.querySelector('.eg-wel-x,.eg-wel-go')?.click()); await sl(800); await p.screenshot({ path: 'shots/perf-reduced-390.png' });
await br.close(); s.close(); process.exit(0);
