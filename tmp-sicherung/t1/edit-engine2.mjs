import { readFileSync, writeFileSync } from 'node:fs';
const edit = (file, pairs) => {
  let s = readFileSync(file, 'utf8');
  for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw new Error(file + ' not once: ' + a); s = s.replace(a, () => b); }
  writeFileSync(file, s);
};
edit('src/app/core/football/tuning.ts', [[`    circle: 1.25,
    ballSide: 0.5,
`, `    circle: 1.25,
    ballSide: 0.5,
    /** Where the first one stands, on the line from the man over the ball (m), and how hard he closes the last gap (per second). */
    stand: 1,
    close: 5,
`]]);
edit('src/app/core/services/arcade-match.ts', [[`    const waited = actor.action === 'press' && !!this.ball.ownerId && this.ball.lastTouch !== actor.side && lostPatience(this, actor.side);
    // A player who is closing the ball down keeps re-aiming at it every tick instead of running to a spot chosen up to half a second ago.
    if (waited && len2(this.ball.vx, this.ball.vy) < T.tackle.runnerPace) {
      const spot = closeDown(this, actor, this.owner()!);
      actor.intentX = clamp(spot.x, 1, FIELD_LENGTH - 1);
      actor.intentY = clamp(spot.y, 1, FIELD_WIDTH - 1);
    } else if (`, `    const waited = (actor.action === 'press' || actor.action === 'jockey') && this.ball.lastTouch !== actor.side && lostPatience(this, actor.side);
    const standing = waited ? this.owner() : undefined;
    if (standing && len2(standing.vx, standing.vy) < T.settled.pace) {
      if (closeDown(this, actor, standing, dt)) {
        if (containing) actor.actionStartedTick = containing;
        return;
      }
      this.setAction(actor, 'press');
    }
    // A player who is closing the ball down keeps re-aiming at it every tick instead of running to a spot chosen up to half a second ago.
    else if (`]]);
