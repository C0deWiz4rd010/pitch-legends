// node tmp/d/konzepte/popup/men/men.mjs [name...]  cut-out men for the paper figures (transparent), lit from the left like the book
import { readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { browserArgs } from '../../../../../tools/browser-args.mjs';
const here = 'tmp/d/konzepte/popup/men', only = process.argv.slice(2), b64 = async (p) => (await readFile(p)).toString('base64');
const pair = (x, y, z, e, f, p, grip) => ({ leftHand: { at: [x, y, z], elbow: e, fingers: f, palm: p, grip }, rightHand: { at: [-x, y, z], elbow: [-e[0], e[1], e[2]], fingers: [-f[0], f[1], f[2]], palm: [-p[0], p[1], p[2]], grip } });
const S = [620, 880], V = { y: 1.03, half: .80 };
const blue = { shirt: '#2a6fc0', second: '#143a66', trim: '#f3f6ec' };
const SHOTS = {
  hero: { men: 'joker', turn: .30, band: true, mood: 'joy', ...blue },
  ...Object.fromEntries([
    ['rival', 'keeper', { hair: '#17161a', brow: '#101014', style: 'receding', skin: '#e9bd9c', whiskers: { stubble: .30, tache: 'tache-keeper' }, build: { shoulder: 1.22, depth: 1.16, chest: .16, belly: .10, waist: .10, hip: .04, arm: .52, fore: .44, thigh: .18, calf: .14 }, head: 1.10 }],
  ].map(([n, men, patch]) => [n, { men, turn: -.24, mood: 'effort', shirt: '#b62a3c', second: '#2c141c', trim: '#f0c35a', keeperKit: { shirt: '#9c2136', shorts: '#2c141c', socks: '#9c2136', secondary: '#7d1626', trim: '#f0c35a', number: '#f6e6c2' }, goldband: true, patch: { name: 'Juri Falk', gear: { shirt: 'tucked', socks: 'high', boot: 'classic', bootColor: '#15191f', keeper: true }, ...patch }, stance: { stance: { hips: [0.02, -0.02, 0], hipTurn: [0, 0, 0.03], spine: [-0.03, 0, -0.02], chest: [-0.10, 0, -0.02], head: [0.05, 0.05, 0.03], left: { at: [0.22, 0.02], yaw: 0.35 }, right: { at: [-0.20, 0.04], yaw: -0.35 }, leftHand: { at: [-0.095, 1.225, 0.285], elbow: [1, -0.9, 0.2], fingers: [-1, 0.22, -0.35], palm: [0.15, 0, -1], grip: 0.5 }, rightHand: { at: [0.120, 1.195, 0.240], elbow: [-1, -0.9, 0.2], fingers: [1, 0.25, -0.55], palm: [-0.2, 0, -1], grip: 0.5 } } } }])),
  ...Object.fromEntries([
    ['tower', 'newcomer', { hair: '#2a1a14', brow: '#1c120e', style: 'brush', fade: .7, skin: '#8a5a3e', freckles: false, whiskers: { beard: { thick: .007, long: .006, high: .3, square: 1, lip: true, sculpted: 'beard-veteran' }, tache: 'tache-veteran' }, beard: '#1c120e' }],
  ].map(([n, men, patch]) => [n, { men, turn: -.15, mood: 'joy', shirt: '#f2b62c', second: '#23405c', trim: '#fff6df', pattern: 'sash', patch: { name: 'Leo Brandt', heightCm: 190, build: { shoulder: 1.02, depth: .92, chest: 0, belly: -.06, waist: -.10, hip: -.06, arm: 0, fore: .05, thigh: -.06, calf: 0 }, gear: { shirt: 'tucked', socks: 'high', boot: 'stripes', bootColor: '#d8402f' }, ...patch }, stance: { stance: { hips: [0.045, -0.016, 0.010], hipTurn: [0, 0.06, 0.085], spine: [-0.05, -0.04, -0.07], chest: [-0.14, -0.06, -0.06], head: [-0.02, 0.06, 0.05], left: { at: [0.095, -0.01], yaw: 0.15 }, right: { at: [-0.190, 0.100], yaw: -0.50 }, leftHand: { at: [0.268, 1.050, 0.020], elbow: [1, 0, -0.30], fingers: [-0.50, -0.50, -0.70], palm: [-0.80, 0, 0.55], grip: 0.8 }, rightHand: { at: [-0.300, 1.720, 0.100], elbow: [-1, -.3, .1], fingers: [-.05, 1, .05], palm: [0, 0, 1], grip: 0.1 } } } }])),
  ...Object.fromEntries([
    ['cage', 'keeper', { hair: '#5a3018', brow: '#4a2410', beard: '#a8501e', style: null, skin: '#d9a07c', heightCm: 186, tattoo: 'compass', whiskers: { beard: { thick: 0.016, long: 0.040, high: 1, square: 0.5, sculpted: 'beard-keeper' }, tache: 'tache-keeper' } }],
  ].map(([n, men, patch]) => [n, { men, turn: .18, shirt: '#3b6d5b', second: '#23352f', trim: '#e8c46a', pattern: 'solid', patch: { name: 'Otto Niet', gear: { shirt: 'loose', socks: 'low', boot: 'classic', bootColor: '#15191f' }, ...patch }, stance: { ball: 'sole', stance: 'captain' } }])),
  exam: { men: 'newcomer', turn: -.1, ...blue },
  old: { men: 'veteran', turn: -.25, ...blue, stance: { stance: { hips: [-0.045, -0.016, -0.015], hipTurn: [0.04, 0, -0.075], spine: [0.04, 0, 0.06], chest: [0.02, 0, 0.05], head: [-0.02, 0, -0.06], left: { at: [0.175, 0.060], yaw: 0.40 }, right: { at: [-0.095, -0.01], yaw: -0.15 }, ...pair(0.262, 1.045, 0.010, [1, 0, -0.35], [-0.50, -0.50, -0.70], [-0.80, 0, 0.55], 0.55) } } },
};
const stage = (await build({ entryPoints: [`${here}/stage.ts`], bundle: true, write: false, format: 'iife', globalName: 'LiveStage', platform: 'browser', minify: true, logLevel: 'warning', loader: { '.json': 'json' } })).outputFiles[0].text.replaceAll('</script', '<\\/script');
const figures = {}; for (const kind of ['footballer', 'heads', 'gear']) figures[kind] = await b64(`tmp/b1/title/men-2251/comic/${kind}-near.glb`);
await writeFile(`${here}/page.html`, `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0;background:transparent}canvas{display:block;width:100vw;height:100vh}</style><body><canvas></canvas><script>window.F=${JSON.stringify({ figures, probe: await b64('tmp/b1/title/places/locker-probe.hdr') })}</script><script>${stage}</script>`);
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: [...browserArgs, '--allow-file-access-from-files'] });
for (const [name, shot] of Object.entries(SHOTS)) {
  if (only.length && !only.includes(name)) continue;
  const [width, height] = S, page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => console.error(name, e.message)); page.on('console', (m) => { if (m.type() === 'error') console.error(name, m.text().slice(0, 300)); });
  await page.goto(`file:///${process.cwd().replaceAll('\\', '/')}/${here}/page.html`);
  await page.evaluate(async ({ shot, width, height, V }) => {
    const far = 7, canvas = document.querySelector('canvas'), { y, half } = V;
    const live = await (LiveStage.start ?? window.LiveStage.start)({ format: 'full', canvas, figures: F.figures, calm: true, scale: 2, ...shot, men: [shot.men], moods: { [shot.men]: shot.mood ?? 'calm' },
      layers: { back: '', club: '', floor: '', probe: F.probe, data: { size: [width, height], exposure: 1.02, camera: { position: [0, y, far], yaw: 0, frustum: { left: -half / far, right: half / far, top: half / far * height / width, bottom: -half / far * height / width } } } } });
    window.live = live; live.draw(1.2); await new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d))); live.draw(1.2);
    const a = document.createElement('a'); window.png = canvas.toDataURL('image/png');
  }, { shot, width, height, V });
  await writeFile(`${here}/${name}.png`, Buffer.from((await page.evaluate(() => window.png)).split(',')[1], 'base64')); await page.close(); console.log(name);
}
const sheet = await browser.newPage({ viewport: { width: 1860, height: 620 } });
await sheet.goto(`file:///${process.cwd().replaceAll('\\', '/')}/${here}/page.html`);
await sheet.setContent(`<body style="margin:0;background:#8aa">${Object.keys(SHOTS).map((n) => `<img src="file:///${process.cwd().replaceAll('\\', '/')}/${here}/${n}.png" style="width:310px">`).join('')}`); 
await writeFile(`${here}/look.html`, await sheet.content()); await sheet.goto(`file:///${process.cwd().replaceAll('\\', '/')}/${here}/look.html`); await sheet.screenshot({ path: `${here}/look.png` });
await browser.close();
