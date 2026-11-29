import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
for (const [th, w] of [['night',1100],['night',390],['day',1100]]) {
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); await p.setRequestInterception(true);
 p.on('request', r => { const u = r.url(); if (u.includes('/api/share')) r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify({ ok: true, code: 'k7mq2xzp' }) }); else if (u.includes('workers.dev') || u.includes('script.google')) r.abort(); else r.continue(); });
 await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); localStorage.setItem('engezny.favs.v1', JSON.stringify([23, 25, 57])); Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); });
 await p.setViewport({ width: w, height: 800, deviceScaleFactor: 2 }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1800);
 await p.click('.eg-wel-go').catch(() => {}); await sleep(600); await p.click('.eg-pf-pop .eg-link').catch(() => {}); await sleep(400);
 if (th === 'night') await p.evaluate(() => document.querySelectorAll('[data-theme]').forEach(e => e.setAttribute('data-theme', 'night')));
 await p.evaluate(() => { location.hash = '#/favs'; }); await sleep(1200); await p.click('.x-share'); await sleep(1500);
 console.log(await p.evaluate(() => [location.hash, document.querySelector('.x-share')?.innerText, document.querySelector('.x-sh-note')?.innerText].join('~'))); const c = await p.$eval('.x-sh-note input', e => { const s = getComputedStyle(e); return [e.value, s.color, s.backgroundColor].join(' | '); }); console.log(th, w, c);
 const el = await p.$('.x-sh-note'); await el.scrollIntoView(); await sleep(300); const b = await el.boundingBox();
 await p.screenshot({ path: `shots/sh-${th}-${w}.png`, clip: { x: 0, y: Math.max(0, b.y - 60), width: w, height: b.height + 100 } }); await cx.close();
}
srv.close?.(); await br.close(); process.exit(0);
