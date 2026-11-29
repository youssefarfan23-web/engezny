import puppeteer from 'puppeteer-core';
const url = process.argv[2], rates = (process.argv[3] || '1,4,6').split(',').map(Number), label = process.argv[4] || '';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
for (const rate of rates) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const cdp = await p.createCDPSession();
  await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); try { localStorage.removeItem('eg-perf'); } catch {} });
  await p.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate }); await cdp.send('Performance.enable');
  await p.goto(url, { waitUntil: 'load' }); await sleep(1500); await p.evaluate(() => document.querySelector('.eg-wel-x,.eg-wel-go')?.click()); await sleep(1500);
  await p.evaluate(() => { window.__f = 0; const t = () => { window.__f++; requestAnimationFrame(t); }; requestAnimationFrame(t); });
  const m = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
  const res = [];
  for (let i = 0; i < 3; i++) { const a = await m(); const f0 = await p.evaluate(() => window.__f); const t0 = Date.now(); await sleep(6000); const b = await m(); const f1 = await p.evaluate(() => window.__f); const dt = (Date.now() - t0) / 1000;
    res.push({ fps: (f1 - f0) / dt, busy: (b.TaskDuration - a.TaskDuration) / dt, js: (b.ScriptDuration - a.ScriptDuration) / dt, st: (b.RecalcStyleDuration - a.RecalcStyleDuration + b.LayoutDuration - a.LayoutDuration) / dt }); }
  const perf = await p.evaluate(() => document.documentElement.dataset.perf || '-');
  console.log(`${label} cpu x${rate}: windows(fps/main-thread busy%) ` + res.map(r => `${r.fps.toFixed(0)}/${(r.busy * 100).toFixed(0)}%(js ${(r.js*100).toFixed(0)} style+layout ${(r.st*100).toFixed(0)})`).join('  ') + ` | tier=${perf}`);
  await cx.close();
}
await br.close(); process.exit(0);
