import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (n, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + n); if (!c) fail++; };
import fs from 'fs'; const src = fs.readFileSync('src/egg.tsx', 'utf8'); const FALL = [...src.matchAll(/^  '(.*)',$/gm)].map(m => m[1].replace(/ \S+$/, '').slice(0, 14));
for (const mode of ['live', 'blocked']) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('engezny.lang.v1', '"ar"'); } catch (e) {} });
  await p.setViewport({ width: 1280, height: 800, deviceScaleFactor: 2 });
  if (mode === 'blocked') { await p.setRequestInterception(true); p.on('request', r => r.url().includes('/api/love') ? r.abort() : r.continue()); }
  const calls = []; p.on('request', r => { if (r.url().includes('/api/love')) calls.push(Date.now()); });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1200); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(300); await p.evaluate(() => document.querySelector('.eg-pf-pop')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))); await sleep(400);
  const pt = await p.evaluate(() => { for (let y = 300; y < 780; y += 20) for (const x of [4, 8, innerWidth - 4, innerWidth - 8, 20]) { const e = document.elementFromPoint(x, y); if (e && /^(eg-app|eg-shell)/.test(e.className || '') || e === document.body || e?.tagName === 'MAIN') return [x, y]; } return null; });
  const tap = async () => { await p.mouse.click(pt[0], pt[1]); await sleep(120); };
  const t0 = Date.now(); for (let i = 0; i < 5; i++) await tap(); await sleep(300);
  const first = await p.evaluate(() => document.querySelector('.eg-egg')?.textContent || '');
  ok(mode + ' first bubble shown immediately (' + (Date.now() - t0) + 'ms): ' + first, first.length > 8);
  if (mode === 'live') { await sleep(9000); const q = await p.evaluate(() => JSON.parse(localStorage.getItem('engezny.egg.v2') || '{}').q?.ar || []); ok('live AI queue filled: ' + q.length + ' lines', q.length >= 3); console.log('AI-SAMPLE', JSON.stringify(q.slice(0, 8))); }
  const seen = [first]; for (let k = 0; k < 8; k++) { for (let i = 0; i < 3; i++) await tap(); await sleep(250); seen.push(await p.evaluate(() => document.querySelector('.eg-egg')?.textContent || '')); }
  ok(mode + ' 9 bubbles all different: ' + new Set(seen).size, new Set(seen).size === seen.length);
  if (mode === 'live') { const inQ = seen.filter(t => !FALL.some(f => t.includes(f))).length; ok('live: lines from AI shown = ' + inQ + ' of ' + seen.length, inQ >= 3); await p.screenshot({ path: 'shots/egg-ai-live.png' }); }
  else ok('blocked: all fallback lines', seen.every(t => FALL.some(f => t.includes(f))));
  console.log(mode, 'api calls', calls.length, 'errors', errs.length); await cx.close();
}
await br.close(); process.exit(fail ? 1 : 0);
