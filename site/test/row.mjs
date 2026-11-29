import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
import { start } from './server.mjs'; const srv0 = start();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for (const [n,w,h,th] of [['d-light',1351,700,'day'],['d-dark',1351,700,'night'],['m-light',390,700,'day'],['m-dark',390,700,'night'],['s-light',340,600,'day']]) {
 const cx = await br.createBrowserContext(); const p = await cx.newPage();
 await p.evaluateOnNewDocument((th)=>{Object.defineProperty(navigator,'languages',{get:()=>['ar']}); try{localStorage.setItem('theme',th)}catch{}},th);
 await p.setRequestInterception(true); p.on('request', r=>(r.url().includes('workers.dev')||r.url().includes('script.google')?r.abort():r.continue()));
 await p.setViewport({width:w,height:h,deviceScaleFactor:1}); await p.goto('http://localhost:18080/',{waitUntil:'load'}); await sleep(2500);
 await p.click('.eg-wel-go').catch(()=>{}); await sleep(700); await p.click('.eg-pf-pop .eg-link').catch(()=>{}); await sleep(600);
 if(th==='night') await p.evaluate(()=>{document.querySelectorAll('[data-theme]').forEach(e=>e.setAttribute('data-theme','night'))});
 await sleep(300);
 const el = await p.$('.x-row'); if(!el){console.log(n,'no row');continue;}
 await el.scrollIntoView(); await sleep(300);
 const b = await el.boundingBox(); await p.screenshot({path:`shots/row-${n}.png`,clip:{x:0,y:Math.max(0,b.y-90),width:w,height:b.height+130}});
 console.log(n, JSON.stringify(b)); await cx.close();
}
srv0.close?.(); await br.close(); process.exit(0);
