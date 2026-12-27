import { readFileSync, writeFileSync } from 'node:fs';
const f='src/app/scenario.spec.ts'; let s=readFileSync(f,'utf8'); const nl=s.includes('\r\n')?'\r\n':'\n'; s=s.replaceAll('\r\n','\n');
const a=s.indexOf('/** Somebody who presses everything'), b=s.indexOf("describe('Scenarios:"); const part=s.slice(a,b).trimEnd();
s=s.slice(0,a)+s.slice(b);
s=s.replace("import { Rng } from './core/util';\n",'').replace("import { EMPTY_MATCH_COMMAND, MatchCommand, MatchConfig, Side } from './models/match.model';\n","import { EMPTY_MATCH_COMMAND, MatchCommand, MatchConfig, Side } from './models/match.model';\nimport { begin, restlessPlayer } from '../../tools/scenario-checks';\n");
if(!/\bMatchCommand\b/.test(s.replace(/^import.*$/gm,''))) s=s.replace('EMPTY_MATCH_COMMAND, MatchCommand, MatchConfig','EMPTY_MATCH_COMMAND, MatchConfig');
writeFileSync(f,s.replaceAll('\n',nl));
const h=`import type { ArcadeMatch } from '../src/app/core/services/arcade-match';
import { Rng } from '../src/app/core/util';
import { EMPTY_MATCH_COMMAND, MatchCommand } from '../src/app/models/match.model';

/* What the specs of scenarios and of free training share. */

`+part.replace('function restlessPlayer','export function restlessPlayer').replace('function begin','export function begin')+'\n';
writeFileSync('tools/scenario-checks.ts',h.replaceAll('\n',nl));
