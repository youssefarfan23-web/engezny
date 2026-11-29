import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (n, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + n); if (!c) fail++; };
const p = await br.newPage(); await p.evaluateOnNewDocument(() => { try { localStorage.setItem('engezny.lang.v1', '"ar"'); } catch (e) {} });
await p.setViewport({ width: 390, height: 800, isMobile: true, deviceScaleFactor: 2 });
await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1200); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(300); await p.evaluate(() => document.querySelector('.eg-pf-pop')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))); await sleep(400);
await p.evaluate(() => { [...document.querySelectorAll('.eg-mode button')].find(b => /بحث عادي/.test(b.innerText))?.click(); }); await sleep(500);
const body = await p.evaluate(() => document.body.innerText); ok('total count shows 407', /407/.test(body));
for (const [q, exp] of [['حرف', 'Harf'], ['psdland', 'PSDland'], ['alfont', 'Alfont']]) {
  await p.evaluate(() => { const i = document.querySelector('.eg-search input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ''); i.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(300); await p.type('.eg-search input', q); await sleep(800);
  const t = await p.evaluate(() => [...document.querySelectorAll('.eg-card')].map(c => c.innerText.replace(/\s+/g, ' ').slice(0, 60)).slice(0, 5));
  ok('search "' + q + '" -> ' + t.slice(0, 3).join(' | '), t.some(x => x.includes(exp)));
  if (q === 'arabic fonts') await p.screenshot({ path: 'shots/arabic-fonts-search.png' });
}
await br.close(); process.exit(fail ? 1 : 0);
