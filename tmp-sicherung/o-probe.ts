// Facts step O builds on: do triangles mix surface kinds, where hems and skin lie, and which styles exist today.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseFigureAssets } from '../src/app/features/match/footballer/figure-assets';
import { createModelledFootballer } from '../src/app/features/match/footballer/modelled-footballer';
import { createPlayerVisualIdentity, createClubVisualIdentity } from '../src/app/core/visual-identity';
import { createPlayerStyle } from '../src/app/core/player-style';

const OLD = ['frame', 'shirt', 'baseLayer', 'socks', 'ankleTape', 'underShorts', 'wrist', 'gloves', 'snood', 'face', 'earring', 'thighTape', 'boots', 'accent'] as const;
const styles = Array.from({ length: 400 }, (_, i) => { const style = createPlayerStyle(createPlayerVisualIdentity(`pinned-${i}`)); return OLD.map((key) => style[key]).join('|'); });
console.log('styles', createHash('sha256').update(styles.join('\n')).digest('hex').slice(0, 16));

const file = (name: string): ArrayBuffer => new Uint8Array(readFileSync(`public/assets/figures/${name}.glb`)).buffer;
const set = (l: string) => ({ body: file(`footballer-${l}`), heads: file(`heads-${l}`), gear: file(`gear-${l}`) });
const kit = createClubVisualIdentity('Test', 'TST', '#18bb99', '#102844', 3).kits.home;
const assets = await parseFigureAssets({ near: set('near'), medium: set('game'), far: set('far') });
for (const detail of ['near', 'medium', 'far'] as const) {
  const level = assets.levels[detail];
  let mixed = 0;
  const pairs = new Map<string, number>();
  for (let i = 0; i < level.index.length; i += 3) {
    const s = [0, 1, 2].map((k) => level.slot[level.index[i + k]]);
    if (s[0] !== s[1] || s[1] !== s[2]) { mixed++; const key = [...new Set(s)].sort((a, b) => a - b).join('-'); pairs.set(key, (pairs.get(key) ?? 0) + 1); }
  }
  console.log(detail, 'mixed slot triangles', mixed, [...pairs].join(' '));
  for (const [name, piece] of assets.parts[detail]) {
    if (!/shirt|socks|under|boot|glove/.test(name)) continue;
    const bounds: Record<string, number[]> = {};
    for (let i = 0; i < piece.slot.length; i++) { const b = (bounds[piece.slot[i]] ??= [9, -9]); b[0] = Math.min(b[0], piece.position[i * 3 + 1]); b[1] = Math.max(b[1], piece.position[i * 3 + 1]); }
    let bad = 0;
    for (let i = 0; i < piece.index.length; i += 3) if (new Set([0, 1, 2].map((k) => piece.slot[piece.index[i + k]])).size > 1) bad++;
    if (detail !== 'medium') console.log(' ', name, 'mixed', bad, Object.entries(bounds).map(([k, b]) => `${k}:${b.map((v) => v.toFixed(3)).join('..')}`).join(' '));
  }
}
// Radius and centre of thigh and forearm by height, near level.
const { position, slot } = assets.levels.near;
for (const [name, low, high, step, inside] of [['thigh', 0.44, 0.76, 0.03, (x: number) => x > 0 && x < 0.225], ['forearm', 0.94, 1.3, 0.03, (x: number) => x > 0.19]] as const) for (let y = low; y < high; y += step) {
  let x0 = 9, x1 = -9, z0 = 9, z1 = -9, n = 0;
  for (let i = 0; i < slot.length; i++) if (slot[i] === 0 && Math.abs(position[i * 3 + 1] - y) < 0.012 && inside(position[i * 3])) { n++; x0 = Math.min(x0, position[i * 3]); x1 = Math.max(x1, position[i * 3]); z0 = Math.min(z0, position[i * 3 + 2]); z1 = Math.max(z1, position[i * 3 + 2]); }
  if (n) console.log(name, y.toFixed(2), 'x', x0.toFixed(3), x1.toFixed(3), 'z', z0.toFixed(3), z1.toFixed(3), n);
}
for (const detail of ['near', 'medium', 'far'] as const) {
  let mixedSurface = 0, mixedPrint = 0; const kinds = new Map<string, number>();
  for (let seed = 0; seed < 12; seed++) {
    const model = createModelledFootballer(assets, { identity: createPlayerVisualIdentity(`probe-${seed}`), kit, detail });
    const { index } = model.mesh.geometry, kitA = model.mesh.geometry.getAttribute('kitA');
    for (let i = 0; i < index!.count; i += 3) { const w = [0, 1, 2].map((k) => kitA.getW(index!.getX(i + k))); if (new Set(w).size > 1) { mixedSurface++; const key = [...new Set(w)].sort().join('-'); kinds.set(key, (kinds.get(key) ?? 0) + 1); } }
    model.destroy();
  }
  console.log('surface mixing', detail, mixedSurface, [...kinds].join(' '), mixedPrint);
}
