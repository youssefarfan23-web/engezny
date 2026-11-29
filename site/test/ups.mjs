import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
for (const [th, w] of [['day', 390], ['night', 390]]) {
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); await p.setRequestInterception(true);
 p.on('request', r => (r.url().includes('workers.dev') || r.url().includes('script.google') ? r.abort() : r.continue()));
 await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
 await p.setViewport({ width: w, height: 800, deviceScaleFactor: 2 }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1800);
 await p.click('.eg-wel-go').catch(() => {}); await sleep(500); await p.click('.eg-pf-pop .eg-link').catch(() => {}); await sleep(300);
 if (th === 'night') await p.evaluate(() => document.querySelectorAll('[data-theme]').forEach(e => e.setAttribute('data-theme', 'night')));
 await p.evaluate(() => { location.hash = '#/cat/upscale'; }); await sleep(1200);
 let n = 0; let card; while (!(card = await p.evaluateHandle(() => [...document.querySelectorAll('.eg-card')].find(c => c.querySelector('.eg-card-link')?.innerText.trim().startsWith('Upscayl')) || null)).asElement() && n++ < 10) { const m = await p.$('.fy-more'); if (!m) break; await m.click(); await sleep(250); }
 const el = card.asElement(); if (!el) { console.log('card not found'); continue; }
 await el.scrollIntoView(); await sleep(400);
 console.log(th, await p.evaluate(e => [e.querySelector('.eg-badge')?.innerText, e.querySelector('.eg-logo')?.src.slice(0, 30), e.querySelector('.x-fl')?.innerText].join(' | '), el));
 await el.screenshot({ path: `shots/ups-${th}.png` }); await cx.close();
}
srv.close?.(); await br.close(); process.exit(0);
