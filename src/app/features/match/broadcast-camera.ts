export interface CameraPosition { x:number; z:number; width:number; }

/** Soft tracking leaves small dribbles inside a stable frame and caps long-pass pans. */
export function advanceBroadcastCamera(current:CameraPosition,target:CameraPosition,dt:number,replay=false):CameraPosition {
  const delta=Math.max(0,Math.min(.05,dt));
  const dead=(value:number,zone:number)=>Math.sign(value)*Math.max(0,Math.abs(value)-zone);
  const dx=dead(target.x-current.x,replay?.8:3.2), dz=dead(target.z-current.z,replay?.6:2.1);
  const blend=1-Math.exp(-(replay?2.2:1.8)*delta);
  const length=Math.hypot(dx,dz);
  const ratio=length>0?Math.min(blend,20*delta/length):0;
  return {x:current.x+dx*ratio,z:current.z+dz*ratio,width:current.width+(target.width-current.width)*(1-Math.exp(-.85*delta))};
}

/** The picture for a shot being loaded: moved and widened just so far that the goal is in it and the ball stays in it; nothing when it is already. */
export function shotFraming(base: CameraPosition, ball: { x: number; z: number }, goalX: number, share: number, scale = 1): CameraPosition {
  if (share <= 0) return base;
  // Two metres behind the line, so that the net is seen as well. The near side of the picture shows less of the width than its middle.
  const span = goalX + 2 * scale - ball.x;
  const width = Math.max(base.width, Math.min(base.width * 1.3, span / 0.68));
  const x = Math.max(base.x, Math.min(goalX + 2 * scale - width * 0.36, ball.x + width * 0.32));
  return { x: base.x + (x - base.x) * share, z: base.z * (1 - 0.45 * share), width: base.width + (width - base.width) * share };
}
