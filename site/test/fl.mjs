import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
async function page(ovr, w = 390) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.setRequestInterception(true);
  p.on('request', r => { const u = r.url(); if (u.includes('workers.dev/api/public')) r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(ovr) }); else if (u.includes('workers.dev') || u.includes('script.google.com')) r.abort(); else r.continue(); });
  await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); }); await p.setViewport({ width: w, height: 844, deviceScaleFactor: 2 });
  await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1500); await p.click('.eg-wel-go').catch(() => {}); await sleep(700); await p.click('.eg-pf-pop .eg-link').catch(() => {}); await sleep(500); p.errs = errs; return p;
}
const base = { ok: true, v: 1, tools: [], cats: [], profs: [], content: {} };


const ov = { ...base, content: { freel: { 23: { s: 'limited', ar: 'مجاني بحد رسائل', en: 'Free with message limits', url: 'https://chatgpt.com/pricing', d: '2026-11-29' }, 24: { s: 'unk', ar: '', en: '', url: '' }, 25: { s: 'free', ar: 'x', en: 'x', url: 'javascript:alert(1)' }, 26: 'garbage', 27: { s: 'hack' } } } };
let p = await page(ov); await p.evaluate(() => { location.hash = '#/cat/ai'; }); await sleep(1200); while (await p.$('.fy-more')) { await p.click('.fy-more'); await sleep(200); }
const fl = await p.$$eval('.eg-card', e => e.map(c => ({ n: c.querySelector('.eg-card-link').innerText.trim(), f: c.querySelector('.x-fl')?.innerText.replace(/\s+/g, ' ') || null, href: c.querySelector('.x-fl a')?.href || null })).filter(x => x.f)); console.log(JSON.stringify(fl));
ok(fl.find(x => x.n.startsWith('ChatGPT'))?.f.includes('مجاني بحدود') && fl.find(x => x.n.startsWith('ChatGPT'))?.href === 'https://chatgpt.com/pricing', 'limited line + official link shown');
ok(fl.find(x => x.n.startsWith('Gemini'))?.f.includes('السعر مش مؤكد') && fl.find(x => x.n.startsWith('Claude'))?.f.includes('السعر مش مؤكد'), 'unconfirmed shows the not-sure note');
ok(!fl.some(x => x.href && x.href.startsWith('javascript')), 'non-https link dropped'); ok(fl.length >= 2 && fl.length <= 20, 'garbage entries ignored, count ' + fl.length);
await p.screenshot({ path: 'shots/x4-card.png', clip: { x: 0, y: 300, width: 390, height: 540 } }); ok(p.errs.length === 0, 'no errors'); await p.close();
p = await page(base); await p.evaluate(() => { location.hash = '#/cat/ai'; }); await sleep(900); { const ns = await p.$$eval('.x-fl', e => e.map(x => x.closest('.eg-card').querySelector('.eg-card-link').innerText.trim().split(' ')[0])); console.log(ns.join()); ok(ns.every(n => ['ChatGPT','Upscayl','Claude','ElevenLabs','Midjourney','Canva','Adobe','Figma','Notion','Grammarly','Leonardo','Runway','CapCut','Envato','Buffer','Descript','Perplexity','Ideogram','DaVinci','Photoroom','remove.bg','Gemini','GitHub','Lovable','Kapwing','Pika','Freepik','Magnific','Final','Procreate','VEED','Topaz','Cursor','Miro','Vercel','Clipchamp','Otter','Replit','Semrush','Webflow','Firefly','Shutterstock','QuillBot','Quizlet','Trello','Todoist','Hootsuite','Later','Jasper','Artlist','Epidemic','Copy.ai','Hugging','DeepSeek','Grok','Icons8','Fotor','Flaticon','Pixlr'].includes(n)), 'only seeded tools have a line'); }; await p.close();
p = await page(base); await p.evaluate(() => { location.hash = '#/cat/ai'; }); await sleep(1200); while (await p.$('.fy-more')) { await p.click('.fy-more'); await sleep(200); }
const g = await p.$$eval('.eg-card', e => e.map(c => ({ n: c.querySelector('.eg-card-link').innerText.trim(), cls: c.querySelector('.x-fl')?.className || '', f: c.querySelector('.x-fl')?.innerText.replace(/\s+/g, ' ') || '', a: !!c.querySelector('.x-fl a') })).filter(x => x.cls));
const px = g.find(x => x.n.startsWith('Perplexity')); console.log(JSON.stringify(px));
ok(px && px.cls.includes('x-fl-unk') && px.f.includes('مش مؤكد') && px.f.includes('اللي نعرفه') && px.f.includes('غالبًا') && !px.a, 'unconfirmed tool: dashed note, best-known text marked unconfirmed, no link');
ok(!g.some(x => x.cls.includes('x-fl-unk') && /مجاني فعلًا/.test(x.f)), 'no unconfirmed tool says "actually free"');
await p.screenshot({ path: 'shots/x7-unk.png' }); await p.close();
console.log(fail ? 'FAILED ' + fail : 'all passed'); await br.close(); srv.close(); process.exit(0);
