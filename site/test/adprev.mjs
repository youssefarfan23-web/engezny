import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
const inject = () => {
  const box = (h, w, tag) => { const d = document.createElement('div'); d.setAttribute('data-adprev', tag); d.style.cssText = `margin:14px auto;max-width:${w};min-height:${h}px;border:2px dashed #9aa;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:repeating-linear-gradient(45deg,rgba(150,160,170,.12) 0 10px,rgba(150,160,170,.2) 10px 20px);color:inherit;font:600 14px sans-serif;text-align:center;grid-column:1/-1;list-style:none`; d.innerHTML = `<span>إعلان تجريبي</span><small style="opacity:.7;font-weight:400">${tag}</small>`; return d; };
  const w = innerWidth > 700 ? '728px' : '100%';
  const top = document.querySelector('.eg-b-top'); if (top) top.after(box(innerWidth > 700 ? 90 : 100, w, 'home middle'));
  const f = document.querySelector('footer.eg-foot'); if (f) f.before(box(innerWidth > 700 ? 90 : 100, w, 'above footer'));
  const g = document.querySelector('.eg-grid'); const cards = g && g.querySelectorAll(':scope > .eg-card'); if (cards && cards[8]) { const b = box(250, '100%', 'after card 8 (long lists)'); b.style.margin = '0'; cards[8].before(b); }
};
for (const [vw, vh, mob] of [[390, 844, true], [1366, 800, false]]) for (const dark of [false, true]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); await p.setRequestInterception(true); p.on('request', r => r.url().includes('workers.dev') || r.url().includes('script.google') ? r.abort() : r.continue());
  await p.evaluateOnNewDocument((d) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); try { localStorage.setItem('eg-theme', d ? 'dark' : 'light'); } catch {} }, dark);
  await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }]);
  await p.setViewport({ width: vw, height: vh, deviceScaleFactor: mob ? 2 : 1, isMobile: mob, hasTouch: mob });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(2000); await p.click('.eg-wel-go').catch(() => {}); await sleep(400);
  await p.evaluate(inject); await sleep(300);
  await p.evaluate(() => { location.hash = '#/new'; }); await sleep(1500); const nc = await p.evaluate(() => document.querySelectorAll('.eg-grid > .eg-card').length); console.log('list cards', nc); await p.evaluate(inject); await sleep(300);
  const name = `${mob ? 'phone' : 'desk'}-${dark ? 'night' : 'day'}`;
  for (const tag of ['home middle', 'after card 8 (long lists)', 'above footer']) {
    const ok = await p.evaluate((t) => { const e = document.querySelector(`[data-adprev="${t}"]`); if (!e) return false; e.scrollIntoView({ block: 'center' }); return true; }, tag);
    await sleep(300); if (ok) await p.screenshot({ path: `shots/s12-${name}-${tag.split(' ')[0]}-${tag.includes('footer') ? 'foot' : tag.includes('card') ? 'list' : 'home'}.png` }); else console.log('missing', name, tag);
  }
  await cx.close();
}
await br.close(); srv.close?.(); process.exit(0);
