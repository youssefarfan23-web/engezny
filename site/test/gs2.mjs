import puppeteer from 'puppeteer-core';
const host = process.argv[2]; const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); const p = await br.newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await p.goto(host + '/#/prompt', { waitUntil: 'networkidle2' }); await sleep(800); await p.click('#pg-tool'); await sleep(1200);
const r = await p.evaluate(() => { const li = [...document.querySelectorAll('.pg-pop li')]; const g = li.filter(x => /genspark/i.test(x.textContent)); g[0]?.scrollIntoView({ block: 'center' }); return { rows: li.length, gs: g.map(x => x.textContent) }; });
console.log(JSON.stringify(r)); await sleep(1500); await p.screenshot({ path: 'shots/gs-list.png' }); await br.close();
