import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const run = async (mode, body) => {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setRequestInterception(true);
  p.on('request', (r) => { if (r.url().includes('engezny-api')) { if (mode === 'down') r.abort(); else if (mode === 'slow') setTimeout(() => r.respond({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body }).catch(() => {}), 3000); else if (mode === 'bad') r.respond({ status: 500, contentType: 'text/html', headers: { 'Access-Control-Allow-Origin': '*' }, body: '<html>oops' }); else r.respond({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body }); } else r.continue(); });
  await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
  await p.setViewport({ width: 1280, height: 900 }); const t0 = Date.now(); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await p.waitForSelector('.eg-app', { timeout: 8000 }); const boot = Date.now() - t0; await sleep(600);
  return { p, cx, errs, boot };
};
const total = (p) => p.evaluate(() => { const m = document.body.innerText.match(/(\d+)\s*أداة/); return m ? +m[1] : null; });
// 1 backend down
let r = await run('down', '{}'); const base = await total(r.p); ok('backend down: site renders built-in data (' + base + ' tools), no errors, boot ' + r.boot + 'ms', base > 300 && r.errs.length === 0); await r.cx.close();
// 2 bad response
r = await run('bad', '{}'); ok('backend returns garbage: site renders, no errors', (await total(r.p)) === base && r.errs.length === 0); await r.cx.close();
// 3 slow backend (3s): must not block more than ~1.5s
r = await run('slow', '{"ok":true,"tools":[],"cats":[],"profs":[],"content":{}}'); ok('slow backend does not block render (boot ' + r.boot + 'ms)', r.boot < 2600 && (await total(r.p)) === base); await r.cx.close();
// 4 overlay
const ov = JSON.stringify({ ok: true, tools: [{ id: 1, hidden: true, builtin: true }, { id: 2, builtin: true, name: 'ZZ Renamed Tool', desc: 'وصف جديد من لوحة التحكم' }, { id: 10001, builtin: false, name: 'ZZ New Admin Tool', url: 'https://example.com/', desc: 'أداة جديدة', cat: 'ai', free: true, profs: ['zzp'] }, { id: 10002, builtin: false, name: 'ZZ Broken', url: 'https://example.com/', cat: 'nope' }], cats: [{ id: 'ai', builtin: true, ar: 'ذكاء ZZ' }], profs: [{ id: 'zzp', builtin: false, ar: 'مهنة ZZPROF', en: 'ZZ Prof', group: 'tech' }], content: { logo: 'data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', about: { ar: 'نص تجريبي ZZABOUT' }, welcome: { ar: 'ترحيب تجريبي ZZWEL' }, owner_photo: 'data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==' } });
r = await run('ok', ov);
const body0 = await r.p.evaluate(() => document.body.innerText); ok('welcome text from admin shown', /ZZWEL/.test(body0)); await r.p.evaluate(() => { localStorage.setItem('engezny.profs.v1', JSON.stringify(['zzp'])); }); await r.p.reload({ waitUntil: 'load' }); await new Promise(z => setTimeout(z, 2500)); await r.p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); const fy = await r.p.evaluate(() => document.body.innerText); ok('admin-added profession + tool profs wired (for-you shows ZZ New Admin Tool)', /ZZ New Admin Tool/.test(fy));
 ok('admin logo used in header', await r.p.evaluate(() => (document.querySelector('.eg-l3') || {}).style?.getPropertyValue('--lg').includes('data:image/webp')));
 ok('about text from admin shown', /ZZABOUT/.test(body0)); ok('owner photo from admin used', await r.p.evaluate(() => (document.querySelector('.eg-about-ava') || {}).src?.startsWith('data:image/webp'))); const n = await total(r.p); ok('overlay applied: hide 1 + add 1 keeps count (' + base + ' to ' + n + ')', n === base);
const txt = await r.p.evaluate(() => document.body.innerText);
await r.p.evaluate(() => { const i = document.querySelector('input[type=search]'); i && i.focus(); }); await r.p.keyboard.type('ZZ'); await sleep(900);
const res = await r.p.evaluate(() => document.body.innerText);
ok('new admin tool searchable', /ZZ New Admin Tool/.test(res)); ok('renamed tool shown', /ZZ Renamed Tool/.test(res)); ok('tool with missing category skipped (no crash)', !/ZZ Broken/.test(res));
ok('category renamed', /ذكاء ZZ/.test(await r.p.evaluate(() => document.body.innerText))); ok('no page errors', r.errs.length === 0); if (r.errs.length) console.log(r.errs[0]);
await r.p.screenshot({ path: 'shots/overlay-test.png' }); await r.cx.close();
await br.close(); srv.close && srv.close(); process.exit(fail ? 1 : 0);
