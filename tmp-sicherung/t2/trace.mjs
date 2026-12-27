// turns a solo bundle into one that plays one match and writes down what happens in long spells: node trace.mjs in out
import { readFileSync, writeFileSync } from 'node:fs';
let s = readFileSync(process.argv[2], 'utf8');
const a = 'if (arrived && spell === STAND_LIMIT * 60) late++;';
if (!s.includes(a)) throw 1;
s = s.replace(a, a + ` if (process.env.TRACE && arrived && spell >= 540 && spell % 60 === 0) { const m = m2, me = m2.owner(), f = m.football.settled ?? {}; console.log(style, cell, index, 'tick', m.tick, 'spell', spell / 60, 'at', me.x.toFixed(1), me.y.toFixed(1), 'v', Math.hypot(me.vx, me.vy).toFixed(1), 'st', me.stamina.toFixed(0), 'stay', m.tick - f.sinceTick, 'goal', m.tick - f.goalTick, 'n', m.actors.filter((x) => x.active && x.side !== me.side).length, 'sent', (f.sent ?? []).map((id) => { const q = m.actors.find((x) => x.player.id === id); return q.player.positionGroup + ' ' + Math.hypot(q.x - me.x, q.y - me.y).toFixed(1) + ' v' + Math.hypot(q.vx, q.vy).toFixed(1) + ' ' + q.action + ' st' + q.stamina.toFixed(0) + ' cd' + q.tackleCooldown.toFixed(1); }).join(' | ')); }`);
writeFileSync(process.argv[3], s);
