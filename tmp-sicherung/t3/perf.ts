import { createNewGame } from '../../src/app/data/generators';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
const game = createNewGame({ managerName: 'Balance', clubName: 'Balance FC', seed: 20260809 });
const run = (i: number) => { const h = game.teams[(i * 5) % 12], a = game.teams[(i * 5 + 1 + i % 7) % 12]; const m = new ArcadeMatch(h, a, { mode: 'instant', controllerMode: 'auto', seed: 90000 + i, fixtureId: 'p' + i, controlledTeamId: h.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', effects: true, inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any);
  const at = process.cpuUsage().user; while (!m.finished) { if (m.phase === 'halftime') m.resumeSecondHalf(); if (m.phase === 'goalReplay') m.endReplay(); m.step(MATCH_TICK, EMPTY_MATCH_COMMAND); } return [(process.cpuUsage().user - at), m.tick]; };
run(0); run(1); let us = 0, ticks = 0; for (let i = 2; i < 26; i++) { const [u, t] = run(i); us += u; ticks += t; } console.log((us / ticks).toFixed(2));
