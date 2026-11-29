import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const d = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const ov = { ok: true, v: 1, tools: [{ id: 165, added: d(0) }, { id: 168, added: d(3) }, { id: 169, added: d(12), fresh: false }], cats: [], profs: [], content: {} };
async function page(ovr, w = 390, shift = 0) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.setRequestInterception(true);
  p.on('request', r => { const u = r.url(); if (u.includes('workers.dev/api/public')) r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(ovr) }); else if (u.includes('workers.dev') || u.includes('script.google.com')) r.abort(); else r.continue(); });
  await p.evaluateOnNewDocument((sh) => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); if (sh) { const D = Date, off = sh * 86400000; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; } }, shift); await p.setViewport({ width: w, height: 844, deviceScaleFactor: 2 });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1500); await p.click('.eg-wel-go').catch(() => {}); await sleep(700); await p.click('.eg-pf-pop .eg-link').catch(() => {}); await sleep(500); p.errs = errs; return p;
}
let p = await page(ov);
ok(await p.$('.x-row button') !== null, 'entry row shows on home'); ok(await p.$('.x-row u') !== null, 'red dot when something is new');
await p.screenshot({ path: 'shots/x1-home.png', clip: { x: 0, y: 0, width: 390, height: 520 } });
await p.click('.x-row button:nth-child(2)'); await sleep(800);
const first = (await p.$$('.eg-card')).length; const total = await p.evaluate(() => +document.querySelector('.eg-count').innerText); ok(first === 24 && total > 24, 'first 24 shown of ' + total); await p.click('.x-more'); await sleep(400); ok((await p.$$('.eg-card')).length === 48, 'show more adds 24'); while (await p.$('.x-more')) { await p.click('.x-more'); await sleep(200); }
let t = await p.$$eval('.eg-card', e => e.map(c => c.innerText.replace(/\s+/g, ' ')));
const ip = t.findIndex(x => x.includes('Photopea ')), ig = t.findIndex(x => x.includes('GIMP')); ok(ip >= 0 && ig > ip, 'week list has Photopea (today) before GIMP (3 days)');
ok(!t.slice(0, 2).some(x => x.includes('Krita')), 'a 12-day-old tool is not in this week'); ok(t[ip].includes('اتضافت النهارده'), 'date text today'); ok(t[ig].includes('اتضافت من 3 أيام'), 'date text 3 days'); ok(t.some(x => x.includes('Palette.fm')), 'built-in tool with a real added date (Palette.fm) is in the list');
ok(await p.evaluate(() => /#\/new/.test(location.hash)), 'url hash is #/new');
await p.evaluate(() => scrollTo(0, 0)); await sleep(500); await p.screenshot({ path: 'shots/x1-new.png', clip: { x: 0, y: 0, width: 390, height: 844 } });
ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no overflow');
// menu
await p.click('.eg-brand'); await sleep(600); await p.click('.eg-menu-btn'); await sleep(500);
const mi = await p.$$eval('.eg-mnav button', b => b.map(x => x.innerText.replace(/\s+/g, ' ').trim())); console.log(mi.join(' | '));
ok(mi.findIndex(x => x.includes('جديد الأسبوع')) === 3 && mi[2].includes('ستاكات') && mi[1].includes('التصنيفات'), 'menu item right after التصنيفات, tagged');
await p.screenshot({ path: 'shots/x1-menu.png', clip: { x: 0, y: 0, width: 390, height: 520 } }); await p.close();
// nothing new: honest empty state, no fake date, undated fresh tools under "recently added"
p = await page({ ok: true, v: 1, tools: [], cats: [], profs: [], content: {} }, 390, 40); ok(await p.$('.x-row u') === null, 'no red dot when nothing is new');
await p.click('.x-row button:nth-child(2)'); await sleep(700); const tx = await p.evaluate(() => document.querySelector('.fv-pg').innerText);
ok(tx.includes('مفيش أدوات اتضافت الأسبوع ده'), 'honest empty state'); ok(tx.includes('اتضافت قريب'), 'undated fresh tools under recently added'); ok(!/اتضافت (النهارده|امبارح|من)/.test(tx), 'no invented dates');
ok(p.errs.length === 0, 'no console errors ' + p.errs.join(';')); await p.close();
// English + night
p = await page(ov); await p.evaluate(() => { localStorage.setItem('engezny.lang', 'en'); }); await p.close();
console.log(fail ? 'FAILED ' + fail : 'all passed'); await br.close(); srv.close(); process.exit(0);
