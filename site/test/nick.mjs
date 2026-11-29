import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
let fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; }; const sleep = (t) => new Promise(r => setTimeout(r, t));
const type = async (p, sel, v) => { await p.$eval(sel, (e) => { e.scrollIntoView({ block: 'center' }); e.focus(); e.select(); }); await p.keyboard.press('Backspace'); await p.type(sel, v); };
const GEN = ['يا بطل', 'يا مبدع', 'يا فنان', 'يا وحش التصميم', 'يا أسطورة', 'يا ملك الألوان', 'يا صانع الجمال', 'يا نجم', 'يا ساحر الخطوط', 'يا عبقري البكسل', 'يا مهندس الإبداع', 'يا كبير'];
const run = async (name, pick, w) => {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
  await p.setViewport({ width: w, height: 900, isMobile: w < 500 }); await p.goto('http://localhost:18080/', { waitUntil: 'networkidle0' }); await sleep(800); await p.click('.eg-wel-go'); await sleep(600);
  if (pick.length) { await p.evaluate((pk) => { document.querySelectorAll('.eg-pf-ghead[aria-expanded=false]').forEach(x => x.click()); }, pick); await sleep(200); await p.evaluate((pk) => { const N = ['مصمم جرافيك', 'مونتير / فيديو إيديتور']; const b = [...document.querySelectorAll('.eg-pf-gcard .eg-pf-chip')]; pk.forEach(i => b.find(x => x.textContent.includes(N[i])).click()); }, pick); await sleep(200); await p.click('.eg-pf-pop .eg-wel-go'); } else await p.click('.eg-pf-pop .eg-link');
  await sleep(700);
  if (w >= 1000) { await p.evaluate(() => [...document.querySelectorAll('.eg-loginbtn')].find((x) => x.offsetParent).click()); }
  else { await p.click('.eg-menu-btn'); await sleep(400); await p.evaluate(() => { const b = [...document.querySelectorAll('.eg-mnav button')].find((x) => /دخول/.test(x.textContent)); b.click(); }); }
  await sleep(500);
  await p.evaluate(() => [...document.querySelectorAll('.eg-alt .eg-link')].find(x => /إنشاء حساب/.test(x.textContent)).click()); await sleep(400);
  await type(p, '#au', name); await sleep(900); await type(p, '#ap', 'Blue-Falcon-2026'); await type(p, '#ap2', 'Blue-Falcon-2026'); await p.click('button[type=submit]');
  await p.waitForSelector('.eg-codes', { timeout: 20000 }); await p.click('.eg-modal .eg-check input'); await p.click('.eg-modal .eg-btn:not(.is-ghost)'); await sleep(1500);
  const g = await p.$eval('.eg-greet p', (e) => e.textContent); if (name === 'NickA' && w === 1280) await p.screenshot({ path: 'shots/nick-designer-1280.png', clip: { x: 0, y: 60, width: 1000, height: 200 } });
  await cx.close(); return g;
};
const G = ['يا ملك البيكسل', 'يا وحش التصميم', 'يا ساحر الألوان', 'يا فنان الجرافيك', 'يا عبقري البكسل', 'يا كبير المصممين'];
const V = ['يا ملك المونتاج', 'يا ساحر الكَتّ', 'يا مايسترو التايم لاين', 'يا وحش المونتاج', 'يا صاحب اللقطة', 'يا سيد الفريمات'];
let g = await run('NickA', [0], 1280); console.log(g); ok('designer greeting uses a designer nickname', G.some(n => g.includes(n)));
g = await run('NickB', [1], 390); console.log(g); ok('video editor greeting uses an editor nickname (mobile)', V.some(n => g.includes(n)));
g = await run('NickC', [0, 1], 1280); console.log(g); ok('two professions: nickname from either list or combo', G.concat(V).some(n => g.includes(n)) || /مصمم ومونتير/.test(g));
g = await run('NickD', [], 1280); console.log(g); ok('no profession: keeps the generic nicknames', GEN.some(n => g.includes(n)));
console.log(fail ? 'FAILED ' + fail : 'nickname checks passed'); await br.close(); srv.close(); process.exit(0);
