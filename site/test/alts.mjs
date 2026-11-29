import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
async function page(ovr, w = 390) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.setRequestInterception(true);
  p.on('request', r => { const u = r.url(); if (u.includes('workers.dev/api/public')) r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(ovr) }); else if (u.includes('workers.dev') || u.includes('script.google.com')) r.abort(); else r.continue(); });
  await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); }); await p.setViewport({ width: w, height: 844, deviceScaleFactor: 2 });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1500); await p.click('.eg-wel-go').catch(() => {}); await sleep(700); await p.click('.eg-pf-pop .eg-link').catch(() => {}); await sleep(500); p.errs = errs; return p;
}
const base = { ok: true, v: 1, tools: [], cats: [], profs: [], content: {} };
let p = await page(base);
// open the category "software" via search for Photoshop
await p.evaluate(() => { location.hash = '#/cat/paid'; }); await sleep(1200);
while (await p.$('.fy-more')) { await p.click('.fy-more'); await sleep(200); }
const cards = await p.$$eval('.eg-card', e => e.map(c => ({ n: c.querySelector('.eg-card-link').innerText.trim(), alt: !!c.querySelector('.x-alt') })));
ok(cards.find(c => c.n.startsWith('Adobe Photoshop'))?.alt === true, 'Photoshop (paid, has alternatives) shows the button');
ok(cards.find(c => c.n.startsWith('Procreate'))?.alt === true, 'Procreate shows the button'); ok(cards.find(c => c.n.startsWith('Final Cut'))?.alt === true, 'Final Cut shows it');
ok(cards.find(c => c.n.startsWith('Midjourney'))?.alt === true, 'Midjourney shows it'); ok(cards.find(c => c.n.startsWith('Placeit'))?.alt === false, 'Placeit (no alternatives) has no button');
await p.evaluate(() => { location.hash = '#/cat/software'; }); await sleep(1000); while (await p.$('.fy-more')) { await p.click('.fy-more'); await sleep(200); }
const sw = await p.$$eval('.eg-card', e => e.map(c => ({ n: c.querySelector('.eg-card-link').innerText.trim(), alt: !!c.querySelector('.x-alt') })));
ok(sw.find(c => c.n === 'GIMP')?.alt === false, 'GIMP (free) has no alternatives button'); ok(sw.find(c => c.n === 'Photopea')?.alt === true, 'Photopea (limited) has the button');
await p.evaluate(() => { location.hash = '#/alt/297'; }); await sleep(1000);
const al = await p.$$eval('.x-altpage .eg-card', e => e.map(c => c.querySelector('.eg-card-link').innerText.trim()));
console.log(al.join(',')); ok(al[0].startsWith('Adobe Photoshop') && al.slice(1).join(',').includes('GIMP') && al.includes('Krita'), 'alt page: original then GIMP, Krita...');
ok(await p.evaluate(() => !document.querySelector('.x-altpage .eg-grid .x-alt-row') || getComputedStyle(document.querySelector('.x-altpage .eg-grid .x-alt-row')).display === 'none'), 'no self-link button on the original card');
await p.evaluate(() => scrollTo(0, 0)); await sleep(400); await p.screenshot({ path: 'shots/x2-alt.png', clip: { x: 0, y: 0, width: 390, height: 844 } });
ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no overflow'); await p.close();
// admin override: replace Photoshop alternatives with Krita only; empty list for Illustrator removes the button
p = await page({ ...base, content: { alts: { 297: [169], 298: [] } } });
await p.evaluate(() => { location.hash = '#/alt/297'; }); await sleep(900); let al2 = await p.$$eval('.x-altpage .eg-card', e => e.map(c => c.querySelector('.eg-card-link').innerText.trim())); ok(al2.length === 2 && al2[1] === 'Krita', 'admin override replaces the list (' + al2 + ')');
await p.evaluate(() => { location.hash = '#/cat/paid'; }); await sleep(1000); while (await p.$('.fy-more')) { await p.click('.fy-more'); await sleep(200); }
ok(await p.$$eval('.eg-card', e => { const c = e.find(x => x.querySelector('.eg-card-link').innerText.startsWith('Adobe Illustrator')); return c && !c.querySelector('.x-alt'); }), 'empty admin list removes the button');
// garbage in the overlay never breaks the page
await p.close(); p = await page({ ...base, content: { alts: { 297: 'x', 298: [999999, 'a', null, 298], 299: { a: 1 } } } }); await p.evaluate(() => { location.hash = '#/alt/297'; }); await sleep(800);
ok(await p.$('.x-altpage') !== null && p.errs.length === 0, 'bad overlay data is ignored, no errors'); await p.evaluate(() => { location.hash = '#/alt/99999'; }); await sleep(600); ok(await p.$('.x-altpage') !== null && p.errs.length === 0, 'unknown tool id shows an empty state, no errors');
console.log(fail ? 'FAILED ' + fail : 'all passed'); await br.close(); srv.close(); process.exit(0);
