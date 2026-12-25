// Builds the comparison page of the Blender pilot (tmp/pilot/index.html) and, with --shots, photographs it.
//   node tools/pilot-viewer.mjs [--shots] [--gallery]     (after tools/blender/build_footballer.py wrote footballer-near.glb and footballer-game.glb)
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { browserArgs } from './browser-args.mjs';

const dir = 'tmp/pilot';
// HEADS=<folder> looks at head parts that are not in the game yet.
const heads = process.env['HEADS'] ?? 'public/assets/figures';
const base64 = async (path) => JSON.stringify((await readFile(path)).toString('base64'));
const result = await build({
  entryPoints: ['tools/pilot-viewer.ts'], bundle: true, write: false, format: 'iife', platform: 'browser', minify: true, logLevel: 'warning',
  define: { PILOT_NEAR: await base64(`public/assets/figures/footballer-near.glb`), PILOT_GAME: await base64(`public/assets/figures/footballer-game.glb`), PILOT_FAR: await base64(`public/assets/figures/footballer-far.glb`), HEADS_NEAR: await base64(`${heads}/heads-near.glb`), HEADS_GAME: await base64(`${heads}/heads-game.glb`), HEADS_FAR: await base64(`${heads}/heads-far.glb`), ...Object.fromEntries(await Promise.all(['near', 'game', 'far'].map(async (l) => [`GEAR_${l.toUpperCase()}`, await base64(`public/assets/figures/gear-${l}.glb`)]))), CLIP_DATA: await base64('public/assets/anim/clips.bin') },
});
const style = 'body{margin:0;overflow:hidden;background:#1b2a2c;color:#eef;font:14px system-ui}canvas{display:block}nav{position:fixed;left:12px;right:12px;bottom:12px;display:flex;flex-wrap:wrap;gap:6px}button{background:#0f1d1f;color:#eef;border:1px solid #3d5b5e;border-radius:6px;padding:8px 12px;font:inherit;cursor:pointer}button:hover{background:#19484a}header{position:fixed;top:12px;left:0;right:0;display:flex;justify-content:space-evenly;font-size:18px;font-weight:600;pointer-events:none}';
await writeFile(`${dir}/index.html`, `<!DOCTYPE html><html lang="de"><meta charset="utf-8"><title>Pilotfigur im Vergleich</title><style>${style}</style><header><span>Heute</span><span>Pilot</span></header><nav></nav><script>${result.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script></html>`);

if (process.argv.includes('--shots') || process.argv.includes('--gallery')) {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ executablePath: process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE'] ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: browserArgs });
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
  if (process.argv.includes('--gallery')) {
    const range = (count, cell) => Array.from({ length: count }, (_, i) => cell(i));
    const galleries = {
      hair: range(29, (i) => ({ look: { hair: { style: i, color: 2 } } })), hairBack: range(29, (i) => ({ back: true, look: { hair: { style: i, color: 2 } } })),
      faces: [...range(8, (i) => ({ look: { face: { shape: i } } })), ...range(4, (i) => ({ look: { face: { nose: i } } })), ...range(4, (i) => ({ look: { face: { eyes: i } } })), ...range(6, (i) => ({ look: { hair: { beard: i } } })),
        ...['headband', 'protective-cap'].map((headwear) => ({ look: { gear: { headwear } } })), ...['goggles', 'nose-strip', 'eye-black'].map((facewear) => ({ look: { gear: { facewear } } }))],
      squad: range(24, (i) => ({ seed: `squad-${i}` })), builds: ['lean', 'balanced', 'compact', 'powerful'].flatMap((frame) => [false, true].map((back) => ({ body: true, back, look: { body: { frame } } }))),
      close: range(6, (i) => ({ seed: `squad-${[0, 5, 8, 9, 10, 22][i]}`, close: true })),
      far: range(12, (i) => ({ seed: `squad-${i}`, detail: i % 2 ? 'far' : 'medium' })),
    };
    const gear = (own, more) => ({ ...more, look: { gear: own } });
    Object.assign(galleries, {
      kit: [...['loose', 'tucked'].flatMap((shirt) => [gear({ shirt }, { at: 'legs' }), gear({ shirt }, { at: 'legs', back: true })]), gear({ underShorts: true }, { at: 'legs' }), gear({ shirt: 'tucked', underShorts: true }, { at: 'legs', pose: 'sprint' }),
        ...['high', 'low', 'over-knee'].flatMap((socks) => [gear({ socks }, { at: 'legs' }), gear({ socks }, { at: 'legs', pose: 'sprint' })]),
        ...['slide', 'tackle', 'cheer'].flatMap((pose) => ['loose', 'tucked'].map((shirt) => gear({ shirt, socks: 'low' }, { body: true, pose })))],
      boots: [...['classic', 'stripes', 'two-tone', 'neon-sole', 'collar'].flatMap((boot) => [gear({ boot }, { at: 'boots' }), gear({ boot }, { at: 'boots', back: true })]),
        ...range(6, (gloves) => gear({ gloves }, { at: 'hands', keeper: true })), gear({ gloves: 1 }, { at: 'hands', keeper: true, pose: 'dive' }), gear({ gloves: 1 }, { body: true, keeper: true })],
    });
    // These are looked at closely, so they are larger and only three in a row.
    const large = ['arms', 'marks', 'bends'];
    const marked = (trait, more) => [-1.35, 1.35].map((turn) => ({ trait, turn, ...more }));
    Object.assign(galleries, {
      arms: ['compass', 'branch', 'peaks', 'feather', 'band'].flatMap((tattoo) => marked({ tattoo }, { at: 'arms' })),
      marks: [...['brow', 'cheek'].flatMap((scar) => [{ trait: { scar }, close: true, turn: -.5 }, { trait: { scar }, close: true, turn: .5 }]), { trait: { scar: 'knee' }, at: 'legs' },
        ...['left', 'right'].flatMap((thighTape) => [{ trait: { thighTape }, at: 'legs', turn: 0 }, { trait: { thighTape }, at: 'legs', pose: 'sprint' }]), { trait: { tattoo: 'compass' }, body: true, detail: 'medium', turn: -1.2 }, { trait: { tattoo: 'band' }, body: true, detail: 'far', turn: -1.2 }],
      bends: [...['cheer', 'slide', 'tackle', 'dive', 'throw', 'bicycle', 'header'].flatMap((pose) => [{ body: true, pose, turn: .6 }, { body: true, pose, turn: 2.2 }]), ...['slide', 'tackle', 'shot', 'sprint'].map((pose) => ({ at: 'legs', pose, turn: .9 }))],
    });
    const only = process.argv.find((arg) => arg.startsWith('only='))?.slice(5).split(',');
    for (const [name, cells] of Object.entries(galleries).filter(([name]) => !only || only.includes(name))) {
      const pictures = await page.evaluate(([list, size]) => window.pilot.gallery(list, size), [cells, large.includes(name) ? 640 : 300]);
      const sheet = await browser.newPage({ viewport: { width: large.includes(name) ? 1920 : name === 'builds' ? 1200 : 1500, height: 400 } });
      await sheet.setContent(`<style>body{margin:0;background:#111;color:#fff;font:14px sans-serif;display:grid;grid-template-columns:repeat(${large.includes(name) ? 3 : name === 'builds' ? 4 : 6},1fr);gap:3px}div{position:relative}b{position:absolute;left:5px;top:3px}img{width:100%;display:block}</style>${pictures.map((data, i) => `<div><b>${i}</b><img src="${data}"></div>`).join('')}`);
      await sheet.screenshot({ path: `${dir}/gallery-${name}.jpg`, type: 'jpeg', quality: 88, fullPage: true });
      await sheet.close();
    }
  }
  if (process.argv.includes('--shots')) for (const [name, shots] of Object.entries(sheets)) {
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
  if (process.argv.includes('--shots')) console.log(JSON.stringify(await page.evaluate(() => window.pilot.check()), null, 1));
  await browser.close();
}
console.log(`${dir}/index.html`);
