import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => { let s = readFileSync(file, 'utf8'); const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n'); for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(`${file}: ${s.split(a).length - 1}x ${a}`); s = s.replace(a, () => b); } writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s); };
edit('tools/solo-check.ts', [
  [`hardest to get at, and are timed from there on. \`wide\` runs in a circle too big for the opponents to take it for standing still; it is only measured.`,
   `hardest to get at, and are timed from there on. \`wide\` runs in a circle too big for the opponents to take it for standing still: only its average has a limit.`],
  [`/** Longest average spell on the ball (s) of a man who only wants to keep it, on the full pitch. */`, `/** Longest average spell on the ball (s) of a man who only wants to keep it. */`],
  [`/** A man who only stands there with the ball is to lose it within this time (s), on the full pitch: all but this share of the spells (%), and none beyond the last limit (s). */`,
   `/** A man who only stands there with the ball is to lose it within this time (s): all but this share of the spells (%), and on the full pitch none beyond the last limit (s). */`],
  [`    // There is no room to hide in the cage, and an easy opponent may leave a beginner in peace for a while.
    const tooLong = !/^(small|easy)/.test(cell) && !!STYLES[style].keep && (spell > KEEP_LIMIT || (STANDING.includes(style) && (late > LATE_LIMIT || longest > LONGEST_LIMIT)));`,
   `    // An easy opponent may leave a beginner in peace for a while. In the cage a side can have everybody but the keeper sent off, and then nobody
    // is left to take the ball: there a single long spell says nothing.
    const tooLong = !/^easy/.test(cell) && !!STYLES[style].keep
      && (spell > KEEP_LIMIT || (STANDING.includes(style) && (late > LATE_LIMIT || (!/^small/.test(cell) && longest > LONGEST_LIMIT))));`],
  ['${style.padEnd(8)} goals', '${style.padEnd(11)}goals'],
]);
edit('tools/balance-check.ts', [
  [`const numbers = process.argv.slice(2)`, `const LEVELS: Difficulty[] = ['easy', 'normal', 'hard'], PHILOSOPHIES: TacticalPhilosophy[] = ['balanced', 'possession', 'gegenpress', 'counter', 'low-block'];
/** A typo must not print plausible figures under the wrong name. */
const wrong = [
  option('difficulty') !== undefined && !LEVELS.includes(option('difficulty') as Difficulty) && \`--difficulty needs one of \${LEVELS.join(', ')}\`,
  option('gap') && !/^\\d+$/.test(option('gap')!) && '--gap needs a whole number of points',
  option('styles') && option('styles')!.split(',').some((style) => !PHILOSOPHIES.includes(style as TacticalPhilosophy)) && \`--styles knows \${PHILOSOPHIES.join(', ')}\`,
].filter(Boolean);
if (wrong.length) { console.error(wrong.join('\\n')); process.exit(2); }
const numbers = process.argv.slice(2)`],
  [`const difficulty = (option('difficulty') || 'normal') as Difficulty, gap = option('gap') === undefined ? 0 : Number(option('gap')) || 20,`,
   `const difficulty = (option('difficulty') ?? 'normal') as Difficulty, gap = option('gap') === undefined ? 0 : Number(option('gap') || 20),`],
  [`const chosen = option('styles'), all: TacticalPhilosophy[] = ['balanced', 'possession', 'gegenpress', 'counter', 'low-block'];
  const styles = chosen === undefined ? all.slice(0, 1) : chosen ? chosen.split(',') as TacticalPhilosophy[] : all, block`,
   `const chosen = option('styles');
  const styles = chosen === undefined ? PHILOSOPHIES.slice(0, 1) : chosen ? chosen.split(',') as TacticalPhilosophy[] : PHILOSOPHIES, block`],
]);
edit('src/app/settled-carrier.spec.ts', [
  [`interface Options { difficulty?: Difficulty; pressing?: Tactics['pressing']; seed?: number }

/** The player's man on the ball deep in his own half, both teams at their places; the player attacks to the right. */
function start({ difficulty = 'normal', pressing = 'medium', seed = 5 }: Options = {}) {`,
   `interface Options { difficulty?: Difficulty; pressing?: Tactics['pressing']; seed?: number; x?: number; y?: number; facingX?: number; facingY?: number }

/** The player's man on the ball deep in his own half, both teams at their places; the player attacks to the right. */
function start({ difficulty = 'normal', pressing = 'medium', seed = 5, x = 25, y = 34, facingX = 1, facingY = 0 }: Options = {}) {`],
  [`  Object.assign(me, { x: 25, y: 34, vx: 0, vy: 0, facingX: 1, facingY: 0 });
  match.selectedPlayerId`, `  Object.assign(me, { x, y, vx: 0, vy: 0, facingX, facingY });
  match.selectedPlayerId`],
  [`Object.assign(match.ball, { x: 25.4, y: 34, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: me.player.id, lastTouch: 'home', lastTouchPlayerId: me.player.id, controlledTouch: 0 });`,
   `Object.assign(match.ball, { x: x + facingX * 0.4, y: y + facingY * 0.4, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: me.player.id, lastTouch: 'home', lastTouchPlayerId: me.player.id, controlledTouch: 0 });`],
  [`  it('is not kicked from behind while he shields it', () => {
    let fouls = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const s = start({ seed, pressing: 'high' });
      s.step(8 * 60, { jockey: true }, () => s.match.ball.ownerId !== s.me.player.id);
      fouls += s.match.stats('away').fouls;
    }
    expect(fouls).toBeLessThanOrEqual(4);
  });
`, `  it('is not kicked from behind while he shields it', () => {
    const fouls = () => {
      let sum = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const s = start({ seed, pressing: 'high' });
        s.step(8 * 60, { jockey: true }, () => s.match.ball.ownerId !== s.me.player.id);
        sum += s.match.stats('away').fouls;
      }
      return sum;
    };
    const rule = T.settled as { backCaution: number }, caution = rule.backCaution, patient = fouls();
    rule.backCaution = T.tackle.behindCaution;
    const asEver = fouls();
    rule.backCaution = caution;
    expect(patient).toBeLessThanOrEqual(6);
    expect(asEver).toBeGreaterThan(patient + 3);
  }, 60_000);

  it('does not have the second man standing before the ball, where the first one wants to go', () => {
    for (let seed = 1; seed <= 24; seed++) {
      const s = start({ seed, facingX: 0, facingY: -1 });
      expect(s.step(20 * 60, {}, () => s.match.ball.ownerId !== s.me.player.id)).toBeLessThan(15 * 60);
    }
  }, 60_000);

  it.each([['the touchline', 25, 0.8], ['the goal line', 104.2, 22], ['the corner', 0.8, 0.8], ['the corner, a step away from it', 103.5, 66.5]] as const)(
    'is got at with his back to %s, by men who do not run on the spot', (_, x, y) => {
      let near = 0, stuck = 0;
      for (const command of [{}, { jockey: true }]) for (const [facingX, facingY] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const seed of [1, 2, 3]) {
        const s = start({ seed, x, y, facingX, facingY });
        let before: { man: ArcadeActor; x: number; y: number }[] = [];
        const ticks = s.step(20 * 60, command, () => {
          for (const { man, x: fromX, y: fromY } of before) {
            const pace = Math.hypot(man.vx, man.vy);
            if (distance(man, s.me) > 3) continue;
            near++;
            if (pace > 0.8 && Math.hypot(man.x - fromX, man.y - fromY) * 60 < pace * 0.4) stuck++;
          }
          before = (sentTo(s.match, 'away') ?? []).map((id) => s.man(id)).map((man) => ({ man, x: man.x, y: man.y }));
          return s.match.ball.ownerId !== s.me.player.id || s.match.rule.phase !== 'playing';
        });
        expect(ticks).toBeLessThan(15 * 60);
      }
      expect(near).toBeGreaterThan(300);
      expect(stuck / near).toBeLessThan(0.1);
    }, 60_000);
`],
]);
