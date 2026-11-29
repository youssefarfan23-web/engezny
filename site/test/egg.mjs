import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (n, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + n); if (!c) fail++; };
for (const [W, night, lang] of [[390, false, 'ar'], [1280, true, 'en']]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.evaluateOnNewDocument((n, l) => { localStorage.setItem('engezny.lang.v1', JSON.stringify(l)); if (n) localStorage.setItem('engezny.theme.v1', '"night"'); }, night, lang);
  await p.setViewport({ width: W, height: 800, isMobile: W < 700, hasTouch: W < 700, deviceScaleFactor: 2 });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1200); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(300); await p.evaluate(() => document.querySelector('.eg-pf-pop')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))); await sleep(400);
  const tag = `${W}-${night ? 'n' : 'l'}-${lang}`;
  // find an empty point: scan a grid for a spot whose isEmpty logic passes = point where elementFromPoint is body/app/shell/main
  const pt = await p.evaluate(() => { for (let y = 300; y < 780; y += 20) for (const x of [4, 8, innerWidth - 4, innerWidth - 8, 20]) { const e = document.elementFromPoint(x, y); if (e && /^(eg-app|eg-shell)/.test(e.className || '') || e === document.body || e?.tagName === 'MAIN') return [x, y]; } return null; });
  ok(tag + ' empty background point found', !!pt); if (!pt) { await cx.close(); continue; }
  const tap = async (x, y) => { if (W < 700) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); };
  for (let i = 0; i < 4; i++) { await tap(pt[0], pt[1]); await sleep(150); }
  ok(tag + ' 4 taps: no bubble yet', (await p.$('.eg-egg')) === null);
  await tap(pt[0], pt[1]); await sleep(500);
  const txt = await p.evaluate(() => document.querySelector('.eg-egg')?.textContent || '');
  ok(tag + ' 5th tap shows bubble: ' + txt.length, txt.length > 5);
  if (lang === 'ar') ok(tag + ' arabic text', /[\u0600-\u06ff]/.test(txt)); else ok(tag + ' english text', /[a-z]/i.test(txt) && !/[\u0600-\u06ff]/.test(txt));
  if (W === 1280 && lang === 'ar') await p.screenshot({ path: `shots/egg-${tag}.png` }); if (W === 390) await p.screenshot({ path: `shots/egg-${tag}.png` });
  // rotation: collect many lines, no immediate repeats
  const seen = []; for (let k = 0; k < 14; k++) { for (let i = 0; i < 3; i++) { await tap(pt[0], pt[1]); await sleep(80); } await sleep(120); seen.push(await p.evaluate(() => document.querySelector('.eg-egg')?.textContent || '')); }
  let rep = 0; for (let i = 1; i < seen.length; i++) if (seen[i] === seen[i - 1]) rep++;
  ok(tag + ' 14 bubbles, immediate repeats = ' + rep + ', distinct ' + new Set(seen).size, rep === 0 && new Set(seen).size > 5);
  await sleep(3600); ok(tag + ' bubble removed after ~3s', (await p.$('.eg-egg')) === null);
  // taps on a tool card / button / header do not trigger
  for (let i = 0; i < 8; i++) { await p.evaluate(() => { const c = document.querySelector('.eg-card, .eg-hero h1, .eg-brand'); c && c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 })); }); }
  const box = await p.$('.eg-hero h1'); const bb = box && await box.boundingBox();
  if (bb) { for (let i = 0; i < 8; i++) { await tap(bb.x + 10, bb.y + 10); await sleep(60); } ok(tag + ' 8 taps on the headline: no bubble', (await p.$('.eg-egg')) === null); }
  const btn = await p.$('.eg-menu-btn, .eg-theme'); const b2 = btn && await btn.boundingBox();
  ok(tag + ' no errors ' + errs.join('|').slice(0,200), errs.length === 0); await cx.close();
}
await br.close(); process.exit(fail ? 1 : 0);
