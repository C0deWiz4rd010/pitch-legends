// node multi.mjs <out.png> <height> <img>...   pictures side by side on a town colour
import { chromium } from '@playwright/test'; import { browserArgs } from '../../../../tools/browser-args.mjs'; import { writeFileSync, rmSync } from 'node:fs';
const [out, h, ...r] = process.argv.slice(2), root = `file:///${process.cwd().replaceAll('\\', '/')}/`, tmp = out + '.html';
writeFileSync(tmp, `<body style="margin:0;display:flex;flex-wrap:wrap;gap:6px;background:#86745e">${r.map((f) => `<img src="${root}${f}" style="height:${h}px">`).join('')}`);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: [...browserArgs, '--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: 1620, height: 400 } }); await p.goto(root + tmp); await p.screenshot({ path: out, fullPage: true }); await b.close(); rmSync(tmp);
