import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
edit('src/app/passing-finishing.spec.ts', [[`        // Between two men it must not flicker; at the edge of reach one man may drop out and come back now and then.
`, `        // Between two men it must not flicker, and nobody may drop out at the edge of reach and come back.
`], [`expect(lost).toBeLessThanOrEqual(5);
  }, 60_000);
});
`, `expect(lost).toBeLessThanOrEqual(1);
  }, 60_000);

  it('for a moment more when he slips out of reach by a little, but not when the ball cannot get to him', () => {
    const slip = (change: (mate: ArcadeActor, match: ArcadeMatch) => void) => {
      const { match, placed } = stage([{ side: 'home', index: 0, x: 20, y: 34 }, { side: 'home', index: 1, x: 65, y: 34 }]);
      give(match, placed[0]);
      tick(match, { pass: true, aimX: 1 }, 5);
      expect(match.passPreview()?.actor).toBe(placed[1]);
      let shown = 0;
      for (let i = 0; i < 40; i++) {
        change(placed[1], match);
        tick(match, { pass: true, aimX: 1 });
        if (match.passPreview()) shown++;
      }
      return shown;
    };
    const limit = 20 + 0.5 + 50 + T.pass.keepRange;
    expect(slip((mate) => { Object.assign(mate, { x: limit - 1, vx: 0, vy: 0 }); })).toBe(40);
    expect(slip((mate) => { Object.assign(mate, { x: limit + 1, vx: 0, vy: 0 }); })).toBe(T.pass.graceTicks);
    expect(slip((mate) => { Object.assign(mate, { x: limit + T.pass.graceRange + 1, vx: 0, vy: 0 }); })).toBe(0);
    expect(slip((mate) => { mate.active = false; })).toBe(0);
  });

  it('and he gets the ball when the button is let go in that moment', () => {
    const { match, placed } = stage([{ side: 'home', index: 0, x: 20, y: 34 }, { side: 'home', index: 1, x: 65, y: 34 }]);
    give(match, placed[0]);
    tick(match, { pass: true, aimX: 1 }, 5);
    Object.assign(placed[1], { x: 20 + 0.5 + 50 + T.pass.keepRange + 0.5, vx: 0, vy: 0 });
    tick(match, { pass: true, aimX: 1 }, 3);
    expect(match.football.passTarget?.lostTick).toBeDefined();
    tick(match, { aimX: 1 }, 6);
    expect(match.intendedReceiverId).toBe(placed[1].player.id);
  });
});
`]]);
