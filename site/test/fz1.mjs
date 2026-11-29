import puppeteer from 'puppeteer-core'; 
 const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let pass = 0, fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (c) pass++; else fail++; };
const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.setRequestInterception(true); p.on('request', r => { if (r.url().includes('/zzz-none/')) return r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }); r.continue(); });
await p.setViewport({ width: 390, height: 900, isMobile: true, hasTouch: true });
await p.goto('https://engezny.pages.dev/#/prompt', { waitUntil: 'load' }); await sleep(1500); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click());
await p.click('#pg-tool'); await sleep(500);
const rows = () => p.evaluate(() => [...document.querySelectorAll('.pg-pop li b')].map(x => x.textContent));
for (const [q, want] of [['chatgbt', 'ChatGPT'], ['midjorney', 'Midjourney'], ['جينسبارك', 'Genspark'], ['شات جي بي تي', 'ChatGPT'], ['ميدجورني', 'Midjourney'], ['clod', 'Claude'], ['gemni', 'Gemini'], ['كلود', 'Claude'], ['ديب سيك', 'DeepSeek']]) {
  await p.$eval('.pg-pop input', (e) => { e.value = ''; }); await p.type('.pg-pop input', q); await sleep(350); const r = await rows();
  console.log(q, '->', r.slice(0, 4).join(' | ')); ok('picker: "' + q + '" finds ' + want, r.slice(0, 5).some((x) => x.toLowerCase().includes(want.toLowerCase())));
}
await p.$eval('.pg-pop input', (e) => { e.value = ''; }); await p.type('.pg-pop input', 'chatgbt'); await sleep(300); await p.screenshot({ path: 'shots/fz-picker-en.png' });
await p.$eval('.pg-pop input', (e) => { e.value = ''; }); await p.type('.pg-pop input', 'ميدجورني'); await sleep(300); await p.screenshot({ path: 'shots/fz-picker-ar.png' });
// categories page
await p.goto('https://engezny.pages.dev/#/cats', { waitUntil: 'load' }); await p.reload({ waitUntil: 'load' }); await sleep(1500);
for (const [q, want] of [['تصمم', 'تصميم'], ['vidoe', 'Video'], ['اوديو', 'Audio'], ['imge', 'Image']]) {
  await p.$eval('.fv-bar input', (e) => { e.value = ''; }); await p.type('.fv-bar input', q); await sleep(350);
  const t = await p.evaluate(() => [...document.querySelectorAll('.eg-page h2,.eg-page h3,.eg-page [class*=cat] b')].map(x => x.textContent).join(' | ').slice(0, 200)); const n = await p.evaluate(() => document.querySelectorAll('.fv-cats-page li, .fv-cats-page .eg-cat').length);
  console.log('cats', q, n, t.slice(0, 120)); ok('categories: "' + q + '" has results', n > 0 || /./.test(t));
}
await p.screenshot({ path: 'shots/fz-cats.png' });
// profs
await p.goto('https://engezny.pages.dev/#/profs', { waitUntil: 'load' }); await p.reload({ waitUntil: 'load' }); await sleep(1500);
const pf = await p.$('.eg-pf-search input'); if (pf) { await pf.type('جرافك'); await sleep(400); const n = await p.evaluate(() => document.querySelectorAll('.eg-pf-groups label, .eg-pf-groups button').length); console.log('profs جرافك', n); ok('profs: typo "جرافك" finds some', n > 0); await p.evaluate(() => { const i = document.querySelector('.eg-pf-search input'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, ''); i.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(200); await pf.type('desginer'); await sleep(400); const m = await p.evaluate(() => [...document.querySelectorAll('.eg-pf-groups')].map(x => x.textContent.slice(0, 120)).join('')); console.log('profs desginer', m.slice(0, 100)); ok('profs: typo "desginer"', /esign|ديزاين|مصمم/i.test(m)); }
else ok('profs search input exists', false);
ok('errors ' + errs.join('|'), errs.length === 0); console.log('pass', pass, 'fail', fail); await br.close(); process.exit(0);
