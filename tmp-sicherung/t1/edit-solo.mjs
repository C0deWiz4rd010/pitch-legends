import { readFileSync, writeFileSync } from 'node:fs';
const file = 'tools/solo-check.ts';
let s = readFileSync(file, 'utf8');
const crlf = s.includes('\r\n');
s = s.replaceAll('\r\n', '\n');
const swap = (a, b) => { if (s.split(a).length !== 2) throw new Error('not once: ' + a); s = s.replace(a, () => b); };
swap(` * Plays whole matches with three very simple human players and reports`, ` * Plays whole matches with very simple human players and reports`);
swap(` * Nor may anybody keep the ball by simply running round: the last two styles never go for goal, and what counts is how long they hold it.
 * node tmp/solo-check.mjs [matches per cell] [normal,hard,small,easy] [run,far,patient,circle,zigzag]
 */`, ` * Nor may anybody keep the ball by simply running round, standing still or only shielding it: the styles with \`keep\` never go for goal, and what
 * counts is how long they hold it, on average and at the longest.
 * node tmp/solo-check.mjs [matches per cell] [normal,hard,small,easy] [run,far,patient,circle,zigzag,stand,shield]
 * A cell can name the pressing of the opponents: normal:low, hard:gegenpress. Without a list of styles it only plays the two that stand.
 */`);
swap(`keep?: (tick: number) => [x: number, y: number] }`, `keep?: (tick: number) => [x: number, y: number]; shield?: boolean }`);
swap(`? 1 : -1] },\n};`, `? 1 : -1] },
  stand: { shootAt: 0, hold: 0, sprint: false, keep: () => [0, 0] },
  shield: { shootAt: 0, hold: 0, sprint: false, keep: () => [0, 0], shield: true },
};
const STANDING = ['stand', 'shield'];`);
swap(`const KEEP_LIMIT = 8;`, `const KEEP_LIMIT = 8;
/** Longest single spell (s) of a man who only stands there with the ball, on the full pitch. */
const STAND_LIMIT = 12;`);
swap(`tackles: number; held: number }`, `tackles: number; held: number; longest: number }`);
swap(`  const s = STYLES[style], small = cell === 'small';
  let { home, away } = createPracticeTeams();`, `  const s = STYLES[style], [level, pressing] = cell.split(':'), small = level === 'small';
  let { home, away } = createPracticeTeams();
  if (pressing) (index % 2 ? home : away).tactics.pressing = pressing as Tactics['pressing'];`);
swap(`difficulty: cell === 'hard' || cell === 'easy' ? cell : 'normal',`, `smallSided: small, difficulty: level === 'hard' || level === 'easy' ? level : 'normal',`);
swap(`runs = 0, onBall = 0, had = false;`, `runs = 0, onBall = 0, spell = 0, longest = 0, had = false;`);
swap(`      onBall++;\n`, `      onBall++;
      spell = had ? spell + 1 : 1;
      // With the ball in his hands a keeper is nobody's to tackle.
      if (m.football.keeperHold?.id !== me.player.id) longest = Math.max(longest, spell);\n`);
swap(`Object.assign(c, { moveX: x, moveY: y }); }`, `Object.assign(c, { moveX: x, moveY: y, jockey: !!s.shield }); }`);
swap(`held: onBall / 60 };`, `held: onBall / 60, longest: longest / 60 };`);
swap(`cells = (process.argv[3] ?? 'normal,hard,small').split(','), styles = (process.argv[4] ?? 'run,far,patient,circle,zigzag').split(',');
  const jobs = cells.flatMap((cell) => styles.flatMap(`, `cells = (process.argv[3] ?? 'normal,hard,small,normal:low,normal:high').split(',');
  const stylesOf = (cell: string) => process.argv[4]?.split(',') ?? (cell.includes(':') ? STANDING : Object.keys(STYLES));
  const jobs = cells.flatMap((cell) => stylesOf(cell).flatMap(`);
swap(`Math.min(jobs.length, availableParallelism())`, `Math.min(jobs.length, availableParallelism(), 12)`);
swap(`for (const cell of cells) for (const style of styles) {`, `for (const cell of cells) for (const style of stylesOf(cell)) {`);
swap(`tooLong = !!STYLES[style].keep && cell !== 'small' && cell !== 'easy' && spell > KEEP_LIMIT;`, `longest = Math.max(...rows.map((row) => row.longest));
    // There is no room to hide in the cage, and an easy opponent may leave a beginner in peace for a while.
    const tooLong = !/^(small|easy)/.test(cell) && !!STYLES[style].keep && (spell > KEEP_LIMIT || (STANDING.includes(style) && longest > STAND_LIMIT));`);
swap('${cell.padEnd(7)}${style.padEnd(8)}', '${cell.padEnd(18)}${style.padEnd(8)}');
swap('spell ${spell.toFixed(2)} s${', 'spell ${spell.toFixed(2)} s, longest ${longest.toFixed(1)} s${');
swap(`import { EMPTY_MATCH_COMMAND, MatchCommand } from '../src/app/models/match.model';`, `import { EMPTY_MATCH_COMMAND, MatchCommand } from '../src/app/models/match.model';
import { Tactics } from '../src/app/models/tactics.model';`);
writeFileSync(file, crlf ? s.replaceAll('\n', '\r\n') : s);
