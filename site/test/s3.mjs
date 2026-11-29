import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
const p = await br.newPage(); await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
await p.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true });
for (const q of ['تحويل', 'chatgpt', 'شات', 'canva', 'كانفا', 'remove background', 'ازالة الخلفية', 'ترجمه', 'pdf to word', 'تصميم لوجو', 'فوتوشوب', 'gpt', 'youtube']) {
  await p.goto('https://engezny.pages.dev/', { waitUntil: 'load' }); await sleep(900); await p.click('.eg-wel-go').catch(() => {}); await sleep(300);
  await p.evaluate(() => [...document.querySelectorAll('.eg-mode button')].find(b => /بحث عادي/.test(b.innerText))?.click()); await sleep(300);
  await p.type('label.eg-search:not(.is-small) input', q, { delay: 5 }); await sleep(600);
  console.log(q, '->', await p.$$eval('.eg-card', e => e.length), (await p.$$eval('.eg-card .eg-card-link', e => e.slice(0, 3).map(x => x.innerText.trim().slice(0, 18)))).join(' | '));
}
await br.close(); process.exit(0);
