import { writeFileSync } from 'node:fs';
import { ArcadeMatch, MATCH_TICK } from '@engine/app/core/services/arcade-match';
import { createNewGame } from '@engine/app/data/generators';
import { EMPTY_MATCH_COMMAND } from '@engine/app/models/match.model';
import { smallSidedTeam } from '@engine/app/core/football/small-sided';
const CASES: any[] = [...[101, 202, 303, 404, 505, 606].map((seed) => ({ name: `auto-${seed}`, config: { seed } })),
  { name: 'auto-easy', config: { seed: 707, difficulty: 'easy' } }, { name: 'auto-hard', config: { seed: 808, difficulty: 'hard' } }, { name: 'auto-rain', config: { seed: 909, weather: 'rain' } }, { name: 'auto-snow', config: { seed: 1010, weather: 'snow' } },
  { name: 'auto-small', config: { seed: 1111, smallSided: true }, smallSided: true }, { name: 'auto-no-effects', config: { seed: 1212, effects: false } },
  ...['assisted', 'balanced', 'manual'].map((assist, i) => ({ name: `play-${assist}`, scripted: true, ticks: 9000, config: { seed: 1300 + i, mode: 'play', controllerMode: 'human', inputDevice: 'keyboard', assist } }))];
const cmd = (tick: number): any => ({ ...EMPTY_MATCH_COMMAND, moveX: tick % 240 < 150 ? 1 : -0.4, moveY: tick % 180 < 90 ? 0.35 : -0.45, aimX: 1, aimY: tick % 300 < 150 ? -0.3 : 0.3, sprint: tick % 120 < 50, pass: tick % 210 >= 32 && tick % 210 < 38, through: tick % 530 >= 300 && tick % 530 < 306,
  lob: tick % 710 >= 400 && tick % 710 < 412, shoot: tick % 480 >= 250 && tick % 480 < 262, skill: tick % 390 >= 120 && tick % 390 < 124, modifier: tick % 900 >= 600 && tick % 900 < 700, device: 'keyboard' });
const out: any = {};
for (const t of CASES) {
  const game = createNewGame({ managerName: 'Golden', clubName: 'Golden FC', seed: 4711 }); let [home, away] = game.teams;
  if (t.smallSided) { home = smallSidedTeam(home); away = smallSidedTeam(away); }
  const m = new ArcadeMatch(home, away, { mode: 'instant', controllerMode: 'auto', seed: 1, fixtureId: `golden-${t.name}`, controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true }, ...t.config } as any);
  const line: string[] = []; let sentAt = -1;
  for (let k = 0; k < (t.ticks ?? 150000) && !m.finished; k++) {
    if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay();
    m.step(MATCH_TICK, t.scripted ? cmd(k) : EMPTY_MATCH_COMMAND);
    let s = m.ball.x * 3 + m.ball.y * 7 + m.ball.vx; for (const a of m.actors) s = s * 1.0000001 + a.x * 1.3 + a.y * 0.7 + a.stamina;
    line.push(String(s)); if (sentAt < 0 && (m.football as any).settled?.sent) sentAt = k;
  }
  out[t.name] = { line, sentAt, score: `${m.homeScore}:${m.awayScore}`, hash: m.stateHash() };
}
writeFileSync(process.argv[2], JSON.stringify(out));
