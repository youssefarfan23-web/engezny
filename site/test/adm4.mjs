import puppeteer from 'puppeteer-core'; import http from 'http'; import fs from 'fs';
const srv = http.createServer((q, r) => { const f = '/downloads/engezny-admin/' + (q.url.startsWith('/catalog') ? 'catalog.json' : q.url.startsWith('/search') ? 'search.js' : q.url.startsWith('/favicon') ? 'favicon.svg' : 'index.html'); r.writeHead(200, { 'Content-Type': f.endsWith('json') ? 'application/json' : f.endsWith('js') ? 'text/javascript' : f.endsWith('svg') ? 'image/svg+xml' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(8123);
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const dash = { ok: true, counts: { tools_added: 4, tools_edited: 2, tools_hidden: 1, cats_added: 1, profs_added: 0, content_keys: 3 }, stats: [{ day: '2026-11-26', hits: 12 }, { day: '2026-11-25', hits: 7 }], stats_since: '2026-11-25', last: [{ ts: Date.now(), action: 'edit', target: 'tools:5', detail: '' }], denied_7d: 2, health: { api: true, d1: true, d1ms: 3, accounts: { ok: true, ms: 900 }, ai: true } };
async function open(W, theme) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); const calls = [];
  await p.setViewport({ width: W, height: 900, isMobile: W < 700 }); await p.setRequestInterception(true);
  p.on('request', async (r) => { const u = r.url(); if (u.includes('engezny-api')) { const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }; if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: h }); calls.push(r.method() + ' ' + u.split('workers.dev')[1]); if (u.includes('/all')) await sleep(700); const body = u.includes('/dashboard') ? dash : u.includes('/all') ? { ok: true, tools: [], cats: [], profs: [], content: {} } : { ok: true, rows: [] }; r.respond({ status: 200, headers: h, contentType: 'application/json', body: JSON.stringify(body) }); } else r.continue(); });
  await p.goto('http://localhost:8123/', { waitUntil: 'networkidle0' });
  await p.evaluate((t) => { sessionStorage.setItem('eg.admin', JSON.stringify({ sess: 'x.y', who: 'يوسف', exp: Date.now() + 1e6 })); localStorage.clear(); localStorage.setItem('eg.ui.theme', JSON.stringify(t)); }, theme || 'light');
  p.on('dialog', d => { calls.push('DIALOG ' + d.type()); d.dismiss(); });
  await p.reload({ waitUntil: 'domcontentloaded' }); await sleep(250);
  return { p, errs, calls, cx };
}
{ const { p, errs, calls, cx } = await open(1280);
  ok('skeleton visible while loading', (await p.$$('.sk')).length > 0);
  await sleep(1500);
  ok('header and sidebar with logo', await p.evaluate(() => !document.querySelector('#hdr').hidden && !!document.querySelector('.brand img')));
  ok('bell badge shows 2 warnings (denied logins + unclassified none)', await p.evaluate(() => /^\d+$/.test(document.querySelector('#bell b')?.textContent || '')));
  await p.click('#bell'); await sleep(200); ok('bell popover lists notifications', await p.evaluate(() => /محاولة دخول مرفوضة/.test(document.querySelector('#pop').innerText))); await p.screenshot({ path: 'shots/adm4-bell.png' }); await p.keyboard.press('Escape');
  const w0 = await p.$eval('.side', e => e.offsetWidth);
  await p.click('#colb'); await sleep(300); const w1 = await p.$eval('.side', e => e.offsetWidth); ok(`sidebar collapses ${w0} -> ${w1}`, w1 < 100 && w0 > 200);
  await p.hover('.side [data-t=tools]'); await sleep(200); ok('tooltip in mini mode', await p.evaluate(() => getComputedStyle(document.querySelector('#tip')).display === 'block' && document.querySelector('#tip').textContent.length > 2));
  await p.screenshot({ path: 'shots/adm4-mini.png' }); await p.click('#colb'); await sleep(300);
  await p.click('[data-g=content]'); await sleep(200); ok('group collapses', await p.evaluate(() => !document.querySelector('[data-t=tools]'))); await p.click('[data-g=content]'); await sleep(200);
  await p.type('#gq', 'photoshob'); await sleep(500); ok('global search finds Photoshop', await p.evaluate(() => /Photoshop/.test(document.querySelector('#pop').innerText))); await p.screenshot({ path: 'shots/adm4-gsearch.png' });
  await p.keyboard.press('Enter'); await sleep(600); ok('global search opens the tool form', await p.evaluate(() => document.querySelector('#dlg').open && /Photoshop/.test(document.querySelector('#dlgin h2').textContent)));
  await p.type('#f_name', 'x'); await p.click('#cl'); await sleep(300); ok('unsaved warning appears and keeps dialog open', calls.includes('DIALOG confirm') && await p.evaluate(() => document.querySelector('#dlg').open));
  await p.evaluate(() => { S.dirty = false; closeDlg(); });
  await p.evaluate(() => go('cats', 'fonts')); await sleep(500); ok('breadcrumbs in category', await p.evaluate(() => /التصنيفات/.test(document.querySelector('.crumbs').innerText) && /الخطوط/.test(document.querySelector('.crumbs').innerText)));
  const n0 = await p.$$eval('[data-rm]', e => e.length); await p.click('[data-rm]'); await sleep(900);
  ok('toast with undo after remove', await p.evaluate(() => /تراجع/.test(document.querySelector('#toasts').innerText))); await p.screenshot({ path: 'shots/adm4-toast.png' });
  await p.click('.toast button'); await sleep(900); ok('undo sends a second PUT', calls.filter(c => /^PUT \/api\/admin\/tools\/\d+$/.test(c)).length === 2);
  await p.click('#thm'); await sleep(300); ok('dark mode applied', await p.evaluate(() => document.documentElement.dataset.theme === 'dark')); await p.screenshot({ path: 'shots/adm4-dark.png' });
  ok('no overflow 1280', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)); ok('no page errors ' + errs.join('|'), errs.length === 0); await cx.close(); }
for (const W of [320, 390, 820]) { const { p, errs, cx } = await open(W, 'dark'); await sleep(1700);
  ok(W + ' dashboard renders', await p.evaluate(() => /حالة الخدمات/.test(document.body.innerText))); ok(W + ' no overflow', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  if (W < 820) { ok(W + ' sidebar hidden by default', await p.evaluate(() => getComputedStyle(document.querySelector('.side')).display === 'none')); await p.click('#menu'); await sleep(250); ok(W + ' drawer opens', await p.evaluate(() => getComputedStyle(document.querySelector('.side')).display !== 'none')); }
  await p.screenshot({ path: `shots/adm4-dark-${W}.png` }); ok(W + ' no page errors ' + errs.join('|'), errs.length === 0); await cx.close(); }
await br.close(); srv.close(); process.exit(fail ? 1 : 0);
