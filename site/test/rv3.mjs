import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t));
const WS = [[320,640],[360,740],[375,812],[390,844],[430,932],[768,1024],[1024,768],[1280,800],[1440,900],[1920,1080],[2560,1080],[3440,1440]];
const probe = () => { const vw = innerWidth; const bad = []; const small = []; document.querySelectorAll('body *').forEach(e => { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed') return; const r = e.getBoundingClientRect(); if (!r.width || !r.height) return; if (e.closest('.eg-bg,.eg-fx,[aria-hidden=true] canvas,svg,canvas')) return; if (r.right > vw + 1 || r.left < -1) { if (!e.closest('.eg-chips,.eg-tabs,[data-scroll],ul,.pg-pop')) bad.push((e.className || e.tagName).toString().slice(0, 40) + ' ' + Math.round(r.left) + '-' + Math.round(r.right)); } if (/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && e.type !== 'hidden' && e.type !== 'file' && matchMedia('(pointer:coarse)').matches === false ? false : /^(BUTTON|A|INPUT|SELECT)$/.test(e.tagName) && e.type !== 'hidden' && e.type !== 'file' && (r.height < 36 || r.width < 36) && r.top < innerHeight * 3) small.push((e.className || e.tagName).toString().slice(0, 30) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }); return { hs: document.documentElement.scrollWidth > vw + 1, sw: document.documentElement.scrollWidth, bad: [...new Set(bad)].slice(0, 6), small: [...new Set(small)].slice(0, 8), cols: (() => { const g = document.querySelector('.eg-grid,.eg-cards'); return g ? getComputedStyle(g).gridTemplateColumns.split(' ').length : 0; })(), main: Math.round((document.querySelector('.eg-main,main,.eg-page')?.getBoundingClientRect().width) || 0) }; };
for (const [W, H] of WS.filter(x => (process.argv[2] || '').split(',').includes(String(x[0])))) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => { if (r.url().includes('/api/')) return r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' }); r.continue(); });
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('engezny.lang.v1', '"ar"'); } catch (e) {} });
  await p.setViewport({ width: W, height: H, isMobile: W < 700, hasTouch: W < 1000 });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1800); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(300);
  const out = { W, home: await p.evaluate(probe) };
  await p.screenshot({ path: `shots/rv/b-home-${W}.png` });
  await p.evaluate(() => window.scrollTo(0, 1400)); await sleep(400); out.home2 = await p.evaluate(probe); await p.screenshot({ path: `shots/rv/b-home-scroll-${W}.png` });
  await p.evaluate(() => window.scrollTo(0, 0)); await p.evaluate(() => document.querySelector('.pg-cta')?.click()); await sleep(600); out.prompt = await p.evaluate(probe); await p.screenshot({ path: `shots/rv/b-prompt-${W}.png` });
  for (const r of ['auth/login','profs','foryou','settings/profile','settings/appearance']) { await p.evaluate((r) => { location.hash = '#/' + r; }, r); await sleep(700); out[r] = await p.evaluate(probe); await p.screenshot({ path: `shots/rv/b-${r.replace('/', '-')}-${W}.png` }); }
  out.errs = errs; console.log(JSON.stringify(out)); await cx.close();
}
await br.close(); process.exit(0);
