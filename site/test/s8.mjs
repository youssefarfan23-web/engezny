import puppeteer from 'puppeteer-core'; const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const p = await br.newPage(); const e = []; p.on('console', m => /Content Security|Refused/i.test(m.text()) && e.push(m.text().slice(0, 200)));
await p.goto('https://csptest.engezny.pages.dev/', { waitUntil: 'load' });
console.log(await p.evaluate(async () => { try { const r = await fetch(window.ENGEZNY_CONFIG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'ping' }) }); return JSON.stringify(await r.json()); } catch (x) { return 'ERR ' + x.message; } }), e);
await br.close(); process.exit(0);
