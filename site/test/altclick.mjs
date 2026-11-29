import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
async function run(label, w, th, setup) {
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.setRequestInterception(true);
 p.on('request', r => { const u = r.url(); if (u.includes('workers.dev') || u.includes('script.google')) r.abort(); else if (!u.startsWith('http://localhost')) r.abort(); else r.continue(); });
 await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); localStorage.setItem('engezny.favs.v1', JSON.stringify([165, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20])); });
 await p.setViewport({ width: w, height: 800, deviceScaleFactor: 2 }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1800);
 await p.click('.eg-wel-go').catch(() => {}); await sleep(500); await p.click('.eg-pf-pop .eg-link').catch(() => {}); await sleep(400);
 if (th === 'night') await p.evaluate(() => document.querySelectorAll('[data-theme]').forEach(e => e.setAttribute('data-theme', 'night')));
 await setup(p); await sleep(1200);
 let n = 0;
 while (!(await p.$('.eg-card .x-alt')) && n++ < 12) { const m = await p.$('.fy-more'); if (m) { await m.click(); await sleep(250); } else break; }
 const b = await p.$('.eg-card .x-alt'); if (!b) { ok(false, label + ': no alt button found'); await cx.close(); return; }
 await b.scrollIntoView(); await sleep(300);
 const hit = await b.evaluate(e => { const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!(t && (t === e || e.contains(t))); });
 ok(hit, label + ': button is the topmost element at its center');
 const id = await b.evaluate(e => e.getAttribute('href')); const pages = (await cx.pages()).length;
 await p.screenshot({ path: `shots/ac-${label}.png` });
 const r = await b.boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await sleep(1000);
 ok((await p.evaluate(() => location.hash)) === id.replace(/^#?/, '#') && (await cx.pages()).length === pages, label + ': URL is ' + id + ' and no new tab');
 ok(await p.$('.x-altpage') !== null, label + ': alternatives page shows');
 await p.goBack(); await sleep(800); ok(!(await p.evaluate(() => location.hash)).startsWith('#/alt/'), label + ': back leaves the alt page');
 ok(errs.length === 0, label + ': no errors'); await cx.close();
}
await run('home-m', 390, 'day', async p => { await p.evaluate(() => { location.hash = '#/'; }); await p.click('.eg-seg button:first-child').catch(() => {}); });
await run('ai-m', 390, 'day', async p => { await p.evaluate(() => { location.hash = '#/cat/ai'; }); });
await run('ai-d-dark', 1100, 'night', async p => { await p.evaluate(() => { location.hash = '#/cat/ai'; }); });
await run('paid-d', 1100, 'day', async p => { await p.evaluate(() => { location.hash = '#/cat/paid'; }); });
await run('search-m', 390, 'day', async p => { await p.evaluate(() => { location.hash = '#/cat/ai'; }); await sleep(800); const i = await p.$('.eg-search input'); if (i) await i.type('chat'); });
await run('favs-m', 390, 'night', async p => { await p.evaluate(() => { location.hash = '#/favs'; }); });
console.log(fail ? 'FAILED ' + fail : 'all passed'); srv.close?.(); await br.close(); process.exit(0);
