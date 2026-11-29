import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
const Q = process.argv.slice(2).length ? process.argv.slice(2) : ['عايز أكبر صورة', 'عندي صوره مش واضحه وعايز اكبرها', 'اكبر صوره بجوده', 'محتاج خط عربي لبوستر', 'ازاله خلفيه من صوره منتج', 'ازالة خلفيه الصوره', 'عايز اعمل لوجو لمحل قهوه', 'عايز اعمل ريلز', 'عايز اترجم نص', 'اوفيس بديل ببلاش'];
const cx = await br.createBrowserContext(); const p = await cx.newPage(); await p.setRequestInterception(true);
p.on('request', r => (r.url().includes('workers.dev') || r.url().includes('script.google') ? r.abort() : r.continue()));
await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
await p.setViewport({ width: 390, height: 800 }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1800);
await p.click('.eg-wel-go').catch(() => {}); await sleep(400); await p.click('.eg-pf-pop .eg-link').catch(() => {}); await sleep(300);
for (const q of Q) {
 await p.evaluate(() => { const t = document.querySelector('#eg-ai-in'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(t, ''); t.dispatchEvent(new Event('input', { bubbles: true })); });
 await p.type('#eg-ai-in', q); await p.keyboard.press('Enter'); await sleep(1100);
 const r = await p.evaluate(() => ({ say: document.querySelector('.eg-ai-say')?.innerText, best: document.querySelector('.eg-ai-best .eg-card-link')?.innerText.trim(), alts: [...document.querySelectorAll('.eg-ai-alts .eg-card-link')].map(a => a.innerText.trim()).slice(0, 5), cant: !!document.querySelector('.eg-empty') }));
 console.log(q, '=>', r.cant ? 'CANT' : r.best, '|', r.alts.join(', '), '|', (r.say || '').slice(0, 60));
}
srv.close?.(); await br.close(); process.exit(0);
