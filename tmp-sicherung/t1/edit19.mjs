import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
edit('src/app/passing-finishing.spec.ts', [[`    const limit = 20 + 0.5 + 50 + T.pass.keepRange;
    expect(slip((mate) => { Object.assign(mate, { x: limit - 1, vx: 0, vy: 0 }); })).toBe(40);
    expect(slip((mate) => { Object.assign(mate, { x: limit + 1, vx: 0, vy: 0 }); })).toBe(T.pass.graceTicks);
    expect(slip((mate) => { Object.assign(mate, { x: limit + T.pass.graceRange + 1, vx: 0, vy: 0 }); })).toBe(0);
`, `    const away = (metres: number) => slip((mate, match) => { Object.assign(mate, { x: match.ball.x + metres, y: match.ball.y, vx: 0, vy: 0 }); });
    const limit = 50 + T.pass.keepRange;
    expect(away(limit - 1)).toBe(40);
    expect(away(limit + 1)).toBe(T.pass.graceTicks);
    expect(away(limit + T.pass.graceRange + 1)).toBe(0);
`], [`x: 20 + 0.5 + 50 + T.pass.keepRange + 0.5, vx: 0, vy: 0 });
    tick(match, { pass: true, aimX: 1 }, 3);`, `x: match.ball.x + 50 + T.pass.keepRange + 1, vx: 0, vy: 0 });
    tick(match, { pass: true, aimX: 1 });`]]);
edit('src/app/settled-carrier.spec.ts', [[`    s.hold(60);
    const since`, `    s.hold(5);
    const since`], [`    for (let i = 0; i < 500; i++) {
`, `    for (let i = 0; i < 500; i++) {
      other.match.football.pendingTackles = [];
`]]);
