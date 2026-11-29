import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
const p = await br.newPage(); const errs = [], bad = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 120))); p.on('response', r => r.status() >= 400 && bad.push(r.status() + ' ' + r.url()));
await p.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true });
await p.goto('https://engezny-admin.pages.dev/', { waitUntil: 'load' }); await sleep(2000);
console.log('title', await p.title(), '| overflow', await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), '| inputs', await p.evaluate(() => [...document.querySelectorAll('input')].map(i => i.type).join(',')));
await p.screenshot({ path: 'shots/sanity-admin-390.png' }); console.log('errs', errs, 'bad', bad);
const r = await p.evaluate(async () => { const o = await (await fetch('https://engezny-api.youssefarfan23.workers.dev/api/ping')).json(); const c = await (await fetch('/catalog.json')).json(); return { ping: o, catKeys: Object.keys(c), n: Array.isArray(c) ? c.length : (c.tools || []).length }; }); console.log(JSON.stringify(r));
await br.close(); process.exit(0);
