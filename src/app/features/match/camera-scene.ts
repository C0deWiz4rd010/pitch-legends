import type { DrillMarker } from '../../core/football/drill';
import { ArcadeMatch, FIELD_LENGTH, FIELD_WIDTH } from '../../core/services/arcade-match';
import type { MatchRenderState, MatchSnapshot } from '../../models/match.model';
import type { CameraScene, CameraStage } from './broadcast-camera';

/** From this distance to the goal line (m) on a loaded shot counts as one; further out the cone fades as well. */
export const SHOT_RANGE = 33;
/** An opponent further beside the way to the goal than this (m) does not stand in it. */
const LANE = 11;
/** So long (ticks) a tap has to have been meant for the same man before the picture takes notice of him. */
const SETTLED = 10;

export interface SceneView {
  replay: boolean;
  time: number;
  /** Whether the player wants to see whom his pass would reach. */
  showReceiver: boolean;
  markers: readonly DrillMarker[];
}

/** What the camera needs to know of a match, seen along the attack of the player. */
export function cameraScene(match: ArcadeMatch, state: MatchRenderState | MatchSnapshot, view: SceneView): CameraScene {
  const turn = state.attackDirection, half = { x: FIELD_LENGTH / 2, z: FIELD_WIDTH / 2 }, scale = match.pitch.id === 'small' ? 0.62 : 1;
  const at = (point: { x: number; y: number }) => ({ x: (point.x - half.x) * turn, z: point.y - half.z });
  const ball = { ...at(state.ball), y: state.ball.z, vx: state.ball.vx * turn, vz: state.ball.vy };
  const player = state.players.find((entry) => entry.id === state.controlledPlayerId && entry.active);
  const man = player ? { ...at(player), vx: player.vx * turn, vz: player.vy } : { x: ball.x, z: ball.z, vx: 0, vz: 0 };
  const holder = state.ball.ownerId ? state.players.find((entry) => entry.id === state.ball.ownerId) : undefined, side = match.controlledSide;
  const owner = !holder ? null : holder === player ? 'man' : holder.side === side ? 'ours' : 'theirs';
  const rule = match.rule.phase, phase = match.phase;
  let stage: CameraStage = 'play';
  if (!view.replay) {
    if (phase === 'halftime' || phase === 'fulltime' || phase === 'report') stage = 'interval';
    else if (rule === 'kickoff') stage = 'kickoff';
    else if ((rule === 'corner' || rule === 'penalty' || rule === 'freeKick') && Math.abs(ball.x) > half.x - 38 * scale) stage = rule;
  }
  const playing = stage === 'play' && !view.replay, goalward = Math.max(0.1, half.x - ball.x);
  let keeper: CameraScene['keeper'] = null, alone = playing && owner === 'man' && ball.x > 0;
  if (playing || stage === 'penalty' || stage === 'freeKick') for (const actor of match.actors) {
    if (!actor.active || actor.side === side) continue;
    const spot = at(actor);
    if (actor.player.positionGroup === 'GK') keeper = spot;
    else if (spot.x > ball.x - 0.5 && Math.abs(spot.z - ball.z * (1 - Math.min(1, (spot.x - ball.x) / goalward))) < LANE * scale) alone = false;
  }
  const shot = match.activeShot, loading = playing && owner === 'man' && match.actionHeld.shoot > 0.05 && goalward < SHOT_RANGE * scale;
  const flying = playing && !owner && !!shot && shot.side === side && ball.vx > 3 && goalward < (SHOT_RANGE + 6) * scale;
  const landing = playing && !owner && ball.y > 1.2 && !flying ? match.flightLanding() : null;
  const pass = playing && view.showReceiver ? match.football.passTarget : null;
  const receiver = pass && (pass.charging || (owner === 'man' && match.tick - (pass.since ?? pass.tick) >= SETTLED)) ? state.players.find((entry) => entry.id === pass.id && entry.active) : undefined;
  return {
    stage, waiting: !view.replay && rule !== 'playing' && rule !== 'advantage', ball, man, owner, half, keeper, alone, scale, replay: view.replay,
    goal: { half: match.pitch.goalWidth / 2, height: match.pitch.goalHeight },
    shooting: loading || flying,
    landing: landing && landing.seconds > 0.18 ? at(landing) : null,
    receiver: receiver ? at(receiver) : null,
    passing: !!receiver && !!pass?.charging,
    marks: view.replay ? [] : view.markers.filter((entry) => !entry.done).map(at),
    drift: Math.sin(view.time * 0.25),
  };
}
