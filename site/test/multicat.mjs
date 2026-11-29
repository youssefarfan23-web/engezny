import puppeteer from 'puppeteer-core'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const dist = '/downloads/engezny-site/dist/';
const web = http.createServer((q, s) => { let f = path.join(dist, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) f = dist + 'index.html'; if (f.endsWith('config.js')) { s.end('window.ENGEZNY_CONFIG={API_URL:"https://example.invalid/x"}'); return; } s.setHeader('Content-Type', { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' }[path.extname(f)] || 'application/octet-stream'); s.end(fs.readFileSync(f)); }).listen(18093);
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const EXPECT = JSON.parse(fs.readFileSync('/tmp/expect.json', 'utf8'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok - ' : 'FAIL - ') + m); if (!c) fails++; };
const clickText = (p, sel, txt) => p.evaluate((sel, txt) => { const e = [...document.querySelectorAll(sel)].find(x => x.innerText.includes(txt)); if (e) { e.click(); return true; } return false; }, sel, txt);
async function run(w, shot) {
  const p = await br.newPage(); await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
  await p.setViewport({ width: w, height: 900, isMobile: w < 700, deviceScaleFactor: 1.5 });
  await p.goto('http://localhost:18093/', { waitUntil: 'load' }); await sleep(1200);
  if (await p.$('.eg-wel-go')) await p.click('.eg-wel-go'); await sleep(500);
  await p.evaluate(() => document.querySelector('.eg-mode button')?.click()); await sleep(400);
  // search dedupe
  await p.type('.eg-search input', 'firefly'); await sleep(500);
  let names = await p.$$eval('.eg-card h3, .eg-card .eg-card-name, .eg-card b', els => els.map(e => e.innerText));
  const cardsN = await p.$$eval('.eg-card', e => e.length);
  ok(cardsN >= 1 && new Set(await p.$$eval('.eg-card a[href]', e => e.map(a => a.href))).size === (await p.$$eval('.eg-card a[href]', e => e.length)), `w${w} search "firefly" shows ${cardsN} card(s), no duplicate links`);
  await p.click('.eg-search input', { clickCount: 3 }); await p.keyboard.press('Backspace');
  await p.type('.eg-search input', 'image'); await sleep(500);
  const dup = await p.evaluate(() => { const l = [...document.querySelectorAll('.eg-card a[href]')].map(a => a.href); return l.length - new Set(l).size; });
  ok(dup === 0, `w${w} search "image": no duplicate tools (${dup} dup)`);
  await p.click('.eg-search input', { clickCount: 3 }); await p.keyboard.press('Backspace'); await sleep(300);
  // categories page counts
  await p.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find(x => /التصنيفات|تصفح كل/.test(x.innerText)); b && b.click(); }); await sleep(700);
  const counts = await p.$$eval('.fv-cc', els => els.map(e => ({ t: e.innerText.replace(/\s+/g, ' '), n: +(e.querySelector('.eg-cat-n')?.innerText.match(/\d+/) || [0])[0] })));
  ok(counts.length === 23, `w${w} categories page shows ${counts.length} categories`);
  const sum = counts.reduce((a, c) => a + c.n, 0); ok(sum === EXPECT.links, `w${w} sum of category counts = ${sum} (expected ${EXPECT.links} links)`);
  const aiN = counts.find(c => /AI Tools|الذكاء/.test(c.t))?.n; ok(aiN === EXPECT.cnt.ai, `w${w} AI category count ${aiN} = ${EXPECT.cnt.ai}`);
  // open each of two categories and compare card counts
  for (const [txt, id] of [['توليد الصور', 'imagegen'], ['الذكاء الاصطناعي', 'ai']]) {
    await clickText(p, '.fv-cc', txt); await sleep(700);
    const n = await p.$$eval('.eg-card', e => e.length); const links = await p.$$eval('.eg-card a[href]', e => e.map(a => a.href));
    ok(n === EXPECT.cnt[id] && new Set(links).size === links.length, `w${w} category ${id} page: ${n} cards (expected ${EXPECT.cnt[id]}), unique`);
    if (id === 'imagegen') { const names = await p.$$eval('.eg-card', e => e.map(x => x.innerText)); ok(names.some(t => t.includes('Adobe Firefly')) && names.some(t => t.includes('ChatGPT')) && names.some(t => t.includes('Midjourney')), 'imagegen page includes Firefly (primary), ChatGPT and Midjourney (added)'); 
      await p.evaluate(() => document.querySelector('.eg-card')?.scrollIntoView()); await p.screenshot({ path: `shots/multi-cat-${w}.png` }); }
    await p.evaluate(() => [...document.querySelectorAll('.eg-back')][0]?.click()); await sleep(500);
  }
  // favorites: add Adobe Firefly from imagegen page
  await clickText(p, '.fv-cc', 'توليد الصور'); await sleep(600);
  await p.evaluate(() => { const c = [...document.querySelectorAll('.eg-card')].find(x => x.innerText.includes('Adobe Firefly')); c.querySelector('.eg-fav').click(); }); await sleep(600);
  await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-nav button, .eg-nav a, .eg-side button')].find(x => /المفضلة/.test(x.innerText)); b && b.click(); }); await sleep(800);
  const secs = await p.$$eval('.fv-sec', e => e.map(s => s.innerText.replace(/\s+/g, ' ').slice(0, 60)));
  const total = await p.$eval('.eg-cat-head .eg-count', e => e.innerText).catch(() => '?');
  ok(secs.length === 3, `w${w} favorites: Firefly shows under ${secs.length} sections (imagegen, ai, imageedit); total label "${total}"`);
  ok(/\b1\b|١/.test(total), `w${w} favorites total counts the tool once ("${total}")`);
  if (shot) await p.screenshot({ path: `shots/multi-fav-${w}.png` });
  // unfavorite from one section removes everywhere
  await p.evaluate(() => document.querySelector('.fv-sec .eg-fav')?.click()); await sleep(700);
  const left = await p.$$eval('.fv-sec', e => e.length); ok(left === 0, `w${w} removing it once removes it from all sections (${left} left)`);
  await p.close();
}
await run(390, true); await run(1280, true);
console.log(fails ? 'FAILED ' + fails : 'ALL OK'); await br.close(); web.close(); process.exit(0);
