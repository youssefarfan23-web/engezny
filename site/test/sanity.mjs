import puppeteer from 'puppeteer-core';
const URL = process.argv[2] || 'https://engezny.pages.dev/';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = [], bad = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 150)); });
p.on('response', r => { if (r.status() >= 400 && r.url().startsWith(new URL0(URL).origin)) bad.push(r.status() + ' ' + r.url()); });
function URL0(u) { return new globalThis.URL(u); }
await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
await p.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await p.goto(URL, { waitUntil: 'load' }); await sleep(1500);
ok((await p.evaluate(() => document.documentElement.dir)) === 'rtl', 'html dir=rtl, lang=' + await p.evaluate(() => document.documentElement.lang));
await p.click('.eg-wel-go').catch(() => {}); await sleep(600);
console.log('perf tier:', await p.evaluate(() => document.documentElement.dataset.perf + '/' + document.documentElement.dataset.perfWhy));
ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal overflow home');
// categories
await p.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find(x => /التصنيفات|تصفح كل/.test(x.innerText)); b && b.click(); }); await sleep(700);
const nc = await p.$$eval('.fv-cc', e => e.length); ok(nc >= 20, `categories listed: ${nc}`);
let empty = [], tot = 0;
for (let i = 0; i < nc; i++) {
  await p.evaluate((i) => document.querySelectorAll('.fv-cc')[i]?.click(), i); await sleep(450);
  const r = await p.evaluate(() => ({ cards: document.querySelectorAll('.eg-card').length, title: document.querySelector('h1')?.innerText.slice(0, 30), ov: document.documentElement.scrollWidth > innerWidth + 1, links: [...document.querySelectorAll('.eg-card-link')].every(a => /^https?:\/\//.test(a.href)) }));
  tot += r.cards; if (!r.cards) empty.push(i + ':' + r.title); if (r.ov) bad.push('overflow in cat ' + r.title); if (!r.links) bad.push('bad href cat ' + r.title);
  await p.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find(x => /التصنيفات|تصفح كل|رجوع|الرئيسية/.test(x.innerText)); b && b.click(); }); await sleep(350);
  if (!(await p.$('.fv-cc'))) { await p.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find(x => /التصنيفات|تصفح كل/.test(x.innerText)); b && b.click(); }); await sleep(500); }
}
ok(empty.length === 0, `every category shows tools (empty: ${empty.join(',') || 'none'}; cards seen ${tot})`);
// search
await p.evaluate(() => window.scrollTo(0, 0));
const sq = async (q) => { await p.evaluate(() => { const i = null; }); const sel = 'label.eg-search:not(.is-small) input'; await p.click(sel, { clickCount: 3 }).catch(() => {}); await p.keyboard.press('Backspace'); await p.type(sel, q, { delay: 10 }); await sleep(700); return p.evaluate(() => document.querySelectorAll('.eg-card').length); };
await p.goto(URL, { waitUntil: 'load' }); await sleep(1200); await p.click('.eg-wel-go').catch(() => {}); await sleep(500); await p.evaluate(() => [...document.querySelectorAll('.eg-mode button')].find(b => /بحث عادي/.test(b.innerText))?.click()); await sleep(400);
for (const q of ['pdf', 'photoshp', 'تحويل', 'chatgpt', 'xqzvw9']) { const n = await sq(q); console.log(`search "${q}" -> ${n}`); if (q === 'xqzvw9') ok(n === 0, 'nonsense gives 0'); else ok(n > 0, `search "${q}" finds tools`); }
await p.screenshot({ path: 'shots/sanity-search-390.png' });
await p.evaluate(() => { const i = document.querySelector('label.eg-search:not(.is-small) input'); i.focus(); }); await p.keyboard.down('Control'); await p.keyboard.press('KeyA'); await p.keyboard.up('Control'); await p.keyboard.press('Backspace'); await sleep(500);
// favorites: heart first card, open favorites page
const f0 = await p.evaluate(() => { const h = document.querySelector('.eg-card .eg-fav'); h && h.click(); return !!h; }); await sleep(500);
await p.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find(x => /المفضلة/.test(x.innerText)); b && b.click(); }); await sleep(800);
ok(f0 && (await p.$$eval('.eg-card', e => e.length)) >= 1, 'favorite saved and shown on favorites page');
await p.evaluate(() => document.querySelector('.eg-card .eg-fav')?.click()); await sleep(400);
// live prompt counter endpoint (no AI)
const pl = await p.evaluate(async () => { const r = await fetch('https://engezny-api.youssefarfan23.workers.dev/api/prompt-left'); return { s: r.status, j: await r.json().catch(() => null) }; });
ok(pl.s === 200 && pl.j && pl.j.ok && typeof pl.j.left === 'number', 'live /api/prompt-left ' + JSON.stringify(pl.j));
// english / ltr
const p2 = await cx.newPage(); await p2.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['en'] }); localStorage.clear(); });
await p2.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true }); await p2.goto(URL, { waitUntil: 'load' }); await sleep(1500);
ok((await p2.evaluate(() => document.documentElement.dir)) === 'ltr', 'english: dir=ltr');
ok(await p2.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'english: no overflow');
await p2.screenshot({ path: 'shots/sanity-en-390.png' });
ok(errs.length === 0, 'no console/page errors ' + [...new Set(errs)].slice(0, 12).join(' | '));
ok(bad.length === 0, 'no 4xx on own origin / overflow: ' + bad.slice(0, 5).join(' | '));
console.log(fail ? 'FAILED ' + fail : 'all passed'); await br.close(); process.exit(0);
