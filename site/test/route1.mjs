import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let pass = 0, fail = 0; const ok = (m, c) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setRequestInterception(true); p.on('request', r => { if (r.url().includes('/api/')) return r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }); r.continue(); });
await p.setViewport({ width: 1280, height: 900 });
const cur = () => p.evaluate(() => ({ h: location.hash, pg: !!document.querySelector('.pg-box'), cats: !!document.querySelector('.eg-cat-head'), grid: !!document.querySelector('.eg-cat-grid,.eg-cats'), auth: !!document.querySelector('.eg-auth,form[autocomplete]') && !document.querySelector('.pg-box'), h1: document.querySelector('main h1')?.textContent?.slice(0, 40) || '', hero: !!document.querySelector('.eg-hero') }));
await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1500); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click());
// prompt page
await p.evaluate(() => document.querySelector('.pg-cta').click()); await sleep(500); let c = await cur(); ok('prompt hash ' + c.h, c.h === '#/prompt' && c.pg);
await p.reload({ waitUntil: 'load' }); await sleep(1500); c = await cur(); ok('prompt survives reload', c.pg && c.h === '#/prompt');
// back
await p.goBack(); await sleep(500); c = await cur(); ok('back goes home', c.hero && !c.pg);
await p.goForward(); await sleep(500); c = await cur(); ok('forward prompt', c.pg);
// direct open of every route
for (const [h, test] of [['#/cats', (c) => !c.pg && !c.hero], ['#/cat/imagegen', (c) => !!c.h1], ['#/favs', (c) => !c.hero && !c.pg], ['#/profs', (c) => !c.hero && !c.pg], ['#/foryou', (c) => !c.hero && !c.pg], ['#/auth/signup', (c) => !c.hero && !c.pg], ['#/auth/login', (c) => !c.hero], ['#/settings/security', (c) => true], ['#/cat/doesnotexist', (c) => !c.hero], ['#/zzz', (c) => c.hero]]) {
  await p.goto('http://localhost:18080/' + h, { waitUntil: 'load' }); await p.reload({ waitUntil: 'load' }); await sleep(1400); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(200); c = await cur();
  const ex = h === '#/zzz' || h === '#/cat/doesnotexist' || h.startsWith('#/settings');
  console.log(h, '->', JSON.stringify(c)); ok(h + ' stays after reload', test(c) && (ex || c.h === h));
}
// real navigation via UI then reload on a category
await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1500); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click());
await p.evaluate(() => document.querySelectorAll('.eg-side ul button')[4]?.click()); await sleep(500); const h1 = await p.evaluate(() => location.hash); await p.reload({ waitUntil: 'load' }); await sleep(1500); c = await cur(); ok('sidebar category survives reload ' + h1, c.h === h1 && !c.hero);
ok('errors ' + errs.join('|'), errs.length === 0); console.log('pass', pass, 'fail', fail); await br.close(); process.exit(0);
