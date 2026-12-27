import { readFileSync, writeFileSync } from 'node:fs';
const f = 'src/app/difficulty-decisions.spec.ts'; let s = readFileSync(f, 'utf8');
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error(a); s = s.replace(a, () => b); };
rep(`      // A defender and a forward of the computer, the ball with the player's side.
      const s = stage(difficulty, [[60, 20], [60, 48]], [[50, 34]]), [defender] = s.mates, [carrier] = s.rivals;`,
`      // The ball is with the player's side, and three others are nearer to it than the defender.
      const s = stage(difficulty, [[60, 20], [53, 30], [53, 38], [54, 34]], [[50, 34]]), [defender] = s.mates, [carrier] = s.rivals;`);
rep(`    expect(depth('easy', true)).toBeCloseTo(depth('easy', false), 5);`, `    expect(depth('easy', false)).toBeCloseTo(depth('normal', false), 5);
    expect(depth('easy', true)).toBeCloseTo(depth('easy', false), 5);`);
writeFileSync(f, s);
