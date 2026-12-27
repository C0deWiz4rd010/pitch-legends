import { DEFAULT_TRAINING, SITUATIONS, TRAINING_SITUATIONS, TrainingController, trainingRequest, trainingSetup } from '../../../src/app/core/football/training';
import { ArcadeMatch, MATCH_TICK } from '../../../src/app/core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../../../src/app/models/match.model';
const c = (p: Partial<MatchCommand> = {}): MatchCommand => ({ ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...p });
export function begin(situation: any, own: number, opponents: number, keeper: boolean, autoRepeat: boolean, level: any = 'normal', seed = 7) {
  const settings = { ...DEFAULT_TRAINING, situation, keeper, autoRepeat, level, players: { ...DEFAULT_TRAINING.players, [situation]: { own, opponents } } } as any;
  const r = trainingRequest(settings, seed); const m = new ArcadeMatch(r.home, r.away, { mode: 'play', controllerMode: 'human', controlledTeamId: r.home.id, halfMinutes: 8, seed, difficulty: level, assist: 'balanced', autoSwitch: 'receivers', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any);
  const t = new TrainingController(settings, m); t.start(); return { m, t, settings };
}
