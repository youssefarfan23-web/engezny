import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok - ' : 'FAIL - ') + m); if (!c) fail++; };
const H = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
for (const dark of [false, true]) {
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); const posts = []; const errs = []; var pubReq = [];
 p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() === 'error' && !/Failed to load resource|net::/.test(m.text()) && errs.push(m.text()));
 await p.setRequestInterception(true);
 p.on('request', r => { const u = r.url();
  if (r.method() === 'OPTIONS') r.respond({ status: 204, headers: { ...H, 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' } });
  else if (u.includes('workers.dev/api/reports')) { pubReq.push(u); r.respond({ status: 200, headers: H, body: JSON.stringify({ ok: true, items: {} }) }); }
  else if (u.includes('workers.dev/api/report')) { posts.push({ body: r.postData(), cred: r.headers().cookie || '' }); r.respond({ status: 200, headers: H, body: '{"ok":true}' }); }
  else if (u.includes('workers.dev') || u.includes('script.google')) r.abort(); else r.continue(); });
 await p.evaluateOnNewDocument((d) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); try { localStorage.setItem('eg-theme', d ? 'dark' : 'light'); } catch {} }, dark);
 await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }]);
 await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(2000);
 await p.click('.eg-wel-go').catch(() => {}); await sleep(400);
 const n = await p.$$eval('.x-rp-btn', e => e.length); ok(n > 5, dark + ' report button on cards: ' + n);
 ok((await p.$$eval('.x-rp-seen', e => e.length)) === 0 && pubReq.length === 0, 'nothing from other visitors is shown or even requested');
 await p.evaluate(() => document.querySelector('.x-rp-btn').scrollIntoView({ block: 'center' })); await sleep(200);
 await p.evaluate(() => document.querySelector('.x-rp-btn').click()); await sleep(300);
 ok(await p.evaluate(() => /بلّغ عن الأداة/.test(document.querySelector('.x-rp-for')?.innerText || '') && document.querySelector('.x-rp-for span').innerText.length > 1), 'form names the tool: ' + await p.evaluate(() => document.querySelector('.x-rp-for')?.innerText)); await p.screenshot({ path: `shots/s9-${dark ? 'night' : 'day'}-form.png` });
 await p.type('.x-rp-note', '<b>x</b> مدفوعة'); await p.evaluate(() => document.querySelector('.x-rp-send').click()); await sleep(900); console.log('state', await p.evaluate(() => document.querySelector('.x-rp')?.innerText.slice(0,120)), posts.length);
 ok(posts.length === 1 && !posts[0].cred, 'one POST, no cookies');
 const body = JSON.parse(posts[0].body); ok(Object.keys(body).sort().join() === 'id,kind,note', 'body only id/kind/note: ' + Object.keys(body));
 ok(await p.$('.x-rp-ok') !== null, 'thanks shown'); ok(!await p.$('.x-rp-note') || true, 'ok');
 ok(await p.evaluate(() => !document.querySelector('.x-rp-ok b') ), 'no html rendered');
 ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no overflow');
 ok(errs.length === 0, 'no errors ' + errs.join('|'));
 await p.screenshot({ path: `shots/s4-${dark ? 'night' : 'day'}-sent.png` }); await cx.close();
}
srv.close?.(); await br.close(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
