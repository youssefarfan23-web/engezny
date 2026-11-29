import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
async function page(url, favs, w = 390) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => /Content Security|Refused|violat/i.test(m.text()) && errs.push('CSP ' + m.text().slice(0, 200))); await p.setRequestInterception(true);
  p.on('request', r => { const u = r.url(); if (u.includes('workers.dev/api/public')) r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, v: 1, tools: [], cats: [], profs: [], content: {} }) }); else if (u.includes('workers.dev/api/share')) r.continue({ url: u.replace('https://engezny-api.youssefarfan23.workers.dev', 'http://localhost:8799') }); else if (u.includes('workers.dev') || u.includes('script.google.com')) r.abort(); else r.continue(); });
  await p.evaluateOnNewDocument((f) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); if (f) localStorage.setItem('engezny.favs.v1', JSON.stringify(f)); Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); }, favs);
  await p.setViewport({ width: w, height: 844, deviceScaleFactor: 2 }); await p.goto(url, { waitUntil: 'load' }); await sleep(1500); await p.click('.eg-wel-go').catch(() => {}); await sleep(700); await p.click('.eg-pf-pop .eg-link').catch(() => {}); await sleep(500); p.errs = errs; return p;
}
let p = await page('http://localhost:18080/#/favs', [23, 25, 57]);
ok(await p.$('.x-share') !== null, 'share button in the favorites header');
await p.click('.x-share'); await sleep(1500);
const link = await p.$eval('.x-sh-note input', e => e.value).catch(() => ''); console.log(link);
ok(/#\/f\/[a-z0-9]{8}$/.test(link), 'link made: #/f/CODE');
await p.screenshot({ path: 'shots/x5-fav.png', clip: { x: 0, y: 0, width: 390, height: 640 } }); ok(p.errs.length === 0, 'no errors'); await p.close();
const code = link.split('#/f/')[1];
p = await page('http://localhost:18080/#/f/' + code, [23]);
const n = await p.$$eval('.eg-card', e => e.length); ok(n === 3, 'shared page shows 3 tools: ' + n);
ok((await p.$eval('.x-sh-add button', e => e.innerText)).includes('2'), 'add button counts only the 2 new ones');
await p.screenshot({ path: 'shots/x5-shared.png', clip: { x: 0, y: 0, width: 390, height: 844 } });
await p.click('.x-sh-add button'); await sleep(600);
const fv = await p.evaluate(() => JSON.parse(localStorage.getItem('engezny.favs.v1'))); ok(fv.length === 3 && fv.includes(23) && fv.includes(25) && fv.includes(57), 'added without replacing: ' + fv.join());
ok(p.errs.length === 0, 'no errors'); await p.close();
p = await page('http://localhost:18080/#/f/zzzzzzzz', [5]); ok((await p.$eval('.x-empty', e => e.innerText)).length > 5, 'unknown code shows a clear message'); ok((await p.evaluate(() => JSON.parse(localStorage.getItem('engezny.favs.v1')))).join() === '5', 'favorites untouched'); await p.close();
p = await page('http://localhost:18080/#/f/BAD', []); ok(await p.$('.eg-hero') !== null, 'malformed code goes home'); await p.close();
// API checks
const H = { 'content-type': 'application/json' }; const A = 'http://localhost:8799/api/share';
for (const [b, m] of [[{ ids: [] }, 'empty'], [{ ids: ['x'] }, 'non-numeric'], [{ ids: [1e9] }, 'too big id'], [{ ids: Array.from({ length: 301 }, (_, i) => i + 1) }, '301 ids'], [{ ids: [1], title: '<b>' }, 'html title'], [{}, 'no ids']]) { const r = await fetch(A, { method: 'POST', headers: H, body: JSON.stringify(b) }); ok(r.status === 400, 'rejects ' + m + ' (' + r.status + ')'); }
let last = 0; for (let i = 0; i < 12; i++) last = (await fetch(A, { method: 'POST', headers: H, body: JSON.stringify({ ids: [1, 2] }) })).status; ok(last === 429, 'rate limit after 10/hour: ' + last);
ok((await fetch(A + '/abcdefgh')).status === 404 && (await fetch(A + '/..%2f')).status === 404, 'unknown/malformed codes 404');
console.log(fail ? 'FAILED ' + fail : 'all passed'); await br.close(); srv.close(); process.exit(0);
