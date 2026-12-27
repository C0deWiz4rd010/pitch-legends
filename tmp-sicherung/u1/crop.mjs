import { chromium } from '@playwright/test';
import { browserArgs } from '../../tools/browser-args.mjs';
import { readFileSync } from 'node:fs';
const [src, out, x, y, w, h, k] = process.argv.slice(2); const b = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });
const p = await b.newPage({ viewport: { width: w * k, height: h * k } }); await p.setContent(`<body style="margin:0;overflow:hidden"><img style="position:absolute;left:${-x * k}px;top:${-y * k}px;zoom:1;transform-origin:0 0;transform:scale(${k})" src="data:image/png;base64,${readFileSync(src).toString('base64')}">`); await p.waitForTimeout(200); await p.screenshot({ path: out }); await b.close();
