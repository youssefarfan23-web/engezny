import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep=t=>new Promise(r=>setTimeout(r,t));
const p = await br.newPage(); await p.evaluateOnNewDocument(()=>{Object.defineProperty(navigator,'languages',{get:()=>['ar']});}); await p.setViewport({width:390,height:844,deviceScaleFactor:2});
await p.goto('http://localhost:18080/',{waitUntil:'load'}); await sleep(2500); await p.click('.eg-wel-go').catch(()=>{}); await sleep(800); await p.click('.eg-pf-pop .eg-link').catch(()=>{}); await sleep(600);
console.log(await p.evaluate(()=>{const e=document.querySelector('.x-row');const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return JSON.stringify([r.top,r.height,r.width,cs.opacity,cs.display,scrollY, getComputedStyle(e.parentElement).opacity])}));
await p.screenshot({path:'shots/x1-home.png',clip:{x:0,y:0,width:390,height:420}}); await br.close(); srv.close(); process.exit(0);
