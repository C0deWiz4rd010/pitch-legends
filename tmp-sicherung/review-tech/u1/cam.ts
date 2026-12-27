import { advanceBroadcastCamera } from '../../../src/app/features/match/broadcast-camera';
// from where a try ends (camera clamped near 43) back to where the next begins; x from the centre
for (const [name, from, to] of [['open play after a goal', 43, 54 - 52.5 - 3], ['open, ball at midfield edge', 30, -1.5],['one on one',43,16.5],['finishing',43,28],['corner after breaking off at midfield',0,43]] as const) for (const w of [28,34]) {
  let c = { x: from, z: 0, width: w }, t = 0, inView = -1; for (; t < 6; t += 1/60) { if (Math.abs(to - c.x) < w / 2 - 2 && inView < 0) { inView = t; break; } c = advanceBroadcastCamera(c, { x: to, z: 0, width: w }, 1/60); }
  console.log(name, 'width', w, 'player in picture after', inView.toFixed(2), 's');
}
