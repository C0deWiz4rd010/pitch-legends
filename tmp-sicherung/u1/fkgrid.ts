import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { CHALLENGES, ChallengeController } from '../../src/app/core/football/challenges';
import { createPracticeTeams } from '../../src/app/core/football/practice';
import { ArcadeMatch, MATCH_TICK } from '../../src/app/core/services/arcade-match';
import { Rng } from '../../src/app/core/util';
import { EMPTY_MATCH_COMMAND } from '../../src/app/models/match.model';
const plain = (p: any, key: string, v: number) => { p.traitIds = []; p.talentRanks = {}; p.training = undefined; p.equipment = undefined; if (p.dna) { p.dna.signatures = []; p.dna.quirks = []; } p.morale = 65; p.form = 0; p.attributes[key] = v; };
function run(keeper: number, striker: number, wall: number, hold: number, aim: number, finesse: boolean, people: number, near: number) {
  const d = CHALLENGES.find((c) => c.id === 'freekick')!; let goals = 0;
  for (let p = 1; p <= people; p++) {
    const { home, away } = createPracticeTeams(d.seed), rng = new Rng(p * 77);
    const at = (t: any, i: number) => t.players.find((q: any) => q.id === t.formation.slots[i].playerId);
    plain(at(home, 9), 'shooting', striker); plain(at(away, 0), 'goalkeeping', keeper); for (const i of [2,3,5,6]) plain(at(away, i), 'pace', 70);
    const m = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', seed: d.seed, controlledTeamId: home.id, halfMinutes: 8, difficulty: 'normal', assist: 'balanced', weather: 'clear', inputDevice: 'keyboard', camera: { zoom: 1, lookAhead: .18, shake: false, reducedMotion: true } } as any);
    const setup = m.setupScenario.bind(m); m.setupScenario = (s) => setup({ ...s, home: s.home.map((q) => ({ ...q, x: q.x + near })), ball: { ...s.ball, x: s.ball.x + near }, away: s.away.slice(0, wall + 1) });
    const c = new ChallengeController(d, m); c.start(); let epoch = -1, t = 0, h = 0, a = 0;
    for (let i = 0; i < 60 * 200 && !c.done; i++) {
      if (m.rule.phase === 'freeKick' && epoch !== c.hud().attempt) { epoch = c.hud().attempt; t = 0; h = Math.max(2, hold + rng.normal(0, 4)); a = Math.max(-1, Math.min(1, aim + rng.normal(0, .1))); }
      t++; const shoot = m.rule.phase === 'freeKick' && t > 30 && t <= 30 + h;
      m.step(MATCH_TICK, { ...EMPTY_MATCH_COMMAND, shoot, aimX: 1, aimY: a, skill: finesse && m.rule.phase === 'freeKick' }); c.afterStep();
    }
    goals += c.outcome().score;
  }
  return goals / people / 5 * 100;
}
if (!isMainThread) parentPort!.on('message', (j: any[]) => parentPort!.postMessage((run as any)(...j)));
else {
  const keepers = process.argv[2].split(',').map(Number), striker = Number(process.argv[3]), walls = process.argv[4].split(',').map(Number), people = Number(process.argv[5]);
  const jobs: any[] = [], labels: string[] = [];
  for (const finesse of [false, true]) for (const hold of [16, 28, 42]) for (const aim of [-.9, -.6, .6, .9]) { labels.push(`${finesse ? 'fin' : 'pln'} h${hold} a${aim}`); for (const near of [0, 3]) for (const w of walls) for (const k of keepers) jobs.push([k, striker, w, hold, aim, finesse, people, near]); }
  const out: number[] = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(8, availableParallelism()) }, () => new Promise<void>((ok) => { const w = new Worker(new URL(import.meta.url)); let j = next++; w.on('message', (r) => { out[j] = r; if (next >= jobs.length) { void w.terminate(); ok(); return; } j = next++; w.postMessage(jobs[j]); }); w.postMessage(jobs[j]); })));
  const per = 2 * walls.length * keepers.length; console.log('walls', walls.join(), 'keepers', keepers.join(), 'striker', striker);
  labels.forEach((l, i) => console.log(l.padEnd(16), out.slice(i * per, i * per + per).map((v) => v.toFixed(0).padStart(4)).join('')));
}
