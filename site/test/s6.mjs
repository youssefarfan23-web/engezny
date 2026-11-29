import puppeteer from 'puppeteer-core';
const U = process.argv[2]; const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
const p = await br.newPage(); const errs = []; p.on('pageerror', e => errs.push('PE ' + e.message)); p.on('console', m => m.type() !== 'log' && errs.push(m.text().slice(0, 250)));
await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
await p.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true });
await p.goto(U, { waitUntil: 'load' }); await sleep(1500); await p.click('.eg-wel-go').catch(() => {}); await sleep(400);
await p.click('.eg-b-prompt').catch(e => console.log('no prompt btn')); await sleep(1500);
console.log('inputs', await p.evaluate(() => [...document.querySelectorAll('input[type=file]')].map(i => i.accept)));
const fi = await p.$$('input[type=file]');
for (const f of ['/tmp/t.png', '/tmp/t.pdf']) { for (const h of fi) { try { await h.uploadFile(f); } catch {} } await sleep(2500); }
console.log('chips', await p.evaluate(() => [...document.querySelectorAll('[class*=att], [class*=chip]')].map(e => e.innerText.slice(0, 40)).filter(Boolean).slice(0, 6)));
console.log('counter', await p.evaluate(() => document.querySelector('.pg-q-n')?.innerText));
console.log('MSGS', [...new Set(errs)]);
await br.close(); process.exit(0);
