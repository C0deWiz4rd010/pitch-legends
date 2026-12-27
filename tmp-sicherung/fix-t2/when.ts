import { ArcadeMatch, MATCH_TICK } from '@engine/app/core/services/arcade-match';
import { createPracticeTeams } from '@engine/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '@engine/app/models/match.model';
const make = (seed: number, d: string, i = 0, id = 'rev') => { const { home, away } = createPracticeTeams(); return new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed, fixtureId: id, halfMinutes: 3, difficulty: d, assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true }, controlledTeamId: i % 2 ? away.id : home.id } as any) as any; };
if (process.argv[2] === 'straight') for (const seed of [1, 2, 3]) { const m = make(seed, 'hard'); m.rule = { ...m.rule, phase: 'playing', restartSide: null }; m.phase = 'firstHalf'; m.tick = 200; m.football.settled = null;
  const me = m.actors.filter((a: any) => a.side === 'home')[9]; m.selectedPlayerId = me.player.id; Object.assign(me, { x: 20, y: 34, vx: 0, vy: 0, stamina: 100 }); Object.assign(m.ball, { x: 20.5, y: 34, z: .11, vx: 0, vy: 0, vz: 0, ownerId: me.player.id, lastTouch: 'home', lastTouchPlayerId: me.player.id });
  let was = false, s0: any; const log: string[] = [];
  for (let i = 0; i < 700 && me.x < 80; i++) { for (const o of m.actors) if (o !== me) { o.tackleCooldown = 1; if (o.side === 'away') Object.assign(o, { x: 98, y: 5 + (m.actors.indexOf(o) % 11) * 5.5, vx: 0, vy: 0 }); } m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', moveX: 1 }); const s = m.football.settled;
    if (s && s.goalTick !== s0) { log.push(`t${i} x${me.x.toFixed(1)} v${me.vx.toFixed(1)} gain ${s.sinceTick === m.tick ? 'reset' : 'slow'}`); s0 = s.goalTick; } if (!!s?.sent !== was) { was = !!s?.sent; log.push(`${was ? 'SENT' : 'off'} t${i} x${me.x.toFixed(1)}`); } }
  console.log(seed, log.join(' | ')); }
else { // the long spell: solo-check seeds
  const [, , , d, div, limit] = process.argv;
  for (let g = 0; g < 40; g++) { const m = make(7000 + g, d, g, 'solo'); let run = 0; let rec: string[] = [];
    for (let k = 0; !m.finished && k < 60000; k++) { if (m.phase === 'halftime') { m.resumeSecondHalf(); continue; } if (m.phase === 'goalReplay') { m.endReplay(); continue; }
      const me = m.actors.find((a: any) => a.player.id === m.selectedPlayerId)!, dir = m.attackDirection(m.controlledSide), owner = m.owner(), playing = m.rule.phase === 'playing' || m.rule.phase === 'advantage'; let c: any;
      if (!playing) c = { pass: m.tick % 40 < 12, shoot: m.rule.phase === 'penalty' && m.tick % 60 < 30, aimX: 1, aimY: m.rule.phase === 'penalty' ? 0.8 : 0 };
      else if (owner === me) c = { moveX: Math.cos(m.tick / +div), moveY: Math.sin(m.tick / +div), sprint: true, jockey: false };
      else { const dx = (m.ball.x + m.ball.vx * 0.3 - me.x) * dir, dy = m.ball.y + m.ball.vy * 0.3 - me.y, q = Math.hypot(dx, dy) || 1; c = { moveX: dx / q, moveY: dy / q, sprint: q > 3, pass: !!owner && owner.side !== me.side && q < 1.5 && m.tick % 24 < 3 }; }
      if (owner === me && playing) { run++; if (run % 60 === 0) { const s = m.football.settled, f = s?.sent && m.actors.find((a: any) => a.player.id === s.sent[0]); rec.push(`${run / 60}s ${me.player.positionGroup}(${me.x.toFixed(0)},${me.y.toFixed(0)}) v${Math.hypot(me.vx, me.vy).toFixed(1)} ${s?.sent ? `sent d=${f ? Math.hypot(f.x - me.x, f.y - me.y).toFixed(1) : '?'} ${f?.action}` : '-'} hold=${m.football.keeperHold?.id === me.player.id} last=${m.football.lastTackle && m.tick - m.football.lastTackle.tick < 60 ? m.football.lastTackle.outcome : '-'} active=${m.actors.filter((a: any) => a.active && a.side !== me.side).length}`); } }
      else { if (run > +limit * 60) console.log('game', g, (run / 60).toFixed(1), 's\n' + rec.join('\n')); run = 0; rec = []; }
      m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...c }); } } }
