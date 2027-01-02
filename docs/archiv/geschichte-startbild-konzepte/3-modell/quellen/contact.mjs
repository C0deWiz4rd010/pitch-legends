// node contact.mjs out.png width file...   pictures side by side, for looking
import { chromium } from '@playwright/test'; import { browserArgs } from '../../../../tools/browser-args.mjs';
const [out, w, ...files] = process.argv.slice(2), root = `file:///${process.cwd().replaceAll('\\', '/')}/`;
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: [...browserArgs, '--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: 1600, height: 900 } });
const { writeFile } = await import('node:fs/promises'); await writeFile('tmp/d/konzepte/modell/tex/c.html', `<body style="margin:8px;background:#708090;display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start">${files.map((f) => `<img src="${root}${f}" style="width:${w}px">`).join('')}`);
await p.goto(root + 'tmp/d/konzepte/modell/tex/c.html'); await p.screenshot({ path: out, fullPage: true }); await b.close();
