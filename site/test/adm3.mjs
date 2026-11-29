import puppeteer from 'puppeteer-core'; import http from 'http'; import fs from 'fs';
const srv = http.createServer((q, r) => { const f = '/downloads/engezny-admin/' + (q.url.startsWith('/catalog') ? 'catalog.json' : q.url.startsWith('/search') ? 'search.js' : 'index.html'); r.writeHead(200, { 'Content-Type': f.endsWith('json') ? 'application/json' : f.endsWith('js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(8123);
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setViewport({ width: 390, height: 900, isMobile: true }); await p.setRequestInterception(true);
p.on('request', (r) => { const u = r.url(); if (u.includes('engezny-api')) { const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }; if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: h }); r.respond({ status: 200, headers: h, contentType: 'application/json', body: JSON.stringify({ ok: true, tools: [], cats: [], profs: [], content: {}, rows: [] }) }); } else r.continue(); });
await p.goto('http://localhost:8123/', { waitUntil: 'networkidle0' });
await p.evaluate(() => sessionStorage.setItem('eg.admin', JSON.stringify({ sess: 'x.y', who: 'x', exp: Date.now() + 1e6 })));
await p.reload({ waitUntil: 'networkidle0' }); await sleep(500);
ok('EGS loaded', await p.evaluate(() => typeof EGS === 'object'));
await p.evaluate(() => document.querySelector('[data-t=tools]').click()); await sleep(400);
const typ = async (sel, v) => { await p.$eval(sel, (e) => { e.value = ''; }); await p.focus(sel); await p.type(sel, v); await sleep(700); };
const names = () => p.$$eval('#pane .item b', e => e.slice(0, 3).map(x => x.textContent));
for (const [q, want] of [['photoshob', /photoshop/i], ['كانفا', /canva/i], ['chatgbt', /chatgpt/i], ['فوتوشوب', /photoshop/i], ['figma', /figma/i], ['جنسبارك', /genspark/i], ['andalusi', /andalusi/i]]) {
  await typ('#q', q); const n = await names(); ok(`tools search "${q}" -> ${n.join(' | ')}`, n.some(x => want.test(x)));
}
await typ('#q', 'zzzxqw'); { const n = await p.$$eval('#pane .item b', e => e.map(x => x.textContent)); ok('nonsense rows: ' + n.length + ' ' + n.slice(0,3).join('|'), n.length <= 2); }
await p.evaluate(() => document.querySelector('[data-t=cats]').click()); await sleep(400);
await typ('#rq', 'الزكاء'); const vis = async () => p.$$eval('#pane .list .item[data-id]', e => e.filter(x => x.style.display !== 'none').map(x => x.querySelector('b').textContent));
let v = await vis(); ok('category search "الزكاء" (typo) -> ' + v.slice(0, 3).join(' | '), v.length >= 1 && v.length < 14 && v.some(x => /ذكاء/.test(x)));
await typ('#rq', 'fonts'); v = await vis(); ok('category search "fonts" -> ' + v.join(' | '), v.length >= 1 && v.length < 6);
await p.$eval('#rq', e => { e.value = ''; e.dispatchEvent(new Event('input')); }); await sleep(300); ok('empty shows all', (await vis()).length > 20);
await p.evaluate(() => document.querySelector('.item[data-id=fonts]').click()); await sleep(500);
await typ('#cqi', 'كانفا'); { const n = await p.$$eval('[data-add]', e => e.map(x => x.closest('.item').querySelector('b').textContent)); ok('add-to-category "كانفا" -> ' + n.slice(0,3).join('|'), n.some(x => /canva/i.test(x))); }
await p.evaluate(() => { S.cv = null; document.querySelector('[data-t=profs]').click(); }); await sleep(400);
await typ('#rq', 'جرافك'); v = await vis(); ok('profs search "جرافك" -> ' + v.join(' | '), v.length >= 1 && v.some(x => /جرافيك/.test(x)));
await p.screenshot({ path: 'shots/adm3-profs.png' });
errs.splice(0, errs.length, ...errs.filter(e => !/stats/.test(e))); ok('no page errors ' + errs.join('|'), errs.length === 0); await br.close(); srv.close(); process.exit(fail ? 1 : 0);
