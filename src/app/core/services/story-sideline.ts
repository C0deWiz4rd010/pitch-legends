import type { MatchConfig, MatchResult } from '../../models/match.model';
import type { StoryMatch } from '../../models/story-mode.model';
import type { StoryKickoff } from '../story/match';
import { ArcadeMatch, MATCH_TICK } from './arcade-match';
import type { HeadlessMatchRequest } from './match-engine.service';

/** The match as the team plays it alone: same engine, same weather, same seed, no pictures. */
export function sidelineConfig(match: StoryMatch, kick: StoryKickoff): MatchConfig {
  return {
    // The same occasion as on the match page: neighbours are a derby, and a match that may end in penalties is a big one.
    knockout: match.knockout, derby: match.derby, bigMatch: match.knockout, smallSided: match.small, weather: match.weather, seed: kick.seed, fixtureId: `story-${match.id}`, controlledTeamId: kick.ourId, mode: 'instant', controllerMode: 'auto', halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, inputDevice: 'ai',
    camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  };
}

/** In a worker where there is one, otherwise in small portions so that the page stays alive. */
export function playAlone(match: StoryMatch, kick: StoryKickoff): Promise<MatchResult> {
  const request: HeadlessMatchRequest = { home: kick.home, away: kick.away, week: 1, config: sidelineConfig(match, kick) };
  return new Promise((resolve) => {
    let worker: Worker | null = null;
    const here = (): void => { worker?.terminate(); worker = null; inPortions(request, resolve); };
    if (typeof Worker === 'undefined') { here(); return; }
    try {
      worker = new Worker(new URL('./match.worker', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<MatchResult>) => { worker?.terminate(); resolve(data); };
      worker.onerror = here;
      worker.postMessage(request);
    } catch { here(); }
  });
}

function inPortions(request: HeadlessMatchRequest, done: (result: MatchResult) => void): void {
  const match = new ArcadeMatch(request.home, request.away, request.config, request.config.halfMinutes, request.config.seed, request.config.difficulty, 0);
  const run = (): void => {
    for (let i = 0; i < 720 && !match.finished; i++) {
      if (match.phase === 'halftime') match.resumeSecondHalf();
      if (match.phase === 'goalReplay') match.endReplay();
      match.step(MATCH_TICK);
    }
    if (match.finished) done(match.result()); else setTimeout(run, 0);
  };
  run();
}
