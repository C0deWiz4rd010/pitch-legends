// node crop.mjs <in.png> <out.png> <x> <y> <w> <h> [scale] [...more x y w h in one sheet]
import { chromium } from '@playwright/test'; import { browserArgs } from '../../../../tools/browser-args.mjs';
const [inn, out, s, ...r] = process.argv.slice(2), root = `file:///${process.cwd().replaceAll('\\', '/')}/`, k = +s, boxes = []; for (let i = 0; i < r.length; i += 4) boxes.push(r.slice(i, i + 4).map(Number));
import { writeFileSync, rmSync } from 'node:fs'; const tmp = out + '.html';
writeFileSync(tmp, `<body style="margin:0;display:flex;flex-wrap:wrap;gap:6px;background:#222">${boxes.map(([x, y, w, h]) => `<div style="width:${w * k}px;height:${h * k}px;overflow:hidden;position:relative"><img src="${root}${inn}" style="position:absolute;left:${-x * k}px;top:${-y * k}px;transform-origin:0 0;transform:scale(${k})"></div>`).join('')}`);
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: [...browserArgs, '--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: 1620, height: 400 } }); await p.goto(root + tmp); await p.screenshot({ path: out, fullPage: true }); await b.close(); rmSync(tmp);
