import puppeteer from 'puppeteer-core'; import { start } from './server.mjs';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const p = await br.newPage(); await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); });
await p.setViewport({ width: 390, height: 900, isMobile: true, hasTouch: true }); await p.goto('http://localhost:18080/', { waitUntil: 'networkidle0' }); await new Promise(r=>setTimeout(r,800));
await p.click('.eg-wel-go'); await p.click('.eg-menu-btn'); await new Promise(r=>setTimeout(r,300)); await p.evaluate(()=>[...document.querySelectorAll('.eg-mnav button')].find(b=>/دخول/.test(b.textContent)).click()); await new Promise(r=>setTimeout(r,400));
await p.type('#ap','secret123'); await p.screenshot({ path: 'shots/login-390.png' });
await p.setViewport({ width: 1280, height: 800 }); await p.reload({waitUntil:'networkidle0'}); await new Promise(r=>setTimeout(r,800)); await p.screenshot({ path: 'shots/home-guest-1280.png' });
await br.close(); srv.close(); process.exit(0);
