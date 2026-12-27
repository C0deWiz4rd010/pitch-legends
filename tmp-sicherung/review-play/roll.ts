import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { createPlayerVisualIdentity } from '../../src/app/core/visual-identity';
import { createPlayerStyle } from '../../src/app/core/player-style';
import { parseFigureAssets } from '../../src/app/features/match/footballer/figure-assets';
import { createModelledFootballer } from '../../src/app/features/match/footballer/modelled-footballer';
import { createSurfacePixels } from '../../src/app/features/match/footballer/surface-texture';
import { createClubVisualIdentity } from '../../src/app/core/visual-identity';
const kinds = ['a-', 'player-', 'home-', 'club-3-player-', '7f3a-'];
for (const k of kinds) {
  const n = 4000, c: Record<string, number> = {}; let vis = 0, scar = 0, both = 0, tat = 0;
  for (let i = 0; i < n; i++) { const id = createPlayerVisualIdentity(k + i), s = createPlayerStyle(id);
    if (s.tattoo !== 'none') { tat++; c[s.tattoo] = (c[s.tattoo] ?? 0) + 1; if (!id.longSleeves && s.baseLayer === 'none') vis++; if (s.scar !== 'none') both++; }
    if (s.scar !== 'none') scar++; }
  console.log(k, 'tattoo', (tat / n).toFixed(3), 'visible', (vis / n).toFixed(3), 'scar', (scar / n).toFixed(3), 'both', (both / n).toFixed(4), JSON.stringify(c));
}
let t = performance.now(); createSurfacePixels(); console.log('texture ms', (performance.now() - t).toFixed(1));
const file = (n: string) => new Uint8Array(readFileSync(`public/assets/figures/${n}.glb`)).buffer as ArrayBuffer;
const set = (l: string) => ({ body: file(`footballer-${l}`), heads: file(`heads-${l}`), gear: file(`gear-${l}`) });
const assets = await parseFigureAssets({ near: set('near'), medium: set('game'), far: set('far') });
const kit = createClubVisualIdentity('Test', 'TST', '#18bb99', '#102844', 3).kits.home;
let n = 0;
for (let i = 0; i < 60 && n < 3; i++) { const identity = createPlayerVisualIdentity('ear-' + i); if (!createPlayerStyle(identity).earring) continue; n++;
  const m = createModelledFootballer(assets, { identity, kit, detail: 'near' }), p = m.mesh.geometry.getAttribute('position'), a = m.mesh.geometry.getAttribute('kitA');
  let head = 0; for (let j = 0; j < p.count; j++) if (a.getW(j) === 3 && p.getY(j) > 1.5) head++;
  console.log('ear-' + i, 'corners on the head with the leather kind', head); }
