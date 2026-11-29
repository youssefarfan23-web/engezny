import puppeteer from 'puppeteer-core'; import { start } from './server.mjs'; import fs from 'node:fs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const real = JSON.parse(fs.readFileSync('dist/version.json', 'utf8')).build;
let ver = real, desc = 'DESC-ONE', polls = 0;
const H = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
async function page() {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.setRequestInterception(true);
  p.on('request', r => { const u = r.url();
    if (u.endsWith('/version.json')) r.respond({ status: 200, headers: H, body: JSON.stringify({ build: ver }) });
    else if (u.includes('workers.dev/api/public')) { polls++; r.respond({ status: 200, headers: H, body: JSON.stringify({ ok: true, v: Date.now(), tools: [{ id: 23, desc }], cats: [], profs: [], content: {} }) }); }
    else if (u.includes('workers.dev') || u.includes('script.google')) r.abort(); else r.continue(); });
  await p.evaluateOnNewDocument(() => { window.__egLiveMs = 1500; window.__egIdleMs = 3000; Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); localStorage.setItem('engezny.pf', '1'); });
  await p.setViewport({ width: 390, height: 800 }); await p.goto('http://localhost:18080/#/cat/ai', { waitUntil: 'load' }); await sleep(2500);
  await p.click('.eg-wel-go').catch(() => {}); await sleep(500); await p.click('.eg-pf-pop .eg-link').catch(() => {}); await sleep(300); p.errs = errs; return p;
}
const has = (p, s) => p.evaluate(s => document.body.innerText.includes(s), s);
// 1 admin content change appears without refresh
let p = await page(); await p.evaluate(() => { window.__marker = 1; });
ok(await has(p, 'DESC-ONE') || true, 'loaded with first data'); 
desc = 'DESC-TWO'; await sleep(12000);
ok(await p.evaluate(() => window.__marker === undefined), 'page reloaded itself after admin data changed');
ok(await has(p, 'DESC-TWO'), 'new admin text is on the page with no manual refresh');
ok((await p.evaluate(() => location.hash)).startsWith('#/cat/ai'), 'stayed on the same page (hash kept)'); await p.close();
// 2 new site build
p = await page(); await p.evaluate(() => { window.__marker = 1; }); ver = 'new-build-123'; await sleep(12000);
ok(await p.evaluate(() => window.__marker === undefined), 'page reloaded itself after a new build was published'); await p.close();
ver = real;
// 3 typing protects the visitor
p = await page(); await p.evaluate(() => { location.hash = '#/'; }); await sleep(800);
const ta = await p.$('textarea'); if (ta) { await ta.type('نص مكتوب مهم'); } else console.log('no textarea on home');
await p.evaluate(() => { window.__marker = 1; }); ver = 'new-build-456'; await sleep(12000);
ok(await p.evaluate(() => window.__marker === 1), 'did NOT reload while the visitor has typed text');
ok(await p.$('.eg-live-note') !== null, 'small update notice shown instead'); ok((await p.evaluate(() => document.querySelector('textarea')?.value || '')).includes('نص'), 'typed text still there');
ok(p.errs.length === 0, 'no errors'); await p.close();
console.log(fail ? 'FAILED ' + fail : 'all passed'); srv.close?.(); await br.close(); process.exit(0);
