import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
// The scenario of passing-finishing.spec.ts over many seeds and three ways of aiming: jumps between men, vanish and return.
const total: Record<string, number> = {}, add = (k: string, n = 1) => { total[k] = (total[k] ?? 0) + n; };
let worst = 0;
const [from, to] = process.argv.slice(2).map(Number);
for (let seed = from; seed < to; seed++) for (const mode of ['spec', 'steady', 'free'] as const) {
  const { home, away } = createPracticeTeams();
  const match = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed, fixtureId: 'steady', controlledTeamId: home.id, halfMinutes: 3, difficulty: 'normal',
    assist: seed % 4 ? 'balanced' : 'assisted', playerLockId: null, weather: 'clear', inputDevice: 'gamepad', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  const changes: { tick: number; from: string }[] = [];
  let last = '';
  const why = () => {
    if (match.football.pendingKick) return 'kick';
    if (match.rule.phase !== 'playing') return 'whistle';
    if (match.selectedPlayerId !== match.ball.ownerId) return 'ball lost';
    const me = match.actors.find((a) => a.player.id === match.selectedPlayerId)!;
    if (!match.isHumanControlled(me)) return 'not controlled';
    const man = match.actors.find((a) => a.player.id === previous)!, input = match.previousInput, dir = match.currentAttackDirection;
    const d = Math.hypot(man.x - me.x, man.y - me.y), l = Math.hypot(input.aimX, input.aimY) || 1;
    const angle = Math.acos(((man.x - me.x) * input.aimX * dir + (man.y - me.y) * input.aimY) / l / d);
    return (match.football.passTarget ? 'target but no preview' : man.action === 'injured' || !man.active ? 'down' : d > 48 ? 'too far' : 'angle ' + (angle > 1 ? '>1' : angle.toFixed(1))) + ' held ' + (match.actionHeld.pass > 0) + (match.football.keeperHold ? ' keeper' : '') + ' ' + man.action;
  };
  let previous = '', carrier = '', lost = 0;
  for (let i = 0; i < 9000 && !match.finished; i++) {
    if (match.phase === 'halftime') match.resumeSecondHalf();
    if (match.phase === 'goalReplay') match.endReplay();
    const mine = match.ball.ownerId === match.selectedPlayerId, playing = match.rule.phase === 'playing';
    const aim = mode === 'spec' ? { aimX: 1, aimY: Math.sin(i / 400) * 0.6 } : mode === 'steady' ? { aimX: 0.8, aimY: seed % 2 ? 0.6 : -0.6 } : { aimX: Math.cos(i / 90), aimY: Math.sin(i / 90) };
    match.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...(playing && mine ? { moveX: 0.6, ...aim, pass: i % 150 > 110 } : { pass: i % 60 < 10, aimX: 1 }) });
    const shown = match.passPreview()?.actor.player.id ?? '';
    if (carrier !== match.selectedPlayerId || !mine) { changes.length = 0; carrier = match.selectedPlayerId ?? ''; } else if (shown !== previous) {
      if (changes.some((change) => change.from === shown && i - change.tick <= 30)) { if (shown && previous) add(mode + ' back'); else { add(mode + (shown ? ' lost and returned' : ' shown and gone')); lost++; } }
      changes.push({ tick: i, from: previous });
    }
    if (mine && shown) add(mode + ' aimed');
    if (mine && shown && (match.football.passTarget as { lostTick?: number })?.lostTick !== undefined) add(mode + ' grace ticks');
    if (mine && previous && !shown) add('GONE ' + why());
    if (mine && !previous && shown && changes.length > 1 && i - changes.at(-2)!.tick <= 30) add('BACK after ' + (i - changes.at(-2)!.tick > 14 ? '>14' : '<=14') + ' ' + last);
    if (previous && !shown) last = why();
    previous = shown;
  }
  if (mode === 'spec') worst = Math.max(worst, lost);
}
console.log(JSON.stringify({ ...total, worst }));
