import { MATCH_TUNING as TT } from '../../src/app/core/football/tuning'; { const v = JSON.parse(process.env.FL ?? '{}'); const { normal, hard, ...r } = v; Object.assign(TT.flank as any, r); if (normal) TT.flank.notices.normal = normal; if (hard) TT.flank.notices.hard = hard; }
// A human side that always goes down its right: when is it told, after how many attacks, and how much lean
import { createNewGame } from '../../src/app/data/generators';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
import { flankLean } from '../../src/app/core/football/ai/flank';
const game = createNewGame({ managerName: 'Balance', clubName: 'Balance FC', seed: 20260809 });
const BOOST = Number(process.argv[4] ?? 0); const plan = process.argv[2] ?? 'right', N = Number(process.argv[3] ?? 12);
for (const level of ['easy', 'normal', 'hard'] as const) {
  let told = 0, toldR = 0, toldAfter: number[] = [], minutes: number[] = [], lean = 0, ticks = 0, attacks = 0, wideR = 0, wideL = 0, games = 0;
  for (let i = 0; i < N; i++) {
    const h = structuredClone(game.teams[i % 12]), a = game.teams[(i + 5) % 12]; for (const p of h.players as any[]) for (const k of Object.keys(p.attributes)) p.attributes[k] = Math.min(99, p.attributes[k] + BOOST);
    const auto = plan === 'auto';
    const m: any = new ArcadeMatch(h, a, { mode: 'play', controllerMode: auto ? 'auto' : 'human', seed: 3000 + i, fixtureId: 'h' + i, controlledTeamId: h.id, halfMinutes: 3, difficulty: level, assist: 'balanced', playerLockId: null, weather: 'clear', effects: true, inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: .18, shake: false, reducedMotion: true } } as any);
    let entered = false, last = '', count = 0, seen = 0; games++;
    for (let g = 0; !m.finished && g < 120000; g++) {
      if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay(); if (m.shootoutRun) break;
      const o = m.owner(), f = m.attackDirection('home') > 0, L = m.pitch.length, W = m.pitch.width;
      let cmd: any = EMPTY_MATCH_COMMAND;
      if (!auto) {
        if (o?.side === 'home') {
          const d = f ? o.x : L - o.x, across = (f ? o.y : W - o.y) / W, flank = plan === 'alternate' ? (Math.floor(m.elapsed / 25) % 2 ? .12 : .88) : .88;
          const wantY = d > L * .86 ? .5 : flank, dy = (wantY - across) * (f ? 1 : -1);
          const near = m.closestOpponent(o);
          cmd = { ...EMPTY_MATCH_COMMAND, moveX: f ? 1 : -1, moveY: Math.max(-1, Math.min(1, dy * 8)), sprint: true, pass: m.closestOpponent(o) < 1.6 && m.tick % 60 < 4, shoot: d > L * .84 && m.tick % 60 < 14, aimX: f ? 1 : -1, aimY: Math.max(-1, Math.min(1, dy * 4)) };
        } else cmd = { ...EMPTY_MATCH_COMMAND, moveX: Math.sign(m.ball.x - (m.actors.find((x: any) => x.player.id === m.selectedPlayerId)?.x ?? 0)), moveY: Math.sign(m.ball.y - (m.actors.find((x: any) => x.player.id === m.selectedPlayerId)?.y ?? 0)), sprint: true, pass: m.tick % 30 < 4 };
      }
      m.step(MATCH_TICK, cmd);
      const n = m.owner();
      if (n) { if (n.side !== last) entered = false; last = n.side; if (n.side === 'home') { ticks++; lean += Math.abs(flankLean(m, 'away')); const d = f ? m.ball.x : L - m.ball.x, across = (f ? m.ball.y : W - m.ball.y) / W; if (!entered && d > L * .667) { entered = true; attacks++; count++; if (across > .67) wideR++; if (across < .33) wideL++; } } }
      const ev = m.events.filter((e: any) => e.messageKey?.startsWith('match.flankSeen'));
      if (ev.length > seen) { seen = ev.length; told++; if (ev.at(-1).messageKey.endsWith('right')) toldR++; toldAfter.push(count); minutes.push(ev.at(-1).minute); }
    }
  }
  console.log(plan, level, `matches ${games} attacks/match ${(attacks / games).toFixed(1)} right ${(wideR / attacks * 100).toFixed(0)} % left ${(wideL / attacks * 100).toFixed(0)} % | told ${told} (right ${toldR}) after attacks [${toldAfter}] minutes [${minutes}] | mean lean ${(lean / ticks).toFixed(3)}`);
}
