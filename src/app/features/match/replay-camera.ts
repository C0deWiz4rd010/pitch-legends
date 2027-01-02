import type { CameraPoint, CameraPose } from './broadcast-camera';
import { ReplayShot, behindGoal } from './replay-director';

/** Where a replay camera stands, what it looks at and its lens, in the axes of `broadcast-camera`. */
export interface ReplayView { x: number; y: number; z: number; lookX: number; lookY: number; lookZ: number; fov: number }

const RAD = Math.PI / 180;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/** Share of the half picture the ball may be away from its middle. */
const BALL_AWAY = 0.7;

/**
 * The picture of one moment of a goal replay. `end` is the goal the ball goes into, 1 or -1, and the same for the whole replay: asked of the
 * ball the cameras stood behind the wrong goal as long as it was in the other half, and then flew over the pitch.
 */
export function replayView(shot: ReplayShot, end: 1 | -1, ball: CameraPoint, pose: CameraPose, half: { x: number; z: number }, cage: boolean, aspect: number, out: ReplayView): ReplayView {
  const wall = half.x + behindGoal(cage);
  if (shot === 'chase') {
    // Behind the dribbler, running at the goal with him.
    out.x = clamp(ball.x - end * 11, -wall, wall); out.y = 3.4; out.z = ball.z + 2.5;
    out.lookX = ball.x + end * 8; out.lookY = 1; out.lookZ = ball.z * 0.6;
    out.fov = 46;
  } else if (shot === 'behind-goal') {
    // Behind the goal, looking back up the pitch at the finish; through a long lens while the ball is still far away, and then from
    // higher up, or the bar would fill the lower half of the picture.
    const away = Math.abs(end * wall - ball.x);
    out.x = end * wall; out.y = clamp(2.9 + (away - 14) * 0.08, 2.9, 4.4); out.z = ball.z * 0.3;
    out.lookX = ball.x - end * 6; out.lookY = 0.8; out.lookZ = ball.z;
    out.fov = clamp(2 * Math.atan(13 / Math.max(1, away)) / RAD, 15, 50);
  } else {
    // Low at the touchline, level with the ball. In the cage in front of the net, and high enough to look over the board.
    out.x = pose.x * 0.85; out.y = cage ? 3.4 : 2.6; out.z = half.z + (cage ? 2.3 : 7);
    out.lookX = pose.x; out.lookY = 0.7; out.lookZ = pose.z;
    out.fov = cage ? 40 : 34;
  }
  return holdBall(out, ball, aspect);
}

/** Turns the camera just so far that the ball stays well inside the picture. */
function holdBall(view: ReplayView, ball: CameraPoint, aspect: number): ReplayView {
  const dx = view.lookX - view.x, dy = view.lookY - view.y, dz = view.lookZ - view.z, bx = ball.x - view.x, by = (ball.y ?? 0) - view.y, bz = ball.z - view.z;
  const flat = Math.hypot(dx, dz), up = view.fov / 2 * RAD * BALL_AWAY, side = Math.atan(Math.tan(view.fov / 2 * RAD) * aspect) * BALL_AWAY;
  const aimed = Math.atan2(dz, dx), away = Math.atan2(Math.sin(aimed - Math.atan2(bz, bx)), Math.cos(aimed - Math.atan2(bz, bx))), turn = aimed + clamp(away, -side, side) - away;
  const tilt = Math.atan2(by, Math.hypot(bx, bz)), high = clamp(Math.atan2(dy, flat), tilt - up, tilt + up);
  view.lookX = view.x + Math.cos(turn) * flat; view.lookZ = view.z + Math.sin(turn) * flat; view.lookY = view.y + Math.tan(high) * flat;
  return view;
}
