import { smallSidedTeam } from '@core/football/small-sided';
import { ArcadeMatch, MATCH_TICK } from '@core/services/arcade-match';
import { createPracticeTeams } from '@core/football/practice';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
// Real time until a standing man has lost the ball: a ball poked loose that comes back to the same man counts on.
const [cells, styles, n] = process.argv.slice(2);
for (const cell of cells.split(',')) for (const style of styles.split(',')) {
  const [level, pressing] = cell.split(':');
  let parts = 0; const holds: number[] = [], frags: number[] = []; let dueMiss = 0, dueHit = 0, delay = 0, staleTicks = 0, sentTicks = 0, downFirst = 0;
  for (let index = 0; index < +n; index++) {
    let { home, away } = createPracticeTeams(); if (level === 'small') { home = smallSidedTeam(home); away = smallSidedTeam(away); }
    if (pressing) (index % 2 ? home : away).tactics.pressing = pressing as never;
    const m: any = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: 7000 + index, fixtureId: 'solo', controlledTeamId: index % 2 ? away.id : home.id, halfMinutes: 3, smallSided: level === 'small',
      difficulty: (level === 'small' ? 'normal' : level) as never, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as never);
    let had = false, frag = 0, holder = '', start = 0, last = 0;
    const end = () => { if (holder) { const h = (last - start) / 60; holds.push(h); if (h > 12) { const a = m.actors.find((q: any) => q.player.id === holder)!; console.log('  long', h.toFixed(1), 'seed', index, a.player.positionGroup, 'at', a.x.toFixed(1), a.y.toFixed(1), 'ball', m.ball.x.toFixed(1), m.ball.y.toFixed(1), 'sent', JSON.stringify(m.football.settled?.sent?.map((id: string) => { const z = m.actors.find((q: any) => q.player.id === id)!; return [z.player.positionGroup, Math.round(z.stamina), +(z.x - a.x).toFixed(1), +(z.y - a.y).toFixed(1)]; }))); } } holder = ''; };
    for (let guard = 0; !m.finished && guard < 60_000; guard++) {
      if (m.phase === 'halftime') { end(); m.resumeSecondHalf(); continue; }
      if (m.phase === 'goalReplay') { end(); m.endReplay(); continue; }
      const c: any = {}, me = m.actors.find((a: any) => a.player.id === m.selectedPlayerId)!, direction = m.attackDirection(m.controlledSide), owner = m.owner(), mine = owner === me;
      const live = m.rule.phase === 'playing' || m.rule.phase === 'advantage';
      if (!live) { end(); Object.assign(c, { pass: m.tick % 40 < 12, shoot: m.rule.phase === 'penalty' && m.tick % 60 < 30, aimX: 1, aimY: m.rule.phase === 'penalty' ? 0.8 : 0 }); }
      else if (mine) { c.jockey = style === 'shield'; }
      else {
        const dx = (m.ball.x + m.ball.vx * 0.3 - me.x) * direction, dy = m.ball.y + m.ball.vy * 0.3 - me.y, gap = Math.hypot(dx, dy) || 1;
        Object.assign(c, { moveX: dx / gap, moveY: dy / gap, sprint: gap > 3, pass: !!owner && owner.side !== me.side && gap < 1.5 && m.tick % 24 < 3 });
      }
      const inHand = m.football.keeperHold?.id === me.player.id;
      if (live && mine && !inHand) { frag = had ? frag + 1 : 1; if (holder !== me.player.id) { end(); holder = me.player.id; start = m.tick; } last = m.tick; }
      if (had && !(live && mine && !inHand)) { frags.push(frag / 60); parts++; }
      if (owner && !mine) end();
      had = live && mine && !inHand;
      m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c });
      const s = m.football.settled;
      if (s && m.rule.phase === 'playing') {
        const patience: any = { easy: 420, normal: 150, hard: 110 }, side = m.actors.find((a: any) => a.player.id === s.id)!.side;
        const over = m.tick - s.sinceTick - patience[m.aiLevel(m.opposite(side))];
        if (side === m.controlledSide && over >= 0) {
          if (over % 90 === 0) m.ball.ownerId === s.id ? dueHit++ : dueMiss++;
          if (m.ball.ownerId === s.id) { if (!s.sent) delay++; else { sentTicks++; if (['injured'].includes(m.actors.find((a: any) => a.player.id === s.sent[0])!.action)) downFirst++; } }
        }
      }
    }
  }
  const st = (v: number[]) => { v.sort((a, b) => a - b); return `n ${v.length} mean ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)} p95 ${v[Math.floor(v.length * .95)]?.toFixed(1)} max ${v.at(-1)?.toFixed(1)} over12 ${(v.filter((x) => x > 12).length / v.length * 100).toFixed(1)}%`; };
  console.log(`${cell} ${style} | pieces: ${st(frags)} | until really lost: ${st(holds)} | thinks on time ${dueHit}, missed ${dueMiss}, on the ball with nobody sent though due ${(delay / 60).toFixed(0)} s, sent ${(sentTicks / 60).toFixed(0)} s, first man down ${(downFirst / 60).toFixed(0)} s`);
}
