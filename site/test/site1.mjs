import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const CONF = { settings: { nameAr: 'اسم تجريبي', title: 'عنوان تجريبي', desc: 'وصف تجريبي للتأكد', themeColor: '#112233', ogImage: 'https://example.com/x.jpg', social: { whatsapp: '+201000000000', facebook: 'https://facebook.com/x', x: 'javascript:alert(1)' }, contact: { email: 'a@b.co', phone: '0100' } },
 hf: { header: { sticky: true, hide: ['favs'], links: [{ ar: 'مدونة', en: 'Blog', url: 'https://example.com/blog', mobile: true, desktop: true }, { ar: 'شر', en: 'Bad', url: 'javascript:alert(1)' }] }, footer: { show: true, textAr: 'نص الفوتر', copyright: '© تجربة', showSocial: true, links: [{ ar: 'سياسة', en: 'Policy', url: '/privacy' }] } },
 design: { primary: '#d9468f', radius: 4, width: 1100, font: 'Cairo' }, home: { order: ['top', 'fresh'], hidden: ['cta'] }, banner: { on: true, textAr: 'إعلان تجريبي', btnAr: 'زور', url: 'https://example.com', color: '#0a7', textColor: '#fff', dismissible: true } };
async function run(conf, W, fn, shot) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); await p.setRequestInterception(true);
  p.on('request', async (r) => { if (r.url().includes('/api/public')) { let j; try { const real = { ok: true, v: 1, tools: [], cats: [], profs: [], content: conf ? { site: conf } : {} }; j = real; } catch {} return r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(j) }); } if (r.url().includes('/api/hit')) return r.respond({ status: 200, body: '{}' }); r.continue(); });
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('engezny.lang.v1', '"ar"'); } catch (e) {} });
  await p.setViewport({ width: W, height: 800, isMobile: W < 700 });
  await p.goto('http://localhost:18080/' , { waitUntil: 'load' }); await sleep(1800); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(300);
  await fn(p); if (shot) await p.screenshot({ path: shot }); await cx.close(); }
await run(CONF, 1280, async (p) => {
  const r = await p.evaluate(() => ({ title: document.title, desc: document.querySelector('meta[name=description]')?.content, theme: document.querySelector('meta[name=theme-color]')?.content, og: document.querySelector('meta[property="og:image"]')?.content,
    hdr: [...document.querySelectorAll('.eg-xlink')].map(a => a.textContent + '|' + a.getAttribute('href')), favHidden: getComputedStyle(document.querySelector('.eg-links > button:nth-child(4)')).display, foot: document.querySelector('.eg-foot')?.innerText || '', footLinks: [...document.querySelectorAll('.eg-foot a')].map(a => a.getAttribute('href')),
    banner: document.getElementById('eg-banner')?.innerText || '', bannerBg: document.getElementById('eg-banner') && getComputedStyle(document.getElementById('eg-banner')).backgroundColor, js: [...document.querySelectorAll('a')].some(a => /^javascript/i.test(a.getAttribute('href') || '')),
    cta: document.querySelector('.eg-b-cta') ? getComputedStyle(document.querySelector('.eg-b-cta')).display : 'none', order: ['.eg-b-top', '.eg-b-fresh', '.eg-hero'].map(s => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top) : -1 }), w: document.querySelector('.fv-pg') && Math.round(document.querySelector('.fv-pg').getBoundingClientRect().width), prim: getComputedStyle(document.querySelector('.eg-app')).getPropertyValue('--eg-primary') }));
  console.log(JSON.stringify(r));
  ok(r.title === 'عنوان تجريبي', 'title'); ok(r.desc === 'وصف تجريبي للتأكد', 'desc'); ok(r.theme === '#112233', 'theme'); ok(r.og === 'https://example.com/x.jpg', 'og');
  ok(r.hdr.some(x => x.includes('example.com/blog')), 'hdr link'); ok(!r.hdr.some(x => /javascript/.test(x)), 'hdr js blocked'); ok(r.favHidden === 'none', 'fav hidden');
  ok(r.foot.includes('نص الفوتر') && r.foot.includes('© تجربة'), 'footer text'); ok(r.footLinks.includes('/privacy'), 'footer link'); ok(r.footLinks.some(x => x.includes('wa.me')), 'wa link');
  ok(r.banner.includes('إعلان تجريبي'), 'banner'); ok(!r.js, 'no javascript: hrefs'); ok(r.cta === 'none', 'cta hidden');
}, 'shots/site1-desktop.png');
await run(CONF, 390, async (p) => { const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, banner: !!document.getElementById('eg-banner') })); ok(r.sw <= r.cw + 1, 'no h-scroll mobile ' + JSON.stringify(r)); ok(r.banner, 'banner mobile'); }, 'shots/site1-mobile.png');
await run({ settings: { maintenance: { on: true, msgAr: 'صيانة تجريبية' } } }, 800, async (p) => { const t = await p.evaluate(() => document.getElementById('eg-maint')?.innerText || ''); ok(t.includes('صيانة تجريبية'), 'maint overlay'); }, 'shots/site1-maint.png');
await run(null, 1280, async (p) => { const r = await p.evaluate(() => ({ t: document.title, b: !!document.getElementById('eg-banner'), m: !!document.getElementById('eg-maint'), x: document.querySelectorAll('.eg-xlink').length })); ok(r.t.includes('إنجزني') && !r.b && !r.m && !r.x, 'default untouched ' + JSON.stringify(r)); });
await run({ prompt: { on: false } }, 1280, async (p) => { await p.keyboard.press('Escape'); await sleep(300); ok(!(await p.$('.pg-cta')), 'prompt off hides shortcut'); }, null);
await run({ prompt: { shortcutTitleAr: 'اختصار مخصص', shortcutDescAr: 'وصف مخصص للاختصار', pageTitleAr: 'عنوان صفحة مخصص', excluded: [24] } }, 1280, async (p) => { await p.keyboard.press('Escape'); await sleep(300);
  const t = await p.$eval('.pg-cta', e => e.innerText); ok(t.includes('اختصار مخصص') && t.includes('وصف مخصص للاختصار'), 'custom shortcut text'); await p.click('.pg-cta'); await sleep(400);
  ok((await p.$eval('.pg h1', e => e.innerText)) === 'عنوان صفحة مخصص', 'custom page title'); await p.click('#pg-tool'); await p.type('.pg-pop input', 'gemini'); await sleep(200);
  const names = await p.$$eval('.pg-pop li b', e => e.map(x => x.textContent)); ok(!names.includes('Gemini'), 'excluded tool hidden from list ' + names.join(',')); }, null);
console.log('pass', pass, 'fail', fail); await br.close(); process.exit(0);
