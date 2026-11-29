import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t));
await Promise.all([1280, 390].map(async (W) => {
  const cx = await br.createBrowserContext(); const p = await cx.newPage();
  await p.evaluateOnNewDocument(() => Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }));
  await p.setViewport({ width: W, height: 900, isMobile: W < 700 });
  await p.goto('https://engezny.pages.dev/', { waitUntil: 'load' }); await sleep(1500);
  const out = [];
  for (let i = 0; i < 14; i++) { out.push(await p.evaluate(() => [getComputedStyle(document.querySelector('.eg-aur.a1')).transform + ' | ' + getComputedStyle(document.querySelector('.eg-shape.sh1')).transform, 0, document.querySelector('.eg-bg').hasAttribute('data-idle'), (document.querySelector('canvas')||{}).width])); await sleep(5000); }
  console.log(W, 'seconds 0..65, distinct aurora+shape transforms', new Set(out.map(x => x[0])).size, '/14; idleAttr ever', out.some(x => x[2]));
  console.log(W, 'first', out[0][0], '| t=55s', out[11][0], '| t=65s', out[13][0], '| last two differ', out[12][0] !== out[13][0]);
  await cx.close(); }));
await br.close(); process.exit(0);
