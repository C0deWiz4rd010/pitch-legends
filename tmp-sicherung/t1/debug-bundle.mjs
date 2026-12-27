// Bundles the probe and patches a log of every contact into the bundle only (the source stays clean).
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
execSync('npx esbuild tmp/t1/probe-stand.ts --bundle --platform=node --format=esm --outfile=tmp/t1/probe-debug.mjs --log-level=warning', { stdio: 'inherit' });
let s = readFileSync('tmp/t1/probe-debug.mjs', 'utf8');
const at = 'if (onBall && !(inFront && manInPath) && !heldOff) {';
if (s.split(at).length !== 2) throw new Error('anchor');
s = s.replace(at, `globalThis.T1 = { along: ballAlong, across: ballAcross, window: window2, reach, manAlong, manAcross, inFront, held: heldOff, onBall, jock: jockeyed, def: defending, drib: m.stat(owner, 'dribbling'), pos: actor.player.positionGroup, gap, speed, approach };\n${at}`);
s = s.replace(/window2/g, /const window(\d*) = \(sliding/.exec(s) ? 'window' + /const window(\d*) = \(sliding/.exec(s)[1] : 'window');
const line = 'outcomes[t.outcome] = (outcomes[t.outcome] ?? 0) + 1;';
if (s.split(line).length !== 2) throw new Error('anchor2');
s = s.replace(line, `${line} (globalThis.LOG ??= []).push(t.outcome + ' ' + Object.entries(globalThis.T1 ?? {}).map(([k, v]) => k + '=' + (typeof v === 'number' ? v.toFixed(2) : v)).join(' '));`);
s = s.replace('spell = 0;\n    outcomes = {};', 'if (spell / 60 >= +min && printed < 6) console.log((globalThis.LOG ?? []).slice(-8).join("\\n"));\n    globalThis.LOG = []; spell = 0;\n    outcomes = {};');
writeFileSync('tmp/t1/probe-debug.mjs', s);
