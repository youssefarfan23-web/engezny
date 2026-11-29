import puppeteer from 'puppeteer-core'; import { execSync } from 'node:child_process'; import fs from 'node:fs';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
const p = await br.newPage(); await p.setRequestInterception(true); p.on('request', r => (r.url().includes('/api/hit') ? r.abort() : r.continue()));
await p.evaluateOnNewDocument(() => { window.__egLiveMs = 2500; window.__egIdleMs = 3000; });
await p.goto('https://engezny.pages.dev/#/cat/ai', { waitUntil: 'load' }); await sleep(3000);
await p.evaluate(() => { window.__marker = 1; }); const before = await p.evaluate(() => document.querySelector('script[type=module]')?.src);
console.log('open page build marker set; deploying a new build now');
execSync('node build.mjs >/dev/null && npx wrangler pages deploy dist --project-name engezny --branch main 2>&1 | grep -i "complete"', { stdio: 'inherit', env: process.env });
let t0 = Date.now(), reloaded = false; while (Date.now() - t0 < 45000) { await sleep(1500); try { if (await p.evaluate(() => window.__marker === undefined)) { reloaded = true; break; } } catch { reloaded = true; break; } }
console.log('reloaded by itself:', reloaded, 'after ms', Date.now() - t0, 'hash', await p.evaluate(() => location.hash));
await br.close(); process.exit(0);
