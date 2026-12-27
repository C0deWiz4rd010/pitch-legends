import { readFileSync, writeFileSync } from 'node:fs';
const edit = (path, pairs) => { let s = readFileSync(path, 'utf8'); const crlf = s.includes('\r\n'); s = s.replaceAll('\r\n', '\n'); for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(path + ' ' + s.split(a).length + ': ' + a.slice(0, 80)); s = s.replace(a, () => b); } writeFileSync(path, crlf ? s.replaceAll('\n', '\r\n') : s); };
edit('src/app/team-styles.spec.ts', [
[`  it('leans to the flank that is attacked again and again, the far full-back less, and leaves the far side when the ball gets there', () => {
    // Without the covering of passing lanes ('easy'), which comes on top and only depends on where the opponents stand.
    const lean = (ballY: number) => { const [plain, leaning] = [0, 1].map((flank) => without({}, 65, flank, ballY, 'easy').intents); return leaning.map((intent, index) => ({ actor: intent.actor, by: intent.y - plain[index].y })); };
    const moved = lean(50), backs = moved.filter(({ actor }) => actor.player.positionGroup === 'DEF');
    for (const { by } of moved) expect(by).toBeGreaterThanOrEqual(0);
    const far = backs.reduce((a, b) => (a.actor.homeY < b.actor.homeY ? a : b));
    expect(far.by).toBeLessThanOrEqual(T.flank.shift * T.flank.farShare + 1e-9);
    expect(Math.max(...backs.map(({ by }) => by))).toBeGreaterThan(far.by);
    expect(moved.reduce((sum, { by }) => sum + by, 0)).toBeGreaterThan(10);
    for (const { by } of lean(6)) expect(Math.abs(by)).toBeLessThan(1e-9);
  });
`, `  it.each(['normal', 'hard'] as const)('leans 2 to 4 m to the flank that is attacked again and again on %s, the far full-back half of it, and not when the ball is on the other side', (level) => {
    const lean = (flank: number, ballY: number) => {
      const [plain, leaning] = [0, flank].map((by) => without({}, 65, by, ballY, level).intents);
      return leaning.map((intent, index) => ({ ...intent, by: intent.y - plain[index].y })).filter(({ action }) => !action.includes('press'));
    };
    for (const share of [0.5, 1]) {
      const moved = lean(share, 50), backs = moved.filter(({ actor }) => actor.player.positionGroup === 'DEF');
      const far = backs.reduce((a, b) => (a.actor.homeY < b.actor.homeY ? a : b));
      expect(far.by).toBeCloseTo(T.flank.shift * T.flank.farShare * share, 10);
      // The covering of passing lanes takes none of it back; only the touchline stops it.
      const others = moved.filter((man) => man !== far && man.y < FIELD_WIDTH - 3);
      expect(others.length).toBeGreaterThan(4);
      for (const { by } of others) expect(by).toBeGreaterThanOrEqual(T.flank.shift * share - 1e-9);
      for (const { by } of lean(share, 6)) expect(Math.abs(by)).toBeLessThan(1e-9);
    }
  });

  it('does not lean away from a man who is marked', () => {
    const y = (flank: number) => {
      const s = stage(), owner = s.match.actors.find((actor) => actor.side === 'home' && actor.player.positionGroup === 'MID')!;
      Object.assign(owner, { x: 65, y: 50 });
      s.give(owner);
      const marker = s.match.actors.find((actor) => actor.side === 'away' && actor.player.positionGroup === 'DEF' && Math.abs(actor.homeY - 34) < 16)!;
      s.match.away.formation.slots.find((slot) => slot.playerId === marker.player.id)!.instruction.marking = 'man';
      return tacticalIntent(marker, owner, s.match.ball, s.match.actors, s.match.away, -1, 0, 'normal', { scoreDiff: 0, minute: 30, lostTicks: 100000, shortHanded: false, flank }).y;
    };
    expect(y(1)).toBe(y(0));
  });
`],
[`    const cage = stage({ small: true, away: PHILOSOPHY_TACTICS['low-block'] });
    expect(styleOf(cage.match.away).block).toBe(0);
`, `    const cage = stage({ small: true, away: PHILOSOPHY_TACTICS['low-block'] });
    expect(styleOf(cage.match.away).block).toBe(0);
    // Nor does a high line give way there, or a deep one keep its distance from the goal: only the line itself counts, however near the ball is.
    const depth = (defensiveLine: Tactics['defensiveLine'], ballX: number) => {
      const s = stage({ small: true, away: { defensiveLine } }), owner = s.match.actors.find((actor) => actor.side === 'home' && actor.player.positionGroup !== 'GK')!;
      Object.assign(owner, { x: ballX, y: FIELD_WIDTH / 2 });
      s.give(owner);
      const back = s.match.actors.find((actor) => actor.side === 'away' && actor.player.positionGroup === 'DEF')!;
      return FIELD_LENGTH - tacticalIntent(back, owner, s.match.ball, s.match.actors, s.match.away, -1, 0, 'easy').x;
    };
    expect(depth('high', FIELD_LENGTH * 0.55)).toBeGreaterThan(depth('medium', FIELD_LENGTH * 0.55));
    expect(depth('deep', FIELD_LENGTH * 0.55)).toBeLessThan(depth('medium', FIELD_LENGTH * 0.55));
`],
[`  it('notices it after a few attacks, a hard opponent sooner, an easy one never', () => {
    const seen = (difficulty: Difficulty) => {
      const s = stage({ difficulty });
      for (let count = 1; count <= 12; count++) {
        // Seven football minutes later the next attack comes down the wing and is finished in the middle.
        if (s.match.football.flankHeat) s.match.football.flankHeat.home *= 0.72;
        attack(s, 0.9, 0.5);
        if (flankLean(s.match, 'away')) return count;
      }
      return Infinity;
    };
    expect(seen('easy')).toBe(Infinity);
    expect(seen('normal')).toBeLessThan(6);
    expect(seen('normal')).toBeGreaterThan(1);
    expect(seen('hard')).toBeLessThan(seen('normal'));
  });
`, `  /** Nobody has the ball for so many football minutes. */
  const wait = ({ match }: ReturnType<typeof stage>, minutes: number) => {
    match.ball.ownerId = null;
    for (let tick = 0; tick < minutes * match.totalSeconds * 60 / 90; tick++) noteFlank(match);
  };

  it.each([1, 3, 7, 10])('notices it after three attacks on hard, one later on normal and never on easy, with one every %i minutes', (minutes) => {
    const seen = (difficulty: Difficulty, end: number) => {
      const s = stage({ difficulty });
      for (let count = 1; count <= 8; count++) {
        attack(s, 0.9, end);
        if (flankLean(s.match, 'away')) return count;
        wait(s, minutes);
      }
      return Infinity;
    };
    // Finished out wide or in the middle.
    for (const end of [0.9, 0.5]) expect([seen('hard', end), seen('normal', end), seen('easy', end)]).toEqual([3, 4, Infinity]);
  });

  it('counts one attack once, however often the ball comes back to the area', () => {
    const s = stage(), heat = () => s.match.football.flankHeat!.home;
    attack(s, 0.9);
    const once = heat(), men = s.match.actors.filter((actor) => actor.player.positionGroup === 'DEF'), rival = men.find((actor) => actor.side === 'away')!, own = men.find((actor) => actor.side === 'home')!;
    // Cleared to somebody at the edge of the last third, won back, and in again.
    for (const actor of [rival, own]) { Object.assign(actor, { x: FIELD_LENGTH * 0.72, y: 60 }); s.give(actor); noteFlank(s.match); }
    expect(heat()).toBeCloseTo(once, 3);
    // Through the middle first and then out to the wing has come down the wing as well.
    const late = stage();
    attack(late, 0.5, 0.9);
    expect(late.match.football.flankHeat!.home).toBeCloseTo(T.flank.weight, 10);
  });
`],
[`    for (let count = 0; count < 4; count++) attack(s, 0.9);
    const heat = s.match.football.flankHeat!.home;
    expect(flankLean(s.match, 'away')).toBeGreaterThan(0.5);
    s.match.ball.ownerId = null;
    const minutes = T.flank.minutes * s.match.totalSeconds * 60 / 90;
    for (let tick = 0; tick < minutes; tick++) noteFlank(s.match);
    expect(`, `    for (let count = 0; count < 5; count++) attack(s, 0.9);
    const heat = s.match.football.flankHeat!.home;
    expect(flankLean(s.match, 'away')).toBeGreaterThan(0.5);
    // A single one down the other side is enough for a start.
    const other = stage();
    for (let count = 0; count < 4; count++) attack(other, 0.9);
    expect(flankLean(other.match, 'away')).toBeGreaterThan(0);
    attack(other, 0.1);
    expect(flankLean(other.match, 'away')).toBe(0);
    wait(s, T.flank.minutes);
    expect(`],
]);
edit('src/app/lower-third.spec.ts', [[`  it('shows nothing for the rest`, `  it('tells in one line that the opponent has seen which flank the attacks come down', () => {
    const seen = (flank: string) => event({ type: 'commentary', side: 'away', playerId: null, messageKey: \`match.flankSeen.\${flank}\`, params: { team: 'HAR' } });
    // The event is that of the player's side, the colour that of the opponent.
    expect(lowerThirdFor(seen('right'), context())).toEqual({ kind: 'notice', side: 'home', kicker: "Gegner stellt um · 34'", title: 'Rechts wird es eng', detail: 'HAR hat dein Muster erkannt' });
    expect(lowerThirdFor(seen('left'), context([], 'en'))).toMatchObject({ kicker: "Opponent adapts · 34'", title: 'Left flank closing', detail: 'HAR have read your pattern' });
  });

  it('shows nothing for the rest`]]);
