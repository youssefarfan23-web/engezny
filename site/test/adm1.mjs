import puppeteer from 'puppeteer-core'; import http from 'http'; import fs from 'fs';
const srv = http.createServer((q, r) => { const f = '/downloads/engezny-admin/' + (q.url.startsWith('/catalog') ? 'catalog.json' : q.url.startsWith('/search') ? 'search.js' : q.url.startsWith('/favicon') ? 'favicon.svg' : 'index.html'); r.writeHead(200, { 'Content-Type': f.endsWith('json') ? 'application/json' : f.endsWith('js') ? 'text/javascript' : f.endsWith('svg') ? 'image/svg+xml' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(8123);
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const dash = { ok: true, counts: { tools_added: 4, tools_edited: 2, tools_hidden: 1, cats_added: 1, profs_added: 0, content_keys: 3 }, stats: [{ day: '2026-11-26', hits: 12 }, { day: '2026-11-25', hits: 7 }], stats_since: '2026-11-25', last: [{ ts: Date.now(), action: 'edit', target: 'tools:5', detail: '' }], denied_7d: 0, health: { api: true, d1: true, d1ms: 3, accounts: { ok: true, ms: 900 }, ai: true } };
for (const [W, dark] of [[320], [390], [820], [1280]]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: W, height: 900, isMobile: W < 700 });
  await p.setRequestInterception(true);
  p.on('request', (r) => { const u = r.url(); if (u.includes('engezny-api')) { const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }; if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: h }); const body = u.includes('/dashboard') ? dash : u.includes('/all') ? { ok: true, tools: [], cats: [], profs: [], content: {} } : { ok: true, rows: [] }; r.respond({ status: 200, headers: h, contentType: 'application/json', body: JSON.stringify(body) }); } else r.continue(); });
  await p.goto('http://localhost:8123/', { waitUntil: 'networkidle0' });
  await p.evaluate(() => sessionStorage.setItem('eg.admin', JSON.stringify({ sess: 'x.y', who: 'يوسف', exp: Date.now() + 1e6 })));
  await p.reload({ waitUntil: 'networkidle0' }); await sleep(600);
  ok(W + ' dashboard shown', await p.evaluate(() => /حالة الخدمات/.test(document.body.innerText)));
  ok(W + ' no overflow', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  if (W < 820) { ok(W + ' menu hidden then opens', await p.evaluate(() => getComputedStyle(document.querySelector('.side')).display === 'none')); await p.click('#menu'); await sleep(200); ok(W + ' sidebar visible', await p.evaluate(() => getComputedStyle(document.querySelector('.side')).display !== 'none')); await p.screenshot({ path: `shots/adm1-menu-${W}.png` }); }
  else await p.screenshot({ path: `shots/adm1-dash-${W}.png` });
  if (W < 820) await p.evaluate(() => document.querySelector('[data-t=tools]').click()); else await p.evaluate(() => document.querySelector('[data-t=tools]').click());
  await sleep(500); ok(W + ' tools tab still works (rows ' + (await p.$$eval('.item', e => e.length)) + ')', await p.$$eval('.item', e => e.length) >= 60);
  ok(W + ' no overflow tools', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  ok(W + ' no page errors ' + errs.join('|'), errs.length === 0); await cx.close();
}
await br.close(); srv.close(); process.exit(fail ? 1 : 0);
