import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (n, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + n); if (!c) fail++; };
for (const W of [1280, 390]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.evaluateOnNewDocument(() => { try { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); localStorage.setItem('engezny.profsSeen', 'true'); } catch (e) {} });
  await p.setViewport({ width: W, height: 900, isMobile: W < 700 });
  if (W < 700) await (await p.createCDPSession()).send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1500);
  await p.evaluate(() => { document.querySelector('.eg-wel-x')?.click(); [...document.querySelectorAll('.eg-mode button')].find(b => /بحث عادي/.test(b.innerText))?.click(); }); await sleep(500);
  for (const [q, exp] of [['جيمناي', 'Gemini'], ['قيمناي', 'Gemini'], ['كانفا', 'Canva'], ['تشات جي بي تي', 'ChatGPT'], ['فوتوشوب', 'Photoshop'], ['gemni', 'Gemini'], ['فيجما', 'Figma']]) {
    await p.evaluate(() => { const i = document.querySelector('.eg-search input'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, ''); i.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(400);
    const t0 = Date.now(); await p.type('.eg-search input', q, { delay: 0 });
    await p.waitForFunction((e) => [...document.querySelectorAll('.eg-card')].slice(0, 4).some(c => c.innerText.includes(e)), { timeout: 4000 }, exp).catch(() => {});
    const dt = Date.now() - t0; const names = await p.$$eval('.eg-card', e => e.slice(0, 4).map(x => x.innerText.split('\n').filter(l => l.length > 1)[0]));
    ok(`${W} "${q}" -> ${exp} first-4: ${names.join(' | ')} (${dt}ms incl typing)`, names.some(n => n.includes(exp)));
    if (q === 'جيمناي') await p.screenshot({ path: `shots/search-gemini-${W}.png` });
    if (q === 'كانفا' && W === 390) await p.screenshot({ path: `shots/search-canva-${W}.png` });
  }
  ok(W + ' no page errors', errs.length === 0); await cx.close();
}
await br.close(); process.exit(fail ? 1 : 0);
