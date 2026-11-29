import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
for (const u of ['https://engezny.pages.dev/', 'https://engezny.youssefarfan23.workers.dev/']) {
  const p = await br.newPage(); await p.setViewport({ width: 390, height: 800, isMobile: true, deviceScaleFactor: 2 });
  await p.goto(u, { waitUntil: 'load' }); await sleep(1500);
  const a = await p.evaluate(() => ({ wel: !!document.querySelector('.eg-wel'), about: !!document.querySelector('.eg-about') }));
  await p.click('.eg-wel-go'); await sleep(700);
  const b = await p.evaluate(() => ({ about: !!document.querySelector('.eg-about'), ox: document.documentElement.scrollWidth > innerWidth }));
  console.log(u, 'welcome open:', JSON.stringify(a), 'after close:', JSON.stringify(b));
  if (u.includes('pages')) { await p.evaluate(() => document.querySelector('.eg-about')?.scrollIntoView({ block: 'center' })); await sleep(400); await p.screenshot({ path: 'shots/about-live.png' }); }
  await p.close();
}
await br.close();
