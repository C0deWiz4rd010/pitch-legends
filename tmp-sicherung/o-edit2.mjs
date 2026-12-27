import { readFileSync, writeFileSync } from 'node:fs';
const files = new Map();
const edit = (file, pairs) => {
  let text = readFileSync(file, 'utf8');
  for (const [from, to] of pairs) {
    if (text.split(from).length !== 2) throw new Error(`${file}: ${text.split(from).length - 1} x ${from.slice(0, 90)}`);
    text = text.replace(from, () => to);
  }
  files.set(file, text);
};
edit('src/app/features/match/player-body.ts', [[`import { PlayerStyle } from '../../core/player-style';`, `import { PlayerStyle, showsThighTape } from '../../core/player-style';`]]);
edit('tools/pilot-viewer.ts', [
  [`import { createPlayerLook } from '../src/app/core/player-appearance';`, `import { createPlayerLook } from '../src/app/core/player-appearance';
import { createPlayerStyle, PlayerStyle, showsThighTape } from '../src/app/core/player-style';`],
  [`function worstEdges(`, `/** The first player who has this trait and shows it: bare arms for a tattoo, bare thighs for tape. */
function playerWith(trait: Partial<PlayerStyle>): string {
  for (let i = 0; i < 20_000; i++) {
    const who = createPlayerVisualIdentity(\`trait-\${i}\`), style = createPlayerStyle(who);
    if (Object.entries(trait).some(([key, value]) => style[key as keyof PlayerStyle] !== value)) continue;
    if (trait.tattoo && (who.longSleeves || style.baseLayer !== 'none') || trait.thighTape && !showsThighTape(style)) continue;
    return \`trait-\${i}\`;
  }
  throw new Error(\`Nobody has \${JSON.stringify(trait)}\`);
}

function worstEdges(`],
  [`at?: 'legs' | 'boots' | 'hands'; keeper?: boolean; pose?: string }[]) {`, `at?: 'legs' | 'boots' | 'hands' | 'arms'; keeper?: boolean; pose?: string; trait?: Partial<PlayerStyle>; turn?: number }[]) {`],
  [`      const who = cell.seed ? createPlayerVisualIdentity(cell.seed) : identity, own = cell.seed ? createPlayerLook(who) : look;`, `      const seed = cell.trait ? playerWith(cell.trait) : cell.seed, who = seed ? createPlayerVisualIdentity(seed) : identity, own = seed ? createPlayerLook(who) : look;`],
  [`model.mesh.rotation.y = cell.back ? 2.5 : -.55;`, `model.mesh.rotation.y = cell.turn ?? (cell.back ? 2.5 : -.55);`],
  [`      else if (cell.body) {`, `      else if (cell.at === 'arms') { camera.position.set(0, 1.25, 5); controls.target.set(0, 1.08, 0); camera.fov = 8; }
      else if (cell.body) {`],
]);
edit('tools/pilot-viewer.mjs', [[`    const only = process.argv.find(`, `    const marked = (trait, more) => [-1.35, 1.35].map((turn) => ({ trait, turn, ...more }));
    Object.assign(galleries, {
      marks: [...['compass', 'branch', 'peaks', 'feather', 'band'].flatMap((tattoo) => marked({ tattoo }, { at: 'arms' })), ...['brow', 'cheek'].flatMap((scar) => [{ trait: { scar }, close: true, turn: -.5 }, { trait: { scar }, close: true, turn: .5 }]), { trait: { scar: 'knee' }, at: 'legs' },
        ...['left', 'right'].flatMap((thighTape) => [{ trait: { thighTape }, at: 'legs', turn: 0 }, { trait: { thighTape }, at: 'legs', pose: 'sprint' }]), { trait: { tattoo: 'compass' }, body: true, detail: 'medium', turn: -1.2 }, { trait: { tattoo: 'band' }, body: true, detail: 'far', turn: -1.2 }],
      bends: [...['cheer', 'slide', 'tackle', 'dive', 'throw', 'bicycle', 'header'].flatMap((pose) => [{ body: true, pose, turn: .6 }, { body: true, pose, turn: 2.2 }]), ...['slide', 'tackle', 'shot', 'sprint'].map((pose) => ({ at: 'legs', pose, turn: .9 }))],
    });
    const only = process.argv.find(`]]);
for (const [file, text] of files) writeFileSync(file, text);
