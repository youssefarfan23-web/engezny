import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
const p = await br.newPage(); const bad = [];
p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
await p.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true });
await p.goto('https://engezny.pages.dev/', { waitUntil: 'load' }); await sleep(1500); await p.click('.eg-wel-go').catch(() => {}); await sleep(500);
await p.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find(x => /التصنيفات|تصفح كل/.test(x.innerText)); b && b.click(); }); await sleep(700);
console.log(await p.evaluate(() => [...document.querySelectorAll('input')].map(i => i.type + '|' + i.className + '|' + i.placeholder)));
const n = await p.$$eval('.fv-cc', e => e.length);
for (let i = 0; i < n; i++) { const before = bad.length; await p.evaluate((i) => document.querySelectorAll('.fv-cc')[i]?.click(), i); await sleep(500); if (bad.length > before) console.log('cat', i, await p.evaluate(() => document.querySelector('h1')?.innerText), bad.slice(before)); await p.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find(x => /التصنيفات|تصفح كل|الرئيسية/.test(x.innerText)); b && b.click(); }); await sleep(300); if (!(await p.$('.fv-cc'))) { await p.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find(x => /التصنيفات|تصفح كل/.test(x.innerText)); b && b.click(); }); await sleep(400); } }
console.log('total bad', bad.length, [...new Set(bad)].slice(0, 12));
await br.close(); process.exit(0);
