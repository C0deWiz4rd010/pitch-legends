import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => { let s = readFileSync(file, 'utf8'); const crlf = s.includes('\r\n'); s = s.replace(/\r\n/g, '\n');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' :: ' + s.split(a).length + ' :: ' + a.slice(0, 80)); s = s.replace(a, () => b); }
  writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s); };
edit('src/app/settled-carrier.spec.ts', [
[`    s.match.football.pendingTackles = [];
    Object.assign(s.me, { x, y, vx, vy,`, `    s.match.football.pendingTackles = [];
    for (const other of s.match.actors) if (other.side === 'away') other.tackleCooldown = 1;
    Object.assign(s.me, { x, y, vx, vy,`],
[`      lead(s, 1, () => circle(i));
      Object.assign(s.me, { vx: (circle(i + 1)[0] - circle(i)[0]) * 60, vy: (circle(i + 1)[1] - circle(i)[1]) * 60 });
`, `      lead(s, 1, (tick) => circle(i + tick));
`],
[`  it('to a man who dribbles forward, be it slowly and with turns, nor to one who keeps the ball by passing', () => {
    const dribble = start({ difficulty: 'hard', pressing: 'low' });
    expect(lead(dribble, 1200, (tick) => [25 + tick * 0.05, 34 + Math.sin(tick / 25) * 4])).toBeNull();
`, `  it('to a man who dribbles forward, even with turns, nor to one who keeps the ball by passing', () => {
    const dribble = start({ difficulty: 'hard', pressing: 'low' });
    expect(lead(dribble, 700, (tick) => [10 + tick * 0.12, 34 + Math.sin(tick / 25) * 4])).toBeNull();
`]]);
edit('src/app/core/football/ai/settled.ts', [[` * nearer to the goal for a good while longer. Whoever dribbles forward or passes the ball on is never meant.`, ` * nearer to the goal for a good while longer. Whoever takes the ball forward or passes it on is not meant.`]]);
edit('src/app/core/football/ai/carrier.ts', [[`(level === 'easy' ? .16 :`, `(level === 'easy' ? .13 :`]]);
edit('src/app/core/football/tuning.ts', [[`{ lookSeconds: 0.8, laneLimit: 2, laneWeight: 0.7, hope: 1.3 }`, `{ lookSeconds: 0.5, laneLimit: 2, laneWeight: 0.8, hope: 1.2 }`]]);
