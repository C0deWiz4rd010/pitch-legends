import { Attempt, GoalKind, GoalWatch, countKinds, goalKind } from '../../tools/goal-kinds';
import { FULL_PITCH, SMALL_PITCH } from './core/football/match-types';
import { createPracticeTeams } from './core/football/practice';
import { setupScenario } from './core/football/scenario';
import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { EMPTY_MATCH_COMMAND, MatchConfig } from './models/match.model';

const CAMERA = { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true };
function match(config: Partial<MatchConfig> = {}): ArcadeMatch {
  const { home, away } = createPracticeTeams();
  return new ArcadeMatch(home, away, {
    mode: 'instant', controllerMode: 'auto', seed: 5, controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai', camera: CAMERA, ...config,
  });
}
function playOut(m: ArcadeMatch, step: (m: ArcadeMatch) => void): void {
  for (let guard = 0; !m.finished && guard < 150_000; guard++) {
    if (m.phase === 'halftime') m.resumeSecondHalf();
    if (m.phase === 'goalReplay') m.endReplay();
    step(m);
  }
}

describe('kinds of goals', () => {
  const box: Attempt = { depth: 9, aside: 3 }, byline = { depth: 6, aside: 14, cross: false, high: false };
  const cases: [string, Attempt, GoalKind][] = [
    ['with defenders in front of him', box, 'rest'],
    ['alone before the keeper', { ...box, alone: true }, 'oneOnOne'],
    ['from outside the area, even alone', { depth: 21, aside: 3, alone: true }, 'longShot'],
    ['from beside the area', { depth: 10, aside: 24 }, 'longShot'],
    ['a header without a cross', { ...box, header: true }, 'cross'],
    ['after a cross from far out', { ...box, pass: { depth: 20, aside: 25, cross: true, high: true } }, 'cross'],
    ['after a through ball', { ...box, alone: true, pass: { depth: 30, aside: 4, cross: false, high: false } }, 'oneOnOne'],
    ['pulled back from the goal line', { ...box, alone: true, pass: byline }, 'cutBack'],
    ['pulled back as a low cross', { ...box, pass: { ...byline, cross: true } }, 'cutBack'],
    ['square along the goal area', { depth: 7, aside: 3, pass: { ...byline, cross: true } }, 'cross'],
    ['lifted back from the goal line', { ...box, pass: { ...byline, cross: true, high: true } }, 'cross'],
    ['the second ball', { ...box, header: true, rebound: true }, 'rebound'],
    ['the second ball of a corner', { ...box, rebound: true, from: 'corner' }, 'corner'],
    ['from the spot', { depth: 11, aside: 0, alone: true, from: 'penalty' }, 'penalty'],
  ];
  it.each(cases)('%s', (_, attempt, kind) => expect(goalKind(attempt, FULL_PITCH)).toBe(kind));

  it('measures the cage with its own area', () => {
    expect(goalKind({ depth: 8, aside: 1, alone: true }, SMALL_PITCH)).toBe('longShot');
    expect(goalKind({ depth: 5, aside: 1, alone: true }, SMALL_PITCH)).toBe('oneOnOne');
  });

  it('watches a whole match without changing it and gives every goal and shot one kind', () => {
    let goals = 0;
    for (const seed of [5, 6, 7]) {
      const plain = match({ seed }), seen = match({ seed }), watch = new GoalWatch(seen);
      playOut(plain, (m) => m.step(MATCH_TICK, EMPTY_MATCH_COMMAND));
      playOut(seen, () => watch.step(MATCH_TICK, EMPTY_MATCH_COMMAND));
      expect(seen.stateHash()).toBe(plain.stateHash());
      expect(seen.rng.snapshot()).toBe(plain.rng.snapshot());
      expect(watch.goals.length).toBe(seen.homeScore + seen.awayScore);
      expect(watch.shots.length).toBe(seen.shotLog.length);
      goals += Object.values(countKinds([watch])).reduce((sum, { goals: count }) => sum + count, 0);
      expect(watch.goals.filter(({ carried }) => carried).length + watch.shots.length).toBeGreaterThanOrEqual(watch.goals.filter(({ ownGoal }) => !ownGoal).length);
    }
    expect(goals).toBeGreaterThan(0);
  });

  it('knows a man who runs into the goal with the ball', () => {
    const m = match({ mode: 'play', controllerMode: 'human', inputDevice: 'keyboard' }), watch = new GoalWatch(m);
    setupScenario(m, { home: [{ index: 9, x: 90, y: 34 }], away: [{ index: 2, x: 70, y: 34 }], ball: { x: 90.6, y: 34, owner: { side: 'home', index: 9 } } });
    for (let tick = 0; tick < 300 && !watch.goals.length; tick++) watch.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', moveX: 1, sprint: true });
    expect(watch.goals).toMatchObject([{ side: 'home', kind: 'oneOnOne', carried: true, ownGoal: false }]);
    expect(watch.shots).toEqual([]);
  });

  it('knows a penalty and what follows it', () => {
    const kinds = new Set<GoalKind>();
    for (let seed = 1; seed <= 12; seed++) {
      const m = match({ seed }), watch = new GoalWatch(m);
      setupScenario(m, { home: [{ index: 9, x: 93, y: 34 }, { index: 10, x: 86, y: 40 }], away: [{ index: 0, x: 104, y: 34 }], ball: { x: 94, y: 34 }, restart: { phase: 'penalty', side: 'home' } });
      for (let tick = 0; tick < 600 && !watch.goals.length; tick++) watch.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
      expect(watch.taken.penalty).toBe(1);
      expect(watch.shots[0].kind).toBe('penalty');
      for (const { kind } of watch.shots.slice(1)) kinds.add(kind);
    }
    expect(kinds.has('penalty')).toBe(false);
  });
});
