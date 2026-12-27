// Counts what an "early" cross decision of a wing side really leads to; carrier.ts is instrumented in the bundle only.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
const src = `
import { createNewGame } from './src/app/data/generators';
import { ArcadeMatch, MATCH_TICK } from './src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND } from './src/app/models/match.model';
const game = createNewGame({ managerName: 'Balance', clubName: 'Balance FC', seed: 20260809 });
const c = globalThis.__c = { early: 0, cross: 0, option: 0, blind: 0, seen: 0 };
const N = 60;
for (let i = 0; i < N; i++) {
  const h = structuredClone(game.teams[i % 12]), a = structuredClone(h);
  a.id += 'x'; for (const p of a.players) p.id += 'x'; for (const s of a.formation.slots) if (s.playerId) s.playerId += 'x';
  for (const t of [h, a]) {
    Object.assign(t.tactics, { mentality: 'balanced', pressing: 'medium', tempo: 'balanced', width: 'wide', defensiveLine: 'medium', buildUp: 'balanced', passing: 'mixed', counterAttack: true });
    for (const s of t.formation.slots) if (['LW', 'RW'].includes(s.position)) s.roleId = 'w';
  }
  const m = new ArcadeMatch(h, a, { mode: 'instant', controllerMode: 'auto', seed: 70000 + i, fixtureId: 'e' + i, controlledTeamId: h.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', effects: true, inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  while (!m.finished) { if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay(); m.step(MATCH_TICK, EMPTY_MATCH_COMMAND); }
  c.seen += m.events.filter((e) => e.messageKey?.startsWith('match.flankSeen')).length;
}
console.log(N + ' matches, both sides wing play', JSON.stringify(c));
`;
await build({ stdin: { contents: src, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: 'tmp/review-tech/t3/early.mjs', logLevel: 'error', plugins: [{ name: 'p', setup(b) {
  b.onLoad({ filter: /ai[\\/]carrier\.ts$/ }, (a) => {
    let s = readFileSync(a.path, 'utf8');
    const rep = (x, y) => { if (!s.includes(x)) throw new Error('missing ' + x); s = s.replace(x, y); };
    rep('if (pressured || passes || early ||', 'const only = early && !pressured && !passes && !(shotValue >= shotThreshold && goalDistance < shotRange); if (only) (globalThis as any).__c.early++;\n if (pressured || passes || early ||');
    rep("m.scheduleKick(actor, { type: 'cross', through: driven", "if (only) (globalThis as any).__c.cross++; m.scheduleKick(actor, { type: 'cross', through: driven");
    rep('const target = option.target;', 'const target = option.target; if (only) (globalThis as any).__c.option++;');
    rep('const through = team.tactics.counterAttack && m.rng.bool(.25);', 'if (only) (globalThis as any).__c.blind++; const through = team.tactics.counterAttack && m.rng.bool(.25);');
    return { contents: s, loader: 'ts' };
  });
} }] });
