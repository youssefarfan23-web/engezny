import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const H = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
const freel = { 23: { s: 'limited', ar: 'فيه خطة Free والخطط الأعلى مدفوعة.', en: 'Free plan, higher plans paid.', url: 'https://chatgpt.com/pricing', d: '2026-11-29', cha: 'خطة Go بقت مدفوعة (مثال لتجربة الشكل)', che: 'Sample notice', chd: '2026-11-28' } };
for (const th of ['day', 'night']) {
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); await p.setRequestInterception(true);
 p.on('request', r => { const u = r.url(); if (u.includes('workers.dev/api/public')) r.respond({ status: 200, headers: H, body: JSON.stringify({ ok: true, v: 1, tools: [], cats: [], profs: [], content: { freel } }) }); else if (u.includes('workers.dev') || u.includes('script.google')) r.abort(); else r.continue(); });
 await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
 await p.setViewport({ width: 390, height: 800, deviceScaleFactor: 2 }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1800);
 await p.click('.eg-wel-go').catch(() => {}); await sleep(500); await p.click('.eg-pf-pop .eg-link').catch(() => {}); await sleep(300);
 if (th === 'night') await p.evaluate(() => document.querySelectorAll('[data-theme]').forEach(e => e.setAttribute('data-theme', 'night')));
 await p.evaluate(() => { location.hash = '#/cat/ai'; }); await sleep(1200);
 const info = await p.evaluate(() => { const cs = [...document.querySelectorAll('.eg-card')]; const f = n => cs.find(c => c.querySelector('.eg-card-link')?.innerText.trim().startsWith(n)); const g = f('ChatGPT'), b = f('Bing'); return { chat: g?.innerText.replace(/\n/g, ' | '), bing: b?.querySelector('.x-rv')?.innerText, chg: !!g?.querySelector('.x-chg'), ok: g?.querySelector('.x-ok')?.innerText }; });
 console.log(th, JSON.stringify(info)); if (th === 'day') { ok(info.chg, 'price-change notice shown'); ok(/اتأكدنا/.test(info.ok || ''), 'badge says اتأكدنا + date'); ok(info.bing === 'لسه ما اتراجعش', 'tool without a check says not reviewed yet'); }
 for (const [n, nm] of [['chat', 'ChatGPT'], ['bing', 'Bing']]) { const h = await p.evaluateHandle(nm => [...document.querySelectorAll('.eg-card')].find(c => c.querySelector('.eg-card-link')?.innerText.trim().startsWith(nm)), nm); await h.asElement().scrollIntoView(); await sleep(300); await h.asElement().screenshot({ path: `shots/s2-${n}-${th}.png` }); }
 await cx.close();
}
console.log(fail ? 'FAILED' : 'all passed'); srv.close?.(); await br.close(); process.exit(0);
