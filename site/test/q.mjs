import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 700 });
const bad=[]; p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
await p.goto('http://localhost:18080/', { waitUntil: 'networkidle0' }); await new Promise(r => setTimeout(r, 800)); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click());
console.log(bad, await p.evaluate(() => { const l = document.querySelector('.eg-l3'); const r = l.getBoundingClientRect(); const i = document.querySelector('.eg-l3-f'); return [r.x, r.y, r.width, r.height, getComputedStyle(i).backgroundImage, getComputedStyle(i).width, getComputedStyle(l).display, getComputedStyle(document.querySelector('.eg-brand')).flexDirection]; }));
await p.screenshot({ path: 'shots/q.png', clip: { x: 0, y: 0, width: 1280, height: 80 } });
await br.close(); process.exit(0);
