import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const p = await (await br.createBrowserContext()).newPage(); await p.setViewport({ width: 1280, height: 900 });
await p.goto('https://engezny.pages.dev/', { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1500));
console.log(await p.evaluate(() => [...document.querySelectorAll('.eg-bg, .eg-bg *')].map(e => e.className + ':' + getComputedStyle(e).animationName + ':' + getComputedStyle(e).animationPlayState + ':' + e.getAnimations().length).join('\n')));
console.log(await p.evaluate(() => document.getAnimations().length + ' total anims'));
await br.close();
