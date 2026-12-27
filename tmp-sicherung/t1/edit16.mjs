import { readFileSync, writeFileSync } from 'node:fs';
for (const f of ['tmp/t1/old/marker.ts', 'tmp/t1/marker.ts']) {
  let s = readFileSync(f, 'utf8');
  s = s.replace(`    previous = shown;`, `    if (mine && previous && !shown) add('GONE ' + why());
    if (mine && !previous && shown && changes.length > 1 && i - changes.at(-2)!.tick <= 30) add('BACK after ' + (i - changes.at(-2)!.tick > 14 ? '>14' : '<=14') + ' ' + last);
    if (previous && !shown) last = why();
    previous = shown;`).replace(`  let previous = '',`, `  let last = '';
  const why = () => {
    if (match.football.pendingKick) return 'kick';
    if (match.rule.phase !== 'playing') return 'whistle';
    if (match.selectedPlayerId !== match.ball.ownerId) return 'ball lost';
    const me = match.actors.find((a) => a.player.id === match.selectedPlayerId)!;
    if (!match.isHumanControlled(me)) return 'not controlled';
    const man = match.actors.find((a) => a.player.id === previous)!, input = match.previousInput, dir = match.currentAttackDirection;
    const d = Math.hypot(man.x - me.x, man.y - me.y), l = Math.hypot(input.aimX, input.aimY) || 1;
    const angle = Math.acos(((man.x - me.x) * input.aimX * dir + (man.y - me.y) * input.aimY) / l / d);
    return (match.football.passTarget ? 'target but no preview' : man.action === 'injured' || !man.active ? 'down' : d > 48 ? 'too far' : 'angle ' + (angle > 1 ? '>1' : angle.toFixed(1))) + ' held ' + (match.actionHeld.pass > 0) + (match.football.keeperHold ? ' keeper' : '') + ' ' + man.action;
  };
  let previous = '',`);
  writeFileSync(f, s);
}
