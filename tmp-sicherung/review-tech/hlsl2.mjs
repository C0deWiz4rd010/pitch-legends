import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 900, height: 800 } });
await page.addInitScript(() => { const link = WebGL2RenderingContext.prototype.linkProgram; window.progs = []; WebGL2RenderingContext.prototype.linkProgram = function (p) { window.progs.push([this, p]); return link.call(this, p); }; });
await page.goto(pathToFileURL(resolve(process.argv[2])).href); await page.waitForFunction(() => window.pilot);
await page.evaluate(() => window.pilot.gallery([{ close: true }], 200));
console.log(await page.evaluate(() => window.progs.map(([gl, p]) => { const log = gl.getProgramInfoLog(p); if (!log) return 'clean'; const ext = gl.getExtension('WEBGL_debug_shaders');
  return log.slice(0, 1500) + '\n' + gl.getAttachedShaders(p).map((s) => { const src = gl.getShaderSource(s); const t = ext.getTranslatedShaderSource(s); return (src ?? '').match(/#define SHADER_NAME \w+|gl_Position[^;]*/g) + ' ' + (src ?? '').length + ' SRC ' + (t ?? '').split('\n').slice(200, 214).join('\n'); }).join('\n#####\n'); }).join('\n======\n')));
await browser.close();

