// Every challenge on its fixed seed with simple ways to play. node challenge-lab.mjs [id,id] [seeds: other seeds to try for penalty]
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { CHALLENGES, ChallengeController, medalFor } from '../../src/app/core/football/challenges';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
type Way = { name: string; hold: number; aim: (n: number, m: ArcadeMatch) => number; extra?: any; approach?: number; gap?: number };
const alt = (v: number) => (n: number) => n % 2 ? v : -v;
const away = (v: number) => (_: number, m: ArcadeMatch) => { const k = m.actors.find((a) => a.active && a.side === 'away' && a.player.positionGroup === 'GK'); return k && k.y > 34 ? -v : v; };
const WAYS: Way[] = [];
for (const hold of [4, 8, 14, 28, 40, 54]) for (const [n, aim] of [['mid', () => 0], ['+.5', () => 0.5], ['-.5', () => -0.5], ['+.8', () => 0.8], ['-.8', () => -0.8], ['+1', () => 1], ['-1', () => -1], ['alt', alt(0.8)], ['away', away(0.8)]] as [string, any][]) WAYS.push({ name: `hold ${hold} ${n}`, hold, aim });
function run(id: string, seed: number, w: Way): number {
  const definition = CHALLENGES.find((c) => c.id === id)!; const { home, away } = createPracticeTeams(CFG.teamSeed ? seed : undefined as any);
  const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed, fixtureId: 'challenge', controlledTeamId: home.id, halfMinutes: 8, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } } as any);
  const c = new ChallengeController(definition, m); c.start();
  let held = 0, attempt = 0, wait = 0;
  for (let t = 0; t < 60 * 200 && !c.done; t++) {
    const now = c.hud().attempt; if (now !== attempt) { attempt = now; held = 0; wait = 0; }
    wait++;
    const me = m.actors.find((a) => a.player.id === m.selectedPlayerId)!; const cmd: any = {};
    const ready = id === 'finishing' ? 105 - me.x <= (w.approach ?? 99) && m.ball.ownerId === me.player.id : m.rule.phase !== 'playing';
    if (id === 'finishing' && w.approach && 105 - me.x > w.approach) Object.assign(cmd, { moveX: 1, moveY: (34 - me.y) / 20, sprint: !!w.extra?.sprint });
    if (ready && wait > 30 && held <= w.hold) { held++; Object.assign(cmd, { shoot: held <= w.hold, aimX: 1, aimY: w.aim(attempt, m), ...(w.extra?.curl ? { skill: true } : {}), ...(w.extra?.lob ? { lob: true, skill: true } : {}) }); }
    m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, device: 'keyboard', ...cmd }); c.afterStep();
  }
  return c.outcome().score;
}
for (const w of [...WAYS]) if (process.argv[2]?.includes("freekick")) WAYS.push({ ...w, name: w.name + " curl", extra: { curl: true } });
const CFG = { teamSeed: true };
const ids = (process.argv[2] ?? 'penalty,freekick,finishing').split(','), seeds = process.argv[3]?.split(',').map(Number);
for (const id of ids) {
  const d = CHALLENGES.find((c) => c.id === id)!;
  for (const seed of seeds ?? [d.seed]) {
    const ways = id === 'finishing' ? [...WAYS, ...[18, 14, 11].flatMap((approach) => WAYS.filter((w) => w.hold < 40).map((w) => ({ ...w, name: `to ${approach} ${w.name}`, approach })))] : WAYS;
    const scores = ways.map((w) => run(id, seed, w)), medal = (g: string | null) => scores.filter((s) => medalFor(d, s) === g).length;
    const at = (pred: (w: Way) => boolean) => ways.map((w, i) => [w, scores[i]] as const).filter(([w]) => pred(w)).map(([w, s]) => `${w.name.replace('hold ', 'h')}=${s}`).join(' ');
    console.log(`${id} seed ${seed}: gold ${medal('gold')} silver ${medal('silver')} bronze ${medal('bronze')} none ${medal(null)} of ${ways.length}; middle: ${at((w) => w.name.endsWith('mid') && !w.approach)}; mean ${(scores.reduce((a, b) => a + b) / scores.length).toFixed(2)}`);
    if (!seeds) console.log('  best: ' + ways.map((w, i) => [w.name, scores[i]] as const).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([n, s]) => `${n}=${s}`).join(', '));
  }
}
