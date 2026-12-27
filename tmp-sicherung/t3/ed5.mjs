import {readFileSync,writeFileSync} from 'node:fs';
const p='tools/balance-check.ts';let raw=readFileSync(p,'utf8');const crlf=raw.includes('\r\n');let s=raw.replace(/\r\n/g,'\n');
const ed=(a,b)=>{const n=s.split(a).length-1;if(n!==1)throw new Error(n+': '+a.slice(0,80));s=s.replace(a,()=>b)};
ed(` * With one of these it only measures, for both sides apart, and has no limits. The side in question`,` * With one of these it only measures, for both sides apart, and has no limits but those of a full --styles run. The side in question`);
ed(` *   --styles [possession,counter]   each tactical philosophy (all five) against its balanced double
 * They can be combined. Matches: 300, with styles 80 for each of them.`,` *   --styles [possession,counter]   each way of playing (all six) against its balanced double; with all of them the differences have limits
 * They can be combined. Matches: 300, with styles 240 for each of them.`);
ed(`import { Difficulty, TacticalPhilosophy } from '../src/app/models/game.model';`,`import type { StyleName } from '../src/app/core/football/ai/style';
import { Difficulty } from '../src/app/models/game.model';`);
ed(`PHILOSOPHIES: TacticalPhilosophy[] = ['balanced', 'possession', 'gegenpress', 'counter', 'low-block'];`,`STYLES: StyleName[] = ['balanced', 'possession', 'gegenpress', 'counter', 'low-block', 'wing-play'];`);
ed(`!PHILOSOPHIES.includes(style as TacticalPhilosophy)) && \`--styles knows \${PHILOSOPHIES.join(', ')}\``,`!STYLES.includes(style as StyleName)) && \`--styles knows \${STYLES.join(', ')}\``);
ed(`(option('styles') === undefined ? 300 : 80)`,`(option('styles') === undefined ? 300 : 240)`);
s=s.split('style: TacticalPhilosophy').join('style: StyleName');
ed(`points: number, philosophy: TacticalPhilosophy): Team => {`,`points: number, way: StyleName): Team => {`);
ed(`    applyManagerPhilosophy(side, philosophy);
`,`    if (way === 'wing-play') {
      side.tactics.width = 'wide';
      for (const slot of side.formation.slots) if (['LW', 'RW'].includes(slot.position)) slot.roleId = 'w';
    } else applyManagerPhilosophy(side, way);
`);
ed(`chosen === undefined ? PHILOSOPHIES.slice(0, 1) : chosen ? chosen.split(',') as TacticalPhilosophy[] : PHILOSOPHIES,`,`chosen === undefined ? STYLES.slice(0, 1) : chosen ? chosen.split(',') as StyleName[] : STYLES,`);
ed(`  for (const row of rows) console.log([row.padEnd(20), ...styles.map((style) => cell(style, row).padEnd(38))].join(''));
}
`,`  for (const row of rows) console.log([row.padEnd(20), ...styles.map((style) => cell(style, row).padEnd(38))].join(''));
  // With another level, unequal squads or in the cage the styles do not have to look like this.
  if (chosen === '' && ['difficulty', 'gap', 'small'].every((name) => option(name) === undefined)) report_(styleFailures((style) => (report[style] as { side: ReturnType<typeof styleReport>; averageGoals: number })));
}

/** How the ways of playing have to differ from each other; no way of playing may be hopeless or unbeatable with equal squads. */
function styleFailures(of: (style: StyleName) => { side: ReturnType<typeof styleReport>; averageGoals: number }): string[] {
  const [balanced, possession, gegenpress, counter, block, wing] = STYLES.map((style) => of(style).side);
  return [
    possession.possession >= counter.possession + 5 ? '' : 'possession must have at least 5 points more of the ball than counter',
    possession.passMetres <= counter.passMetres - 2 ? '' : 'possession must play passes at least 2 m shorter than counter',
    wing.wideAttacks >= balanced.wideAttacks + 10 ? '' : 'wing-play must attack down the wings at least 10 points more often than balanced',
    wing.crosses >= balanced.crosses * 1.3 ? '' : 'wing-play must cross at least 1.3 times as often as balanced',
    gegenpress.ballWinDepth >= block.ballWinDepth + 3 ? '' : 'gegenpress must win the ball at least 3 m further up the pitch than low-block',
    // Around the aim of 0.9 to 1.9 points: 240 matches are only good for about 0.08.
    ...STYLES.map((style) => inRange(of(style).side.points, 0.8, 2) ? '' : \`\${style} must get 0.8-2.0 points against its balanced double\`),
    ...STYLES.map((style) => inRange(of(style).averageGoals, 2.2, 3.4) ? '' : \`averageGoals with \${style} must be 2.2-3.4\`),
  ].filter(Boolean);
}

function report_(failures: string[]): void {
  if (!failures.length) return;
  console.error(\`Balance check failed:\\n- \${failures.join('\\n- ')}\`);
  process.exitCode = 1;
}
`);
ed(`  if (failures.length) {
    console.error(\`Balance check failed:\\n- \${failures.join('\\n- ')}\`);
    process.exitCode = 1;
  }
}
`,`  complain(failures);
}
`);
s=s.split('report_(').join('complain(');
writeFileSync(p,crlf?s.replace(/\n/g,'\r\n'):s);
