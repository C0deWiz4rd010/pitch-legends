import { readFileSync, writeFileSync } from 'node:fs';
const sub = (path, pairs) => { const raw = readFileSync(path, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replaceAll('\r\n', '\n');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(path + ' ' + (s.split(a).length - 1) + ' ' + a.slice(0, 70)); s = s.split(a).join(b); }
  writeFileSync(path, crlf ? s.replaceAll('\n', '\r\n') : s); };
sub('src/app/tackle-timing.spec.ts', [[`  it('falls short when started too early,`, `  it('puts a poked or blocked ball out of the reach of the man who had it, and beside his legs', () => {
    const seen = new Set<TackleOutcome>();
    for (let defending = 5; defending <= 95; defending += 5) {
      const { outcome, match, carrier } = go({ gap: 1.45, defending, dribbling: 78 });
      if (outcome !== 'poked' && outcome !== 'blocked') continue;
      seen.add(outcome);
      expect(match.ball.x).toBeLessThan(carrier.x);
      if (outcome === 'poked') expect(Math.abs(match.ball.vy)).toBeGreaterThan(Math.abs(match.ball.vx) * 2);
      for (let i = 0; i < T.tackle.lostTicks - 1; i++) {
        match.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
        expect(match.ball.ownerId).not.toBe(carrier.player.id);
      }
    }
    expect([...seen].sort()).toEqual(['blocked', 'poked']);
  });

  it('counts as won only when somebody else gets the ball', () => {
    const poke = () => {
      let defending = 5;
      while (go({ gap: 1.45, defending, dribbling: 78 }).outcome !== 'poked') defending++;
      return go({ gap: 1.45, defending, dribbling: 78 });
    };
    for (const back of [true, false]) {
      const { match, defender, carrier } = poke(), rating = match.ratings[carrier.player.id];
      expect(match.homeStats.tacklesWon).toBe(0);
      match.ball.ownerId = (back ? carrier : defender).player.id;
      match.processTackles();
      match.processTackles();
      expect(match.homeStats.tacklesWon).toBe(back ? 0 : 1);
      expect(match.ratings[carrier.player.id] === rating).toBe(back);
    }
  });

  it('falls short when started too early,`],
["import { createPracticeTeams } from './core/football/practice';\n", "import { createPracticeTeams } from './core/football/practice';\nimport { MATCH_TUNING as T } from './core/football/tuning';\n"]]);
sub('src/app/settled-carrier.spec.ts', [
[`    for (const pace of [45, 70, 90]) {
      let sum = 0;`, `    for (const [pace, sprint] of [[45, true], [70, true], [90, true], [60, false], [90, false]] as const) {
      let sum = 0;`],
['moveY: Math.sin(angle), sprint: true });', 'moveY: Math.sin(angle), sprint });'],
[`  it('to a man who dribbles forward, even with turns, nor to one`, `  it('to a man who only jogs, as long as he goes straight for the goal', () => {
    for (const difficulty of ['normal', 'hard'] as const) {
      expect(lead(start({ difficulty, pressing: 'low' }), 800, (tick) => [15 + tick * 4.5 / 60, 34])).toBeNull();
      // Weaving across the pitch he comes no nearer than by a slow walk.
      expect(lead(start({ difficulty, pressing: 'low' }), 800, (tick) => [15 + tick * 2 / 60, 34 + Math.sin(tick / 40) * 4])).not.toBeNull();
    }
  });

  it('to a man who dribbles forward, even with turns, nor to one`]]);
sub('src/app/core/services/arcade-match.ts', [[`      // A foot poked in this very tick often leaves the ball at his feet: he has it back before the next look.
      const poked = !this.ball.ownerId && this.football.lastTackle?.tick === this.tick;
      if (waiting || poked) this`, `      if (waiting) this`]]);
