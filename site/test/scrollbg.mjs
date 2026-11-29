import puppeteer from 'puppeteer-core';
const U = process.env.URL || 'http://localhost:18080/'; let srv; if (!process.env.URL) { srv = (await import('./server.mjs')).start(); }
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t));
for (const W of [1280, 390]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const mobile = W < 700;
  await p.evaluateOnNewDocument(() => Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }));
  await p.setViewport({ width: W, height: 900, isMobile: mobile });
  const c = await p.createCDPSession(); if (mobile) await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.goto(U, { waitUntil: 'load' }); if (process.env.NOLOGO) await p.addStyleTag({ content: '.eg-l3{display:none!important}' }); await sleep(2500);
  const r = await p.evaluate(async () => {
    const o = document.querySelector('.eg-orb.o1'); const bg = document.querySelector('.eg-bg'); const s = []; const gaps = []; let last = performance.now(); let busyHits = 0;
    const t0 = performance.now(); let y = 0; const H = document.documentElement.scrollHeight - innerHeight;
    await new Promise(res => { const f = (ts) => { const now = performance.now(); gaps.push(now - last); last = now; y = Math.min(H, y + 28); scrollTo(0, y); if (bg.hasAttribute('data-busy')) busyHits++;
      s.push([Math.round(now - t0), getComputedStyle(o).transform, getComputedStyle(bg).getPropertyValue('--sy')]);
      if (now - t0 < 2400) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    const ts = s.filter((_, i) => i % Math.floor(s.length / 6) === 0).map(x => x[1].slice(0, 60) + ' sy=' + x[2]);
    const distinct = new Set(s.map(x => x[1])).size; const sorted = gaps.slice().sort((a, b) => a - b);
    return { samples: s.length, distinctTransforms: distinct, busyFlagFrames: busyHits, avgFrameMs: +(gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(1), p95: +sorted[Math.floor(sorted.length * .95)].toFixed(1), ts };
  });
  console.log(W, JSON.stringify(r, null, 1)); await cx.close();
}
await br.close(); process.exit(0);
