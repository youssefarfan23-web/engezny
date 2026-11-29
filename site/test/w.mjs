import puppeteer from 'puppeteer-core'; import { start } from '/downloads/engezny-site/test/server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const p = await br.newPage(); await p.setViewport({ width: 768, height: 700 });
await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await new Promise(r=>setTimeout(r,1200));
console.log(JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.eg-tools > *, .eg-tools .eg-links > *')].map(c => [c.tagName+'.'+String(c.className).slice(0,20), Math.round(c.getBoundingClientRect().width)]))));
console.log(await p.evaluate(()=>{const l=document.querySelector('.eg-logo3d,.eg-logo');return l?l.getBoundingClientRect().width:'none'}));
await br.close(); process.exit(0);
