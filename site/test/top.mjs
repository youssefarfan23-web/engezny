import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
async function page(url, favs, w = 390) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => /Content Security|Refused|violat/i.test(m.text()) && errs.push('CSP ' + m.text().slice(0, 200))); await p.setRequestInterception(true);
  p.on('request', r => { const u = r.url(); if (u.includes('workers.dev/api/public')) r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, v: 1, tools: [], cats: [], profs: [], content: {} }) }); else if (u.includes('workers.dev/api/share') || u.includes('workers.dev/api/top')) r.continue({ url: u.replace('https://engezny-api.youssefarfan23.workers.dev', 'http://localhost:8799') }); else if (u.includes('workers.dev/api/click')) r.continue({ url: u.replace('https://engezny-api.youssefarfan23.workers.dev', 'http://localhost:8799'), headers: { ...r.headers(), 'x-test-country': 'EG', 'cf-connecting-ip': '10.9.9.9' } }); else if (false) r.continue({ url: u.replace('https://engezny-api.youssefarfan23.workers.dev', 'http://localhost:8799') }); else if (u.includes('workers.dev') || u.includes('script.google.com')) r.abort(); else r.continue(); });
  await p.evaluateOnNewDocument((f) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); if (f) localStorage.setItem('engezny.favs.v1', JSON.stringify(f)); Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); }, favs);
  await p.setViewport({ width: w, height: 844, deviceScaleFactor: 2 }); await p.goto(url, { waitUntil: 'load' }); await sleep(1500); await p.click('.eg-wel-go').catch(() => {}); await sleep(700); await p.click('.eg-pf-pop .eg-link').catch(() => {}); await sleep(500); p.errs = errs; return p;
}

const A = 'http://localhost:8799/api'; const J = { 'content-type': 'application/json' };
const click = (id, ip, c = 'EG') => fetch(A + '/click', { method: 'POST', headers: { ...J, 'x-test-country': c, 'cf-connecting-ip': ip }, body: JSON.stringify({ id }) }).then(r => r.json());
let p = await page('http://localhost:18080/#/top', null);
ok(await p.$('.x-collect') !== null && (await p.$eval('.x-collect', e => e.innerText)).includes('لسه بنجمع'), 'no data: shows the collecting state, no ranking');
ok(await p.$$eval('.eg-card', e => e.length) === 0, 'no tool cards while collecting'); await p.screenshot({ path: 'shots/x6-collect.png', clip: { x: 0, y: 0, width: 390, height: 700 } }); await p.close();
ok((await click(23, '10.0.0.1')).counted === true, 'Egypt click counted'); ok((await click(23, '10.0.0.1')).counted === false, 'same visitor + tool same day not counted again');
ok((await click(23, '10.0.0.2', 'US')).counted === false, 'non-Egypt not counted'); ok((await fetch(A + '/click', { method: 'POST', headers: J, body: JSON.stringify({ id: 'x' }) })).status === 400, 'bad id 400');
let t = await (await fetch(A + '/top')).json(); ok(t.ready === false && t.items.length === 0 && t.total === 1, 'below the minimum: not ready, total ' + t.total);
for (let k = 3; k < 70; k++) { const id = k % 3 === 0 ? 23 : k % 3 === 1 ? 25 : 57; await click(id, '10.1.0.' + k); }
await click(99, '10.2.0.1');
t = await (await fetch(A + '/top')).json(); console.log(JSON.stringify(t)); ok(t.ready === true && t.items.length >= 3 && t.items[0].n >= t.items[1].n, 'ready with a ranking, sorted');
ok(!t.items.some(x => x.id === 99), 'a tool opened once is not ranked (min 2)');
p = await page('http://localhost:18080/#/top', null); await sleep(800);
const names = await p.$$eval('.eg-card', e => e.map(c => c.querySelector('.eg-card-link').innerText.trim().split(' ')[0])); console.log(names.join()); ok(names.length === 3 && names.includes('ChatGPT'), 'live-from-API page lists ranked tools');
ok((await p.$eval('.x-date', e => e.innerText)).includes('مرة'), 'shows the open count'); await p.screenshot({ path: 'shots/x6-top.png', clip: { x: 0, y: 0, width: 390, height: 844 } });
// a real card click is counted once via the site
const before = (await (await fetch(A + '/top')).json()).total; await p.evaluate(() => { document.querySelectorAll('a.eg-card-link').forEach(a => a.addEventListener('click', e => e.preventDefault())); }); await p.click('a.eg-card-link'); await sleep(800);
const after = (await (await fetch(A + '/top')).json()).total; ok(after === before + 1, 'site click recorded once: ' + before + ' -> ' + after);
await p.evaluate(() => document.querySelector('a.eg-card-link').click()); await sleep(500); ok((await (await fetch(A + '/top')).json()).total === after, 'second click same session not sent again');
ok(p.errs.length === 0, 'no errors'); await p.close();
console.log(fail ? 'FAILED ' + fail : 'all passed'); await br.close(); srv.close(); process.exit(0);
