import { readFileSync, writeFileSync } from 'node:fs';
const sub = (path, pairs) => { const raw = readFileSync(path, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replaceAll('\r\n', '\n');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(path + ' ' + (s.split(a).length - 1) + ' ' + a.slice(0, 70)); s = s.split(a).join(b); }
  writeFileSync(path, crlf ? s.replaceAll('\n', '\r\n') : s); };
sub('src/app/core/football/actions/tackle.ts', [
[`        // It is out of his reach for a moment. Whether the tackle was won shows when somebody has the ball again.
        (m.football.beatenUntil ??= {})[owner.player.id] = m.tick + T.tackle.pokedTicks;
        m.football.poked = { actorId: actor.player.id, carrierId: owner.player.id };
        m.startRecovery(owner, 8);
`, `        outOfReach(m, owner);
        m.football.tackled = { actorId: actor.player.id, carrierId: owner.player.id };
        m.startRecovery(owner, 8);
`],
[`        ball.ownerId = actor.player.id;
        creditTackle(m, actor, owner);
`, `        ball.ownerId = actor.player.id;
        m.football.tackled = { actorId: actor.player.id, carrierId: owner.player.id };
`],
[`aimX * side * 3.2 + owner.vy * 0.3, 1.4);
`, `aimX * side * 3.2 + owner.vy * 0.3, 1.4);
      outOfReach(m, owner);
`],
[`/** A poked ball counts as a won tackle once somebody else than the man who lost it has it. */
function settlePoke(m: ArcadeMatch): void {
  const poked = m.football.poked, owner = m.owner();
  if (!poked || !owner) return;
  m.football.poked = null;
  const actor = m.actors.find((other) => other.player.id === poked.actorId), carrier = m.actors.find((other) => other.player.id === poked.carrierId);
`, `/** A tackle counts as won once somebody else than the man who lost the ball has it: poked away, it may still come back to him. */
function settleTackle(m: ArcadeMatch): void {
  const tackled = m.football.tackled, owner = m.owner();
  if (!tackled || !owner) return;
  m.football.tackled = null;
  const actor = m.actors.find((other) => other.player.id === tackled.actorId), carrier = m.actors.find((other) => other.player.id === tackled.carrierId);
`],
['  settlePoke(m);\n', '  settleTackle(m);\n'],
[`function touchBall(`, `/** The ball still lies right before the man it was kicked away from; without this he would have it back in the same tick. */
function outOfReach(m: ArcadeMatch, carrier: ArcadeActor): void {
  (m.football.beatenUntil ??= {})[carrier.player.id] = m.tick + T.tackle.lostTicks;
}

function touchBall(`]]);
sub('src/app/models/match.model.ts', [[`      /** Who poked the ball away from whom, until somebody has it again. */
      poked?:`, `      /** Who took the ball off whom or poked it away, until somebody has it. */
      tackled?:`]]);
sub('src/app/core/football/tuning.ts', [[`    /** For so many ticks the carrier cannot get at a ball that was poked away from him. */
    pokedTicks: 8,`, `    /** For so many ticks the carrier cannot get at a ball that was poked away from him or blocked. */
    lostTicks: 8,`]]);
