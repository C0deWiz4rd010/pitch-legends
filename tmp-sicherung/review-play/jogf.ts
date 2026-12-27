import { ArcadeMatch, MATCH_TICK } from '@engine/app/core/services/arcade-match';
import { createPracticeTeams } from '@engine/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '@engine/app/models/match.model';
// What the tackles on a man who jogs in a circle come to: how many are credited as won while he still has the ball at the end of the same tick.
const div = +process.argv[2], sprint = process.argv[3] === 'sprint', level = process.argv[4] ?? 'normal', games = +(process.argv[5] ?? 8);
const out: any = {}; let won = 0, keepsSame = 0, keepsHalf = 0, sentTicks = 0, ticks = 0, printed = false, bySent = 0, stats = 0;
for (let g = 0; g < games; g++) {
  const { home, away } = createPracticeTeams();
  const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: 17000 + g, fixtureId: 'solo', controlledTeamId: g % 2 ? away.id : home.id, halfMinutes: 3, difficulty: level as never, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  let run = 0; const pend: [number, string][] = []; let log: string[] = [];
  for (let k = 0; !m.finished && k < 60000; k++) {
    if (m.phase === 'halftime') { m.resumeSecondHalf(); continue; } if (m.phase === 'goalReplay') { m.endReplay(); continue; }
    const me = m.actors.find((a) => a.player.id === m.selectedPlayerId)!, d = m.attackDirection(m.controlledSide), owner = m.owner(), playing = m.rule.phase === 'playing' || m.rule.phase === 'advantage';
    let c: any;
    if (!playing) c = { pass: m.tick % 40 < 12, shoot: m.rule.phase === 'penalty' && m.tick % 60 < 30, aimX: 1, aimY: 0 };
    else if (owner === me) c = { moveX: 1, moveY: Math.max(-1, Math.min(1, (m.pitch.width / 2 - me.y) / 12)) * 0.4, sprint, ...((d > 0 ? m.pitch.length - me.x : me.x) < 16 ? { shoot: m.tick % 60 < 30, aimX: 1, aimY: 0.8 } : {}) };
    else { const dx = (m.ball.x + m.ball.vx * 0.3 - me.x) * d, dy = m.ball.y + m.ball.vy * 0.3 - me.y, q = Math.hypot(dx, dy) || 1; c = { moveX: dx / q, moveY: dy / q, sprint: q > 3, pass: !!owner && owner.side !== me.side && q < 1.5 && m.tick % 24 < 3 }; }
    const had = owner === me && playing, before = m.stats(m.controlledSide === 'home' ? 'away' : 'home').tacklesWon;
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c });
    const after = m.stats(m.controlledSide === 'home' ? 'away' : 'home').tacklesWon, t = m.football.lastTackle, same = m.owner() === me;
    if (had) { ticks++; if (m.football.settled?.sent) sentTicks++; run++; } else if (!same) { run = 0; log = []; }
    if (had && t && t.tick >= m.tick - 1 && t.outcome) { const key = `${t.outcome}${same ? ' keeps' : ' loses'}`; if (out.last !== t.tick) { out.last = t.tick; out[key] = (out[key] ?? 0) + 1; if (m.football.settled?.sent?.includes(t.actorId)) bySent++; const a = m.actors.find((x) => x.player.id === t.actorId)!; log.push(`t${m.tick} ${key} sent0=${m.football.settled?.sent?.[0] === t.actorId} gapMan ${Math.hypot(a.x - me.x, a.y - me.y).toFixed(2)} ballFromMan ${Math.hypot(m.ball.x - me.x, m.ball.y - me.y).toFixed(2)} pace ${Math.hypot(me.vx, me.vy).toFixed(1)}`); } }
    if (had && after > before) { won++; if (same) keepsSame++; }
    if (run > 1200 && !printed) { printed = true; console.log(`game ${g}: 20 s on the ball, last tackles:\n` + log.slice(-14).join('\n')); }
  }
}
delete out.last; console.log('tacklesWon and own rating per match are in credited', { secondsPerSpell: 0, div, sprint, level, games, credited: won, stillHisInTheSameTick: keepsSame, sentShare: (sentTicks / ticks).toFixed(2), bySent, out });
