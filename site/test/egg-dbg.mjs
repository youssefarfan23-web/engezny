import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t));
const p = await br.newPage(); await p.evaluateOnNewDocument(() => localStorage.setItem('engezny.lang.v1', '"ar"'));
await p.setViewport({ width: 1280, height: 800 }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1200); await p.evaluate(() => document.querySelector('.eg-wel-x')?.click()); await sleep(300);
console.log(JSON.stringify(await p.evaluate(() => { for (let y = 300; y < 780; y += 20) for (const x of [4, 8, innerWidth - 4, innerWidth - 8, 20]) { const e = document.elementFromPoint(x, y); if (e && /^(eg-app|eg-shell)/.test(e.className || '') || e === document.body || e?.tagName === 'MAIN') { const out = []; for (let n = e; n && n !== document.documentElement; n = n.parentElement) { const cs = getComputedStyle(n); out.push([n.tagName, String(n.className).slice(0, 20), cs.backgroundColor, cs.backgroundImage.slice(0, 20), cs.boxShadow.slice(0, 15), cs.borderTopWidth, cs.backdropFilter]); } return [x, y, out]; } } })));
for (let i=0;i<5;i++){ await p.mouse.click(4,300); await sleep(150);} await sleep(400);
console.log('bubble:', await p.evaluate(()=>document.querySelector('.eg-egg')?.textContent||'NONE'), await p.evaluate(()=>{const e=document.elementFromPoint(4,300); return [e.className, !!e.closest('a,button,input,select,textarea,label,summary,video,audio,canvas,[role],[tabindex],[contenteditable],.eg-modal,.eg-toast,.eg-egg')]}));
await br.close(); process.exit(0);
