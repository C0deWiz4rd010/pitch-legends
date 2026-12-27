import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../../src/app/models/match.model';
// Why a standing man keeps the ball: where the opponents are while he stands, and what their tackles come to.
const [level = 'normal', style = 'stand', matches = '12'] = process.argv.slice(2);
for (const pressing of ['low', 'medium', 'high']) {
  let ticks = 0, own = 0, alone = 0, near = 0, front = 0, tackles = 0, first = 0, spells = 0;
  const out: Record<string, number> = {};
  for (let index = 0; index < +matches; index++) {
    const { home, away } = createPracticeTeams();
    (index % 2 ? home : away).tactics.pressing = pressing as never;
    const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: 7000 + index, fixtureId: 'solo', controlledTeamId: index % 2 ? away.id : home.id, halfMinutes: 3, smallSided: false,
      difficulty: level as never, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
    let had = false, spell = 0, seen = m.football.lastTackle?.tick ?? 0;
    for (let guard = 0; !m.finished && guard < 60_000; guard++) {
      if (m.phase === 'halftime') { m.resumeSecondHalf(); continue; }
      if (m.phase === 'goalReplay') { m.endReplay(); continue; }
      const c: Partial<MatchCommand> = {}, me = m.actors.find((a) => a.player.id === m.selectedPlayerId)!, direction = m.attackDirection(m.controlledSide), owner = m.owner(), mine = owner === me;
      if (m.rule.phase !== 'playing' && m.rule.phase !== 'advantage') Object.assign(c, { pass: m.tick % 40 < 12, shoot: m.rule.phase === 'penalty' && m.tick % 60 < 30, aimX: 1, aimY: m.rule.phase === 'penalty' ? 0.8 : 0 });
      else if (mine) {
        if (!had) { spells++; spell = 0; }
        c.jockey = style === 'shield';
        if (++spell > 180) {
          ticks++;
          const gaps = m.actors.filter((a) => a.active && a.side !== me.side).map((a) => ({ a, d: Math.hypot(a.x - me.x, a.y - me.y) })).sort((p, q) => p.d - q.d);
          if ((direction > 0 ? me.x : 105 - me.x) < 45) own++;
          if (gaps[0].d > 3) alone++; else near++;
          if (gaps.some(({ a, d }) => d < 1.4 && Math.hypot(a.x - m.ball.x, a.y - m.ball.y) < d - 0.1)) front++;
        }
      } else {
        const dx = (m.ball.x + m.ball.vx * 0.3 - me.x) * direction, dy = m.ball.y + m.ball.vy * 0.3 - me.y, gap = Math.hypot(dx, dy) || 1;
        Object.assign(c, { moveX: dx / gap, moveY: dy / gap, sprint: gap > 3, pass: !!owner && owner.side !== me.side && gap < 1.5 && m.tick % 24 < 3 });
      }
      had = mine;
      m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c });
      const t = m.football.lastTackle;
      if (t && t.tick !== seen) { seen = t.tick; if (mine && spell > 180) { tackles++; out[t.outcome] = (out[t.outcome] ?? 0) + 1; } }
    }
  }
  const share = (n: number, all = ticks) => (n / Math.max(1, all) * 100).toFixed(0) + ' %';
  console.log(`${level} ${style} ${pressing.padEnd(7)} after 3 s: ${(ticks / 60 / +matches).toFixed(0)} s a match, own half ${share(own)}, nobody within 3 m ${share(alone)}, somebody on the side of the ball ${share(front)}, tackles per min ${(tackles / (ticks / 3600)).toFixed(1)} ` + ['won', 'poked', 'blocked', 'missed', 'foul'].map((k) => `${k} ${share(out[k] ?? 0, tackles)}`).join(' '));
}
