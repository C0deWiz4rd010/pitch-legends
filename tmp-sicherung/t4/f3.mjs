import { readFileSync, writeFileSync } from 'node:fs';
const p = 'src/app/balance-v5.spec.ts'; let s = readFileSync(p, 'utf8');
const a = `      // Nobody can be offside straight from these`;
if (s.split(a).length !== 2) throw 1;
s = s.replace(a, `      // A ball to a man well in front of the line is no reason to stop.
      runner.x = 55;
      (match as unknown as { tick: number }).tick++;
      match.chooseAiIntent(back);
      expect(Math.hypot(back.intentX - back.x, back.intentY - back.y)).toBeGreaterThan(0.1);
      runner.x = 41;
` + a);
writeFileSync(p, s);
const q = 'src/app/balance-qa.spec.ts'; let t = readFileSync(q, 'utf8');
const b = `(2.3-2.6 %). The parked players this guards\n    // against stood there for a quarter of the match.`;
if (t.split(b).length !== 2) throw 2;
writeFileSync(q, t.replace(b, `(2.3-2.6 %). The parked players this guards against stood there for a quarter of the match.`));
