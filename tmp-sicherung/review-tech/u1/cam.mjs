// src/app/features/match/broadcast-camera.ts
function advanceBroadcastCamera(current, target, dt, replay = false) {
  const delta = Math.max(0, Math.min(0.05, dt));
  const dead = (value, zone) => Math.sign(value) * Math.max(0, Math.abs(value) - zone);
  const dx = dead(target.x - current.x, replay ? 0.8 : 3.2), dz = dead(target.z - current.z, replay ? 0.6 : 2.1);
  const blend = 1 - Math.exp(-(replay ? 2.2 : 1.8) * delta);
  const length = Math.hypot(dx, dz);
  const ratio = length > 0 ? Math.min(blend, 20 * delta / length) : 0;
  return { x: current.x + dx * ratio, z: current.z + dz * ratio, width: current.width + (target.width - current.width) * (1 - Math.exp(-0.85 * delta)) };
}

// tmp/review-tech/u1/cam.ts
for (const [name, from, to] of [["open play after a goal", 43, 54 - 52.5 - 3], ["open, ball at midfield edge", 30, -1.5], ["one on one", 43, 16.5], ["finishing", 43, 28], ["corner after breaking off at midfield", 0, 43]]) for (const w of [28, 34]) {
  let c = { x: from, z: 0, width: w }, t = 0, inView = -1;
  for (; t < 6; t += 1 / 60) {
    if (Math.abs(to - c.x) < w / 2 - 2 && inView < 0) {
      inView = t;
      break;
    }
    c = advanceBroadcastCamera(c, { x: to, z: 0, width: w }, 1 / 60);
  }
  console.log(name, "width", w, "player in picture after", inView.toFixed(2), "s");
}
