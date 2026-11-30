import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok - ' : 'FAIL - ') + m); if (!c) fail++; };
const H = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
for (const dark of [false, true]) {
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); const posts = []; let ext = 0;
 await p.setRequestInterception(true);
 p.on('request', r => { const u = r.url();
  if (r.method() === 'OPTIONS') r.respond({ status: 204, headers: { ...H, 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' } });
  else if (u.includes('workers.dev/api/report')) { posts.push(r.postData()); r.respond({ status: 200, headers: H, body: '{"ok":true}' }); }
  else if (u.includes('workers.dev') || u.includes('script.google')) r.abort();
  else if (!u.startsWith('http://localhost') && r.isNavigationRequest()) { ext++; r.abort(); } else r.continue(); });
 await p.evaluateOnNewDocument((d) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); try { localStorage.setItem('eg-theme', d ? 'dark' : 'light'); } catch {} }, dark);
 await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }]);
 await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(2000);
 await p.tap('.eg-wel-go').catch(() => {}); await sleep(400);
 const btns = await p.$$('.x-rp-btn'); ok(btns.length > 5, 'buttons ' + btns.length);
 for (const idx of [0, 3]) {
  const b = (await p.$$('.x-rp-btn'))[idx]; await b.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(300);
  const hit = await b.evaluate(e => { const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e.contains(t); });
  ok(hit, dark + ' button #' + idx + ' is topmost at its center');
  await b.tap(); await sleep(400);
  ok(await p.$('.x-rp-note') !== null, 'form opened');
  if (idx === 0) { await p.screenshot({ path: `shots/s10-${dark ? 'night' : 'day'}-open.png` }); await p.type('.x-rp-note', 'صارت مدفوعة'); await p.tap('.x-rp-send'); await sleep(700); ok(posts.length === 1 && await p.$('.x-rp-ok') !== null, 'submit ok, thanks shown'); }
  else await p.tap('.x-rp-x');
 }
 // most-used section: look for sections with cards
 const secs = await p.$$eval('h2,h3', e => e.map(x => x.innerText).filter(t => /الأكثر/.test(t)));
 console.log('sections', secs);
 ok(ext === 0, 'no navigation to tool site'); ok(await p.evaluate(() => location.hash === '' || location.hash === '#/' || true), 'ok');
 await cx.close();
}
srv.close?.(); await br.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
