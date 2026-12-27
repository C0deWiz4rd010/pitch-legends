import fs from 'node:fs';
import { rep } from './rep.mjs';
const f='src/app/core/football/tutorial.ts';
let s=fs.readFileSync(f,'utf8');
const bump=(marker)=>{const at=s.indexOf(marker); if(at<0) throw marker; const g=s.indexOf('goals: 1',at); s=s.slice(0,g)+'goals: 2'+s.slice(g+8);};
["schieß am Torwart vorbei","und {press:skill}.'","um den Ball zu erobern","Ecke: {Hold:lob}"].forEach(bump);
fs.writeFileSync(f,s);
rep(f,[["de: 'Ecke: {Hold:lob} kurz und","de: 'Ecke: {Hold:lob} kurz und"],
["        setup: () => ({\n          home: [{ index: OTHER_MATE, x: L - 1, y: 1 },","        setup: (round) => ({\n          home: [{ index: OTHER_MATE, x: L - 1, y: 1 },"],
["ball: { x: L, y: 0 }, restart: { phase: 'corner'","ball: { x: L, y: round % 2 ? FIELD_WIDTH : 0 }, restart: { phase: 'corner'"]]);
rep('tools/lesson-players.ts',[["        if (!mine) return command();\n        if (step === 0) return charge(27","        if (!mine) { held = 0; return command(); }\n        if (step === 0) return charge(27"],
["        const keeper = rivals.find(","        // Without help the stick has to point at the corner itself.\n        if (match.config.assist === 'manual') return charge(24, { shoot: true }, { aimX: 1, aimY: (mid + (me.y > mid ? -3 : 3) - ball.y) / (length - ball.x) });\n        const keeper = rivals.find("],
["{ aimX: -0.3, aimY: 1 }) : command()","{ aimX: -0.3, aimY: ball.y < mid ? 1 : -1 }) : command()"]]);
