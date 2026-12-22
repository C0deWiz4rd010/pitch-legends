// Builds the comparison page of the Blender pilot (tmp/pilot/index.html) and, with --shots, photographs it.
//   node tools/pilot-viewer.mjs [--shots]     (after tools/blender/build_footballer.py wrote footballer-near.glb and footballer-game.glb)
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const dir = 'tmp/pilot';
const base64 = async (path) => JSON.stringify((await readFile(path)).toString('base64'));
const result = await build({
  entryPoints: ['tools/pilot-viewer.ts'], bundle: true, write: false, format: 'iife', platform: 'browser', minify: true, logLevel: 'warning',
  define: { PILOT_NEAR: await base64(`public/assets/figures/footballer-near.glb`), PILOT_GAME: await base64(`public/assets/figures/footballer-game.glb`), PILOT_FAR: await base64(`public/assets/figures/footballer-far.glb`), CLIP_DATA: await base64('public/assets/anim/clips.bin') },
});
const style = 'body{margin:0;overflow:hidden;background:#1b2a2c;color:#eef;font:14px system-ui}canvas{display:block}nav{position:fixed;left:12px;right:12px;bottom:12px;display:flex;flex-wrap:wrap;gap:6px}button{background:#0f1d1f;color:#eef;border:1px solid #3d5b5e;border-radius:6px;padding:8px 12px;font:inherit;cursor:pointer}button:hover{background:#19484a}header{position:fixed;top:12px;left:0;right:0;display:flex;justify-content:space-evenly;font-size:18px;font-weight:600;pointer-events:none}';
await writeFile(`${dir}/index.html`, `<!DOCTYPE html><html lang="de"><meta charset="utf-8"><title>Pilotfigur im Vergleich</title><style>${style}</style><header><span>Heute</span><span>Pilot</span></header><nav></nav><script>${result.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script></html>`);

if (process.argv.includes('--shots')) {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ executablePath: process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE'] ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio'] });
  const page = await browser.newPage({ viewport: { width: 900, height: 800 } });
  page.on('pageerror', (error) => console.error('page error:', error.message));
  page.on('console', (message) => { if (message.type() === 'error') console.error(message.text()); });
  await page.goto(pathToFileURL(resolve(`${dir}/index.html`)).href);
  await page.waitForFunction(() => window.pilot, undefined, { timeout: 30_000 });
  await page.addStyleTag({ content: 'nav,header{display:none!important}' });
  const quarter = Math.PI / 2;
  const sheets = {
    views: [['stand', 0, 'body'], ['stand', -quarter, 'body'], ['stand', 2 * quarter, 'body'], ['stand', quarter / 2, 'body']],
    motion: [['sprint', quarter, 'body'], ['shot', quarter, 'body'], ['strike', quarter / 2, 'body'], ['tackle', quarter, 'body'], ['slide', quarter, 'body'], ['cheer', 0, 'body']],
    detail: [['stand', 0, 'faceNow'], ['stand', 0, 'face'], ['stand', 0, 'hand'], ['stand', 0, 'boots']],
    joints: [['cheer', 0, 'front'], ['cheer', quarter / 2, 'fist'], ['throw', quarter, 'body'], ['dive', 0, 'body'], ['bicycle', quarter, 'body'], ['sprint', quarter / 2, 'hand']],
    game: [['stand', quarter / 2, 'body', 'game'], ['sprint', quarter, 'body', 'game']],
  };
  for (const [name, shots] of Object.entries(sheets)) {
    const images = [];
    for (const [pose, turn, view, level = 'near'] of shots) {
      await page.evaluate((options) => window.pilot.set(options), { pose, turn, view, level });
      images.push((await page.screenshot({ type: 'jpeg', quality: 90 })).toString('base64'));
    }
    const sheet = await browser.newPage({ viewport: { width: shots.length > 4 ? 1500 : shots.length === 2 ? 1200 : 1600, height: 400 } });
    await sheet.setContent(`<style>body{margin:0;background:#111;display:grid;grid-template-columns:repeat(${shots.length > 4 ? 3 : shots.length === 2 ? 2 : 2},1fr);gap:4px}img{width:100%;display:block}</style>${images.map((data) => `<img src="data:image/jpeg;base64,${data}">`).join('')}`);
    await sheet.screenshot({ path: `${dir}/${name}.jpg`, type: 'jpeg', quality: 88, fullPage: true });
    await sheet.close();
  }
  console.log(JSON.stringify(await page.evaluate(() => window.pilot.check()), null, 1));
  await browser.close();
}
console.log(`${dir}/index.html`);
