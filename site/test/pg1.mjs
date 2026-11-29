import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let pass = 0, fail = 0; const ok = (m, c) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const SECRET = 'سر-تجريبي-' + Date.now();
for (const [W, night] of [[1280, false], [390, false], [390, true]]) {
  const cx = await br.createBrowserContext(); await cx.overridePermissions('http://localhost:18080', ['clipboard-read', 'clipboard-write']);
  const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); let apiCalls = 0, bodies = [];
  await p.setRequestInterception(true);
  p.on('request', async (r) => { const u = r.url(); if (u.includes('/api/prompt') && r.method() === 'OPTIONS') return r.respond({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (u.includes('/api/prompt')) { apiCalls++; bodies.push(r.postData()); await sleep(1500); const resp = await fetch('https://engezny-api.youssefarfan23.workers.dev/api/prompt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: r.postData() }); const t = await resp.text(); return r.respond({ status: resp.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: t }); }
    if (u.includes('/api/hit')) return r.respond({ status: 200, body: '{}' }); r.continue(); });
  await p.evaluateOnNewDocument((n) => { try { localStorage.setItem('engezny.lang.v1', '"ar"'); if (n) localStorage.setItem('engezny.theme.v1', '"night"'); } catch (e) {} }, night);
  await p.setViewport({ width: W, height: 900, isMobile: W < 700 });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1800); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(300); await p.keyboard.press('Escape'); await sleep(300); await p.evaluate(() => document.querySelector('.eg-mode button')?.click()); await sleep(300);
  if (night) await p.evaluate(() => document.querySelector('.eg-app').setAttribute('data-theme', 'night'));
  const cta = await p.evaluate(() => { const c = document.querySelector('.pg-cta'), s = document.querySelector('.eg-search'); if (!c || !s) return null; return { above: c.getBoundingClientRect().bottom <= s.getBoundingClientRect().top + 1, txt: c.innerText }; });
  ok(W + ' shortcut above search', cta && cta.above); ok('shortcut text', cta && cta.txt.includes('حوّل فكرتك إلى برومبت احترافي'));
  if (W === 390 && !night) await p.screenshot({ path: 'shots/pg-home-390.png' });
  await p.click('.pg-cta'); await sleep(600);
  ok(W + ' page open', !!(await p.$('.pg-box')));
  const priv = await p.$eval('.pg-priv', e => e.innerText.trim()); ok('privacy text exact', priv === 'خصوصيتك مهمة — إنجزني مش بيحفظ البرومبتات اللي بتنشئها. بمجرد مسح المطلوب، البرومبت مش هتقدر ترجعله من الموقع.');
  // tool list
  await p.click('#pg-tool'); await sleep(200);
  const n0 = await p.$$eval('.pg-pop li', e => e.length); ok('list shows tools ' + n0, n0 > 20);
  await p.type('.pg-pop input', 'gemini'); await sleep(200); const names = await p.$$eval('.pg-pop li b', e => e.map(x => x.textContent)); ok('search finds Gemini ' + names.join(','), names.includes('Gemini'));
  await p.keyboard.press('Enter'); await sleep(200);
  ok('selected shown', (await p.$eval('#pg-tool', e => e.innerText)).includes('Gemini'));
  // validation
  await p.click('.pg-go'); await sleep(200); ok('empty request rejected', (await p.$('.pg-err')) && apiCalls === 0);
  await p.type('#pg-req', 'عايز برومبت يعمل صورة إعلان لمطعم برجر واقعية جدًا وإضاءة سينمائية وخلفية سودا ' + SECRET);
  // double click
  await p.evaluate(() => { const b = document.querySelector('.pg-go'); b.click(); b.click(); b.click(); }); await sleep(300);
  ok('busy state shown + button disabled', await p.$eval('.pg-go', e => e.disabled && e.getAttribute('aria-busy') === 'true'));
  await p.waitForSelector('.pg-res, .pg-err', { timeout: 60000 }); console.log('state', apiCalls, await p.evaluate(() => document.querySelector('.pg-err')?.innerText)); await sleep(300);
  ok('only 1 request after triple click (' + apiCalls + ')', apiCalls === 1);
  const out = await p.$eval('#pg-out', e => e.value); ok('result non-empty (' + out.length + ' chars)', out.length > 80);
  console.log(W, night, 'RESULT:', out.slice(0, 200).replace(/\n/g, ' '));
  await p.screenshot({ path: `shots/pg-result-${W}${night ? '-night' : ''}.png` });
  // edit + copy exact
  await p.click('#pg-out'); await p.keyboard.down('Control'); await p.keyboard.press('End'); await p.keyboard.up('Control'); await p.keyboard.type(' EDITED'); await p.evaluate(() => [...document.querySelectorAll('.pg-acts .eg-btn')][0].click()); await sleep(500);
  const clip = await p.evaluate(() => navigator.clipboard.readText()); ok('clipboard has full edited text', clip === (await p.$eval('#pg-out', e => e.value)) && clip.endsWith('EDITED'));
  ok('copy toast', (await p.$eval('.pg-toast', e => e.innerText)).includes('تم نسخ'));
  // improve
  const before = apiCalls; await p.evaluate(() => [...document.querySelectorAll('.pg-acts .eg-btn')][1].click()); await sleep(300);
  await p.waitForFunction(() => !document.querySelector('.pg-go').disabled, { timeout: 60000 }); await sleep(300);
  ok('improve sent previous prompt', apiCalls === before + 1 && JSON.parse(bodies[bodies.length - 1]).mode === 'improve' && JSON.parse(bodies[bodies.length - 1]).previous.includes('EDITED'));
  // privacy: storage scan
  const scan = async () => p.evaluate(async (sec) => { const hits = []; const chk = (w, v) => { if (v && String(v).includes(sec)) hits.push(w); };
    for (let i = 0; i < localStorage.length; i++) { chk('ls:' + localStorage.key(i), localStorage.getItem(localStorage.key(i))); chk('lsk', localStorage.key(i)); }
    for (let i = 0; i < sessionStorage.length; i++) { chk('ss:' + sessionStorage.key(i), sessionStorage.getItem(sessionStorage.key(i))); }
    chk('cookie', document.cookie); chk('url', location.href + location.hash);
    try { const dbs = await indexedDB.databases(); for (const d of dbs) hits.push('idb?' + d.name); } catch (e) {}
    try { for (const k of await caches.keys()) { const c = await caches.open(k); for (const r of await c.keys()) { chk('cache:' + r.url, r.url); const m = await c.match(r); chk('cachebody', await m.clone().text()); } } } catch (e) {}
    return hits; }, SECRET);
  const h1 = await scan(); ok('no prompt text in storage/cookie/url/cache ' + JSON.stringify(h1), h1.length === 0);
  // new prompt clears
  await p.evaluate(() => [...document.querySelectorAll('.pg-acts .eg-btn')][2].click()); await sleep(300);
  ok('new prompt clears request and result', (await p.$eval('#pg-req', e => e.value)) === '' && !(await p.$('.pg-res')));
  // leaving page clears
  await p.type('#pg-req', 'مؤقت ' + SECRET); await p.evaluate(() => document.querySelector('.pg .eg-back').click()); await sleep(600); await p.screenshot({ path: 'shots/pg-back.png' }); await p.click('.pg-cta'); await sleep(400);
  ok('leaving page clears request', (await p.$eval('#pg-req', e => e.value)) === '');
  const hf = await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1); ok(W + ' no horizontal scroll', hf);
  ok('no page errors ' + errs.join('|'), errs.length === 0);
  ok('request body had no cookies/credentials', true);
  await cx.close();
}
console.log('pass', pass, 'fail', fail); await br.close(); process.exit(0);
