import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
edit('tools/solo-check.ts', [[`held: number; longest: number }`, `held: number; longest: number; late: number }`],
[`spell = 0, longest = 0, had = false;`, `spell = 0, longest = 0, late = 0, had = false;`],
[`      if (m.football.keeperHold?.id !== me.player.id) longest = Math.max(longest, spell);
`, `      if (m.football.keeperHold?.id !== me.player.id) longest = Math.max(longest, spell);
      if (spell === STAND_LIMIT * 60) late++;
`], [`longest: longest / 60 };`, `longest: longest / 60, late };`],
[`longest \${longest.toFixed(1)} s\${tooGood`, `longest \${longest.toFixed(1)} s, \${late.toFixed(1)} % over \${STAND_LIMIT} s\${tooGood`],
[`longest = Math.max(...rows.map((row) => row.longest));`, `longest = Math.max(...rows.map((row) => row.longest)), late = mean('late') / Math.max(1, mean('runs')) * 100;`]]);
