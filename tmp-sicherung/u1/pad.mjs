import { chromium } from '@playwright/test';
import { browserArgs } from '../../tools/browser-args.mjs';
const b = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
for (const path of ['challenges', 'modes', 'quick', 'controls', 'tutorial']) { await p.goto('http://127.0.0.1:4292/' + path); await p.waitForSelector('h1'); await p.waitForTimeout(300); console.log(path, await p.evaluate(() => { const h = document.querySelector('h1'); const r = h.getBoundingClientRect(); return [r.left, r.top, document.querySelector('main')?.className, getComputedStyle(document.querySelector('main') ?? document.body).padding, document.querySelector('.app-shell,.shell,app-root > div')?.className]; })); }
await b.close();
