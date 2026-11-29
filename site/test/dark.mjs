import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
const jobs = [['top','#/top','day'],['top','#/top','night'],['alt','#/alt/297','night'],['stacks','#/stacks','night'],['new','#/new','night'],['free','#/cat/ai','night'],['sfav','#/f/ABCDEF','night']];
for (const [n,h,th] of jobs) {
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); await p.setRequestInterception(true);
 p.on('request', r => { const u = r.url(); if (u.includes('/api/top')) r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, ready: false, total: 0, need: 50, top: [] }) }); else if (u.includes('workers.dev') || u.includes('script.google')) r.abort(); else r.continue(); });
 await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
 await p.setViewport({ width: 1100, height: 800, deviceScaleFactor: 1 }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1800);
 await p.click('.eg-wel-go').catch(() => {}); await sleep(600); await p.click('.eg-pf-pop .eg-link').catch(() => {}); await sleep(400);
 if (th === 'night') await p.evaluate(() => document.querySelectorAll('[data-theme]').forEach(e => e.setAttribute('data-theme', 'night')));
 await p.evaluate(h => { location.hash = h; }, h); await sleep(1500); await p.evaluate(() => scrollTo(0, 150)); await sleep(300);
 await p.screenshot({ path: `shots/dk-${n}-${th}.png` }); await cx.close();
}
srv.close?.(); await br.close(); process.exit(0);
