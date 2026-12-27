import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
edit('tools/solo-check.ts', [[`/** Longest single spell (s) of a man who only stands there with the ball, on the full pitch. */
const STAND_LIMIT = 12;
`, `/** A man who only stands there with the ball is to lose it within this time (s), on the full pitch: all but this share of the spells (%), and none beyond the last limit (s). */
const STAND_LIMIT = 12, LATE_LIMIT = 1, LONGEST_LIMIT = 30;
`], [`(STANDING.includes(style) && longest > STAND_LIMIT))`, `(STANDING.includes(style) && (late > LATE_LIMIT || longest > LONGEST_LIMIT)))`],
[` * counts is how long they hold it, on average and at the longest.
`, ` * counts is how long they hold it, on average and at the longest.
`]]);
