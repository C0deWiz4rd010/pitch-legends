import { readFileSync, writeFileSync } from 'node:fs';
import { rep } from './rep.mjs';
const T='src/app/core/football/training.ts';
rep(T, [[`import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH } from './match-types';`, `import { ArcadeActor, FULL_PITCH } from './match-types';`],
[`export const MOST_PLAYERS = 10;
`, `export const MOST_PLAYERS = 10;

// Always the full pitch: the current one may still be the small one of the last match.
const L = FULL_PITCH.length, MID = FULL_PITCH.width / 2;
`]]);
let s=readFileSync(T,'utf8'); const i=s.indexOf('const L = FULL_PITCH'), j=s.indexOf('\n',i); s=s.slice(0,j)+s.slice(j).replaceAll('FIELD_WIDTH / 2','MID').replaceAll('FIELD_LENGTH','L'); writeFileSync(T,s);
rep('src/app/core/football/tutorial.ts', [[`import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH, GOAL_WIDTH, distance, len2 } from './match-types';`, `import { ArcadeActor, FULL_PITCH, distance, len2 } from './match-types';`],
[`const L = FIELD_LENGTH, MID = FIELD_WIDTH / 2, HALF_GOAL = GOAL_WIDTH / 2;`, `// Always the full pitch: the current one may still be the small one of the last match.
const L = FULL_PITCH.length, MID = FULL_PITCH.width / 2, HALF_GOAL = FULL_PITCH.goalWidth / 2;`],
[`y: round % 2 ? FIELD_WIDTH : 0 }`, `y: round % 2 ? FULL_PITCH.width : 0 }`]]);
const B='src/app/features/free-training/training-board.component.ts';
rep(B, [[`import { FIELD_LENGTH, FIELD_WIDTH, GOAL_WIDTH, PITCH } from '../../core/football/match-types';`, `import { FULL_PITCH } from '../../core/football/match-types';`],
[`/** How much of the pitch is drawn`, `const { length: LENGTH, width: WIDTH } = FULL_PITCH;
/** How much of the pitch is drawn`]]);
s=readFileSync(B,'utf8').replaceAll('FIELD_LENGTH','LENGTH').replaceAll('FIELD_WIDTH','WIDTH').replaceAll('GOAL_WIDTH','FULL_PITCH.goalWidth').replace(/(?<!FULL_)\bPITCH\./g,'FULL_PITCH.'); writeFileSync(B,s);
const S='src/app/training.spec.ts';
rep(S, [[`import { FIELD_LENGTH, FIELD_WIDTH } from './core/football/match-types';`, `import { FULL_PITCH, SMALL_PITCH, applyPitch } from './core/football/match-types';`],
[`  it('changes sides or spots from try to try'`, `  it('is set up on the full pitch, even right after a match on the small one', () => {
    const before = trainingSetup(DEFAULT_TRAINING, 0);
    applyPitch(SMALL_PITCH);
    const after = trainingSetup(DEFAULT_TRAINING, 0);
    applyPitch(FULL_PITCH);
    expect(after).toEqual(before);
  });

  it('changes sides or spots from try to try'`]]);
s=readFileSync(S,'utf8').replaceAll('FIELD_LENGTH','FULL_PITCH.length').replaceAll('FIELD_WIDTH','FULL_PITCH.width'); writeFileSync(S,s);
