import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let pass = 0, fail = 0;
for (const host of ['https://engezny.pages.dev', 'https://engezny.youssefarfan23.workers.dev']) {
  const p = await br.newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  for (const h of ['#/prompt', '#/cats', '#/cat/imagegen', '#/favs', '#/auth/signup']) {
    await p.goto(host + '/' + h, { waitUntil: 'networkidle2' }); await p.reload({ waitUntil: 'networkidle2' }); await sleep(1200);
    const r = await p.evaluate(() => ({ h: location.hash, hero: !!document.querySelector('.eg-hero'), pg: !!document.querySelector('.pg-box') }));
    const okk = r.h === h && !r.hero; okk ? pass++ : fail++; console.log(host.slice(8, 24), h, okk ? 'stays' : 'FAIL ' + JSON.stringify(r));
    if (h === '#/prompt') await p.screenshot({ path: 'shots/live-reload-prompt.png' });
  }
  await p.close();
}
console.log('pass', pass, 'fail', fail); await br.close();
