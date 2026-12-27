import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => { let s = readFileSync(file, 'utf8'); const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' :: ' + s.split(a).length + ' :: ' + a.slice(0, 80)); s = s.replace(a, () => b); }
  writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s); };
edit('tools/solo-check.ts', [
[` * hardest to get at, and are timed from there on. \`wide\` runs in a circle too big for the opponents to take it for standing still: only its average has a limit.`, ` * hardest to get at, and are timed from there on. \`circle\` and \`wide\` run round in circles, the second one in one that leads right across a side's half.`],
[`const STANDING = [`, `const CIRCLING = ['circle', 'wide'], STANDING = [`],
[`/** Most goals a match the running styles may average before the check fails. */
const LIMIT = 5;`, `/** Most goals a match the running styles may average before the check fails: a beginner may win clearly, but not by running alone every time. */
const LIMIT = 5, EASY_LIMIT = 6;`],
[`const STAND_LIMIT = 12, LATE_LIMIT = 1, LONGEST_LIMIT = 30;`, `const STAND_LIMIT = 12, LATE_LIMIT = 1, LONGEST_LIMIT = 30;
/** The same share for those who run round in circles. The aim is 1 % as well; a dozen matches are too few to tell 1 from 2. */
const CIRCLE_LATE_LIMIT = 2;`],
[`mean('scored') - spread > LIMIT;`, `mean('scored') - spread > (/^easy/.test(cell) ? EASY_LIMIT : LIMIT);`],
[`    // An easy opponent may leave a beginner in peace for a while. In the cage`, `    // An easy opponent may leave a beginner in peace for a while: there only the average counts. In the cage`],
[`    const tooLong = !/^easy/.test(cell) && !!STYLES[style].keep
      && (spell > KEEP_LIMIT || (STANDING.includes(style) && (late > LATE_LIMIT || (!/^small/.test(cell) && longest > LONGEST_LIMIT))));`,
`    const tooLong = !!STYLES[style].keep && (spell > KEEP_LIMIT || (!/^easy/.test(cell) && ((CIRCLING.includes(style) && late > CIRCLE_LATE_LIMIT)
      || (STANDING.includes(style) && (late > LATE_LIMIT || (!/^small/.test(cell) && longest > LONGEST_LIMIT))))));`]]);
