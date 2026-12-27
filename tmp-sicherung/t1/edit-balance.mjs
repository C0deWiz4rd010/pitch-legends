import { readFileSync, writeFileSync } from 'node:fs';
const file = 'tools/balance-check.ts';
let s = readFileSync(file, 'utf8');
const swap = (a, b) => { if (s.split(a).length !== 2) throw new Error('not once: ' + a); s = s.replace(a, () => b); };
swap(`import { Team } from '../src/app/models/team.model';

const count = Math.max(1, Number(process.argv[2]) || 500);
// node tmp/balance-check.mjs 500 --effects off  ->  plain attributes, to compare with the effect pipeline
const effects = !process.argv.includes('--effects=off') && !(process.argv.includes('--effects') && process.argv[process.argv.indexOf('--effects') + 1] === 'off');
`, `import { Team } from '../src/app/models/team.model';
import { applyManagerPhilosophy } from '../src/app/data/generators';
import { smallSidedTeam } from '../src/app/core/football/small-sided';
import { Difficulty, TacticalPhilosophy } from '../src/app/models/game.model';
import { StyleSums, measureStyle, styleReport } from './balance-styles';

/**
 * node tmp/balance-check.mjs [matches] [--effects off]   the balance check: mirrored teams on the full pitch, with its limits.
 *
 * With one of these it only measures, for both sides apart, and has no limits. The side in question plays home and away in turn:
 *   --difficulty easy|normal|hard   that level against a side that plays at the normal one, as in a match of the player's club
 *   --small                         five a side in the cage
 *   --gap [points]                  every attribute of one squad raised and of the other lowered by half of it (20)
 *   --styles [possession,counter]   each tactical philosophy (all five) against its balanced double
 * They can be combined. Matches: 300, with styles 80 for each of them.
 */
const option = (name: string): string | undefined => {
  const at = process.argv.findIndex((arg) => arg === \`--\${name}\` || arg.startsWith(\`--\${name}=\`));
  if (at < 0) return undefined;
  const inline = process.argv[at].split('=')[1], next = process.argv[at + 1];
  return inline ?? (next && !next.startsWith('--') ? next : '');
};
// The npm script always passes 500 first: a number after the options counts more.
const numbers = process.argv.slice(2).filter((arg, index, all) => /^\\d+$/.test(arg) && all[index - 1] !== '--gap').map(Number);
const measuring = ['difficulty', 'small', 'gap', 'styles'].some((name) => option(name) !== undefined);
const count = Math.max(1, measuring ? numbers.filter((value) => value !== 500).at(-1) ?? (option('styles') === undefined ? 300 : 80) : numbers[0] || 500);
// Plain attributes, to compare with the effect pipeline.
const effects = option('effects') !== 'off';
`);
swap(`interface Totals {`, `interface Totals {`);
swap(`{ kind: 'telemetry'; variant: Variant };`, `{ kind: 'telemetry'; variant: Variant } | { kind: 'sides'; style: TacticalPhilosophy; from: number; to: number };`);
swap(`const runJob = (job: Job): Totals | Telemetry => job.kind === 'matches' ? playMatches(job.from, job.to) : measure(VARIANTS[job.variant]);`,
`/** The two sides of a measuring run: the one with the level, the better squad or the style, and the other. */
type Sides = [StyleSums, StyleSums];
function playSides(style: TacticalPhilosophy, from: number, to: number): Sides {
  const difficulty = (option('difficulty') || 'normal') as Difficulty, gap = option('gap') === undefined ? 0 : Number(option('gap')) || 20, smallSided = option('small') !== undefined;
  const squad = (team: Team, points: number, philosophy: TacticalPhilosophy): Team => {
    const side = smallSided ? smallSidedTeam(team) : structuredClone(team);
    applyManagerPhilosophy(side, philosophy);
    if (points) for (const { attributes } of side.players) for (const key of Object.keys(attributes) as (keyof typeof attributes)[]) attributes[key] = Math.min(99, Math.max(1, attributes[key] + points));
    return side;
  };
  const parts: Sides[] = [];
  for (let index = from; index < to; index++) {
    const first = index % 2 === 0;
    const one = squad(first ? home : away, gap / 2, style), other = squad(first ? away : home, -gap / 2, 'balanced');
    const result = measureStyle(first ? one : other, first ? other : one, {
      mode: 'instant', controllerMode: 'auto', seed: 90_000 + index, fixtureId: \`sides-\${index}\`, controlledTeamId: other.id, halfMinutes: 3, difficulty, assist: 'balanced',
      playerLockId: null, weather: 'clear', effects, smallSided, inputDevice: 'ai', camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
    });
    parts.push(first ? [result.home, result.away] : [result.away, result.home]);
  }
  return addSides(parts);
}
function addSides(parts: Sides[]): Sides {
  const add = (all: StyleSums[]) => all.reduce((sum, part) => Object.fromEntries(Object.entries(sum).map(([key, value]) => [key, value + part[key as keyof StyleSums]])) as StyleSums);
  return [add(parts.map(([one]) => one)), add(parts.map(([, other]) => other))];
}

type Outcome = Totals | Telemetry | Sides;
const runJob = (job: Job): Outcome => job.kind === 'matches' ? playMatches(job.from, job.to) : job.kind === 'sides' ? playSides(job.style, job.from, job.to) : measure(VARIANTS[job.variant]);`);
swap(`} else await main();`, `} else await (measuring ? sidesMain() : main());`);
s = s.replaceAll(`(Totals | Telemetry)[]`, `Outcome[]`);
swap(`(result: Totals | Telemetry) =>`, `(result: Outcome) =>`);
swap(`Math.min(jobs.length, Math.max(1, availableParallelism() - 3))`, `Math.min(jobs.length, 12, Math.max(1, availableParallelism() - 3))`);
swap(`async function main(): Promise<void> {`, `async function sidesMain(): Promise<void> {
  const chosen = option('styles'), all: TacticalPhilosophy[] = ['balanced', 'possession', 'gegenpress', 'counter', 'low-block'];
  const styles = chosen === undefined ? all.slice(0, 1) : chosen ? chosen.split(',') as TacticalPhilosophy[] : all, block = 5, jobs: (Job & { kind: 'sides' })[] = [];
  for (const style of styles) for (let from = 0; from < count; from += block) jobs.push({ kind: 'sides', style, from, to: Math.min(count, from + block) });
  const results = await runJobs(jobs) as Sides[];
  const report: Record<string, unknown> = {};
  for (const style of styles) {
    const [one, other] = addSides(results.filter((_, index) => jobs[index].style === style));
    report[style] = { averageGoals: round((one.goals + other.goals) / count), side: styleReport(one), other: styleReport(other) };
  }
  console.log(\`\${count} matches each, \${process.argv.slice(2).filter((arg) => !/^\\d+$/.test(arg) || arg === option('gap')).join(' ')}, \${Math.round((performance.now() - started) / 1000)} s\`);
  // One row for each figure, one pair of columns (the side in question / the other) for each style.
  const rows = Object.keys(styleReport(results[0][0])) as (keyof ReturnType<typeof styleReport>)[];
  const cell = (style: string, row: typeof rows[number]) => { const { side, other } = report[style] as { side: Record<string, unknown>; other: Record<string, unknown> }; return \`\${[side[row]].flat().join(' ')} | \${[other[row]].flat().join(' ')}\`; };
  console.log(['average goals'.padEnd(20), ...styles.map((style) => \`\${style} \${(report[style] as { averageGoals: number }).averageGoals}\`.padEnd(38))].join(''));
  for (const row of rows) console.log([row.padEnd(20), ...styles.map((style) => cell(style, row).padEnd(38))].join(''));
}

async function main(): Promise<void> {`);
writeFileSync(file, s);
