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

p = await page(base);
ok(await p.evaluate(() => { location.hash = '#/'; return true; }), 'home'); await sleep(800);
const btns = await p.$$eval('.x-row button', e => e.map(b => b.innerText.replace(/\s+/g, ' ').trim())); console.log(btns.join(' | '));
ok(btns.length === 3 && btns[0].includes('ستاكات'), 'home row has the stacks button + new');
await p.screenshot({ path: 'shots/x3-home.png', clip: { x: 0, y: 0, width: 390, height: 420 } });
await p.click('.x-row button'); await sleep(900); ok((await p.evaluate(() => location.hash)) === '#/stacks', 'button opens #/stacks');
const ns = await p.$$eval('.x-stk', e => e.length); ok(ns === 5, '5 built-in stacks listed: ' + ns);
await p.screenshot({ path: 'shots/x3-list.png', clip: { x: 0, y: 0, width: 390, height: 844 } });
await p.click('.x-stk'); await sleep(900); ok((await p.evaluate(() => location.hash)) === '#/stack/reel', 'opens stack');
const steps = await p.$$eval('.x-steps > li', e => e.map(l => l.querySelectorAll('.eg-card').length)); console.log(JSON.stringify(steps)); ok(steps.length === 5 && steps.every(n => n > 0), 'five steps each with real tool cards');
await p.screenshot({ path: 'shots/x3-stack.png', clip: { x: 0, y: 0, width: 390, height: 844 } });
ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no overflow');
ok(p.errs.length === 0, 'no errors'); await p.close();
p = await page({ ...base, content: { stacks: [{ id: 'a', ar: 'ستاكي', en: 'Mine', steps: [{ ar: 'واحد', en: 'One', tools: [23, 999999] }] }, { id: 'bad' }, null, 5] } });
await p.evaluate(() => { location.hash = '#/stacks'; }); await sleep(800);
ok(await p.$$eval('.x-stk', e => e.length) === 1, 'admin list replaces built-ins, bad entries ignored');
await p.evaluate(() => { location.hash = '#/stack/a'; }); await sleep(700); ok(await p.$$eval('.x-steps .eg-card', e => e.length) === 1, 'unknown tool id dropped'); ok(p.errs.length === 0, 'no errors'); await p.close();
p = await page({ ...base, content: { stacks: [] } }); await p.evaluate(() => { location.hash = '#/'; }); await sleep(700);
ok(!(await p.$$eval('.x-row button', e => e.map(b => b.innerText)).then(a => a.some(t => t.includes('ستاكات')))), 'empty admin list hides the button'); await p.evaluate(() => { location.hash = '#/stack/zzz'; }); await sleep(600); ok(p.errs.length === 0, 'unknown stack safe'); await p.close();
p = await page(base); await p.evaluate(() => { location.hash = '#/stack/reel'; }); await sleep(600);
console.log(fail ? 'FAILED ' + fail : 'all passed'); await br.close(); srv.close(); process.exit(0);
