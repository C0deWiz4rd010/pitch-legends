import type { ArcadeActor, ArcadeBall } from '../services/arcade-match';
import type { Team } from '../../models/team.model';
import type { Difficulty } from '../../models/game.model';
import type { PlayerActionState } from '../../models/match.model';
import { clamp } from '../util';
import { FIELD_LENGTH, FIELD_WIDTH, PITCH, len2 } from './match-types';
import { coverSpot } from './pitch-analysis';
import { MATCH_TUNING as T } from './tuning';
import { standsStill } from './ai/settled';
import { strengthsOf } from './ai/strengths';
import { styleOf } from './ai/style';

export interface TacticalIntent { x: number; y: number; action: PlayerActionState; }

/** What the shape of a side depends on beyond the positions: the match situation. */
export interface ShapeContext {
  /** Own goals minus the opponents'. */
  scoreDiff: number;
  minute: number;
  /** Ticks since the ball was lost; large when this side has it or lost it long ago. */
  lostTicks: number;
  /** Fewer outfield players than the opponents (a red card). */
  shortHanded: boolean;
  /** The man on the ball has been getting nowhere for so long that this side sends these two to get it (see `ai/settled.ts`). */
  sent?: readonly string[];
  /** This side has just won the ball, the opponents are still up the pitch, and it wants to break: 0 to 1. */
  breaking?: number;
  /** This side plays one, and the ball has just been played past its back line: they stand and appeal. */
  appeals?: boolean;
  /** How far this side leans to the flank it is attacked on again and again: -1 to 1, 0 when it has not noticed (see `ai/flank.ts`). */
  flank?: number;
}

const NEUTRAL: ShapeContext = { scoreDiff: 0, minute: 0, lostTicks: 100000, shortHanded: false };
/** Seconds after losing the ball in which the nearest players hunt it back (counter-press), in ticks. */
const COUNTER_PRESS_TICKS = 300;

/** What every player of one side needs to know this tick, worked out once instead of for every decision. */
interface TeamFrame {
  actors: readonly ArcadeActor[];
  tick: number;
  side: string;
  opponents: ArcadeActor[];
  teammates: ArcadeActor[];
  /** Outfield players of this side, nearest to the ball (with their pressing instruction) first. */
  pressers: ArcadeActor[];
  /** Man-marking duty: defender id to the one opponent he picks up (no opponent has two markers). */
  marks: Map<string, ArcadeActor>;
  boxRuns: Map<string, { depth: number; y: number }>;
  deepest: number;
  secondDeepest: number;
  /** The most advanced man, who waits for the long ball, and the midfielders furthest to either side (small y first). */
  outlet: ArcadeActor | undefined;
  wings: [ArcadeActor | undefined, ArcadeActor | undefined];
  /** Mean formation depth of the defenders: where the back line stands before the ball moves it. */
  defHome: number;
  /** Parallel scratch for the ordering of `pressers`. */
  scores: number[];
}

const FRAMES: Record<string, TeamFrame> = {};

function slotOf(team: Team, actor: ArcadeActor, direction: 1 | -1) {
  return team.formation.slots.find(slot => slot.playerId === actor.player.id)
    ?? team.formation.slots.reduce((best, slot) => len2(slot.x * FIELD_LENGTH - (direction > 0 ? actor.homeX : FIELD_LENGTH - actor.homeX), slot.y * FIELD_WIDTH - actor.homeY)
      < len2(best.x * FIELD_LENGTH - (direction > 0 ? actor.homeX : FIELD_LENGTH - actor.homeX), best.y * FIELD_WIDTH - actor.homeY) ? slot : best);
}

/** One reusable frame per side: refilling it allocates nothing in the usual case. */
function fillFrame(frame: TeamFrame, actors: readonly ArcadeActor[], team: Team, ball: ArcadeBall, side: string, direction: 1 | -1, tick: number): TeamFrame {
  frame.actors = actors; frame.tick = tick; frame.side = side;
  frame.opponents.length = 0; frame.teammates.length = 0; frame.pressers.length = 0; frame.marks.clear();
  frame.boxRuns.clear();
  let deepest = -Infinity, secondDeepest = -Infinity;
  for (const other of actors) {
    if (!other.active) continue;
    if (other.side !== side) {
      frame.opponents.push(other);
      // The second-deepest opponent (usually the last defender in front of the keeper) sets the offside line.
      const opponentDepth = direction > 0 ? other.x : FIELD_LENGTH - other.x;
      if (opponentDepth > deepest) { secondDeepest = deepest; deepest = opponentDepth; }
      else if (opponentDepth > secondDeepest) secondDeepest = opponentDepth;
    } else if (other.player.positionGroup !== 'GK') frame.teammates.push(other);
  }
  frame.deepest = deepest; frame.secondDeepest = secondDeepest;
  let defSum = 0, defCount = 0;
  for (const mate of frame.teammates) if (mate.player.positionGroup === 'DEF') { defSum += direction > 0 ? mate.homeX : FIELD_LENGTH - mate.homeX; defCount++; }
  frame.outlet = frame.wings[0] = frame.wings[1] = undefined;
  for (const mate of frame.teammates) {
    if (!frame.outlet || (mate.homeX - frame.outlet.homeX) * direction > 0) frame.outlet = mate;
    if (mate.player.positionGroup !== 'MID') continue;
    if (!frame.wings[0] || mate.homeY < frame.wings[0].homeY) frame.wings[0] = mate;
    if (!frame.wings[1] || mate.homeY > frame.wings[1].homeY) frame.wings[1] = mate;
  }
  frame.defHome = defCount ? defSum / defCount : 22 * FIELD_LENGTH / 105;
  assignBoxRuns(frame, ball, team, direction);
  // Nearest to the ball first, minus his pressing instruction; a small insertion sort on parallel arrays.
  const scores = frame.scores;
  // A carrier at full pace is met by whoever stands in front of him, not by the man he has just left behind.
  const lead = ball.ownerId && len2(ball.vx, ball.vy) > T.tackle.runnerPace ? T.tackle.runnerLead : 0;
  let anyMarker = false;
  for (const mate of frame.teammates) {
    const slot = team.formation.slots.find(candidate => candidate.playerId === mate.player.id);
    if (slot && slot.instruction.marking !== 'zonal') anyMarker = true;
    const score = len2(mate.x - ball.x - ball.vx * lead, mate.y - ball.y - ball.vy * lead) - (slot?.instruction.pressingBias ?? 0) * 2;
    let at = frame.pressers.length;
    while (at > 0 && scores[at - 1] > score) { scores[at] = scores[at - 1]; frame.pressers[at] = frame.pressers[at - 1]; at--; }
    scores[at] = score; frame.pressers[at] = mate;
  }
  if (!anyMarker) return frame;
  // Each man-marker takes the opponent nearest to his own post that nobody else has taken, closest pairs first.
  const pairs: { marker: ArcadeActor; opponent: ArcadeActor; gap: number }[] = [];
  for (const mate of frame.teammates) {
    if (slotOf(team, mate, direction).instruction.marking === 'zonal') continue;
    for (const opponent of frame.opponents) if (opponent.player.positionGroup !== 'GK') pairs.push({ marker: mate, opponent, gap: len2(opponent.x - mate.homeX, opponent.y - mate.homeY) });
  }
  pairs.sort((a, b) => a.gap - b.gap);
  const taken = new Set<ArcadeActor>();
  for (const pair of pairs) {
    if (frame.marks.has(pair.marker.player.id) || taken.has(pair.opponent)) continue;
    frame.marks.set(pair.marker.player.id, pair.opponent);
    taken.add(pair.opponent);
  }
  return frame;
}

/** The frame of this tick; a call without a tick (tests, tools) never leaves a frame behind to be reused. */
function frameFor(actors: readonly ArcadeActor[], team: Team, ball: ArcadeBall, side: string, direction: 1 | -1, tick: number): TeamFrame {
  const frame = FRAMES[side] ??= { actors, tick: -1, side, opponents: [], teammates: [], pressers: [], marks: new Map(), boxRuns: new Map(), outlet: undefined, wings: [undefined, undefined], deepest: 0, secondDeepest: 0, defHome: 0, scores: [] };
  if (tick > 0 && frame.tick === tick && frame.actors === actors) return frame;
  fillFrame(frame, actors, team, ball, side, direction, tick);
  if (tick <= 0) frame.tick = -1;
  return frame;
}

function assignBoxRuns(frame: TeamFrame, ball: ArcadeBall, team: Team, direction: 1 | -1): void {
  const depth = direction > 0 ? ball.x : FIELD_LENGTH - ball.x;
  const flank = ball.y - FIELD_WIDTH / 2;
  // Where crosses come early the others are on their way sooner.
  if (!ball.ownerId || ball.lastTouch !== frame.side || depth < FIELD_LENGTH * (0.79 - styleOf(team).wing * 0.08) || Math.abs(flank) < FIELD_WIDTH * 0.26) return;
  const flankSide = Math.sign(flank);
  const fourth = styleOf(team).wing ? [{ depth: FIELD_LENGTH * 0.87, y: FIELD_WIDTH * (0.5 - 0.02 * flankSide) }] : [];
  const stations = [
    { depth: FIELD_LENGTH * 0.925, y: FIELD_WIDTH * (0.5 + 0.063 * flankSide) },
    { depth: FIELD_LENGTH * 0.91, y: FIELD_WIDTH * (0.5 - 0.078 * flankSide) },
    { depth: FIELD_LENGTH * 0.825, y: FIELD_WIDTH / 2 },
    ...fourth,
  ];
  for (const station of stations) {
    const x = direction > 0 ? station.depth : FIELD_LENGTH - station.depth;
    let runner: ArcadeActor | undefined;
    let best = Infinity;
    for (const mate of frame.teammates) {
      if (mate.player.id === ball.ownerId || frame.boxRuns.has(mate.player.id) || mate.player.positionGroup === 'DEF') continue;
      const instruction = slotOf(team, mate, direction).instruction;
      if (instruction.stayInPosition || instruction.duty === 'defend') continue;
      const gap = len2(mate.x - x, mate.y - station.y);
      if (gap >= best || gap > FIELD_LENGTH * 0.28) continue;
      best = gap;
      runner = mate;
    }
    if (runner) frame.boxRuns.set(runner.player.id, station);
  }
}

/** Pure team shape: decisions share positional information and obey individual duties. */
export function tacticalIntent(actor: ArcadeActor, owner: ArcadeActor | undefined, ball: ArcadeBall,
  actors: readonly ArcadeActor[], team: Team, direction: 1 | -1, tick = 0, level: Difficulty = 'normal', context: ShapeContext = NEUTRAL): TacticalIntent {
  const t = team.tactics;
  const style = styleOf(team);
  // Distances below were tuned on 105 × 68 m; on the five-a-side cage they shrink with the pitch.
  // On the full pitch both factors are exactly 1, so the result is unchanged there.
  const sx = FIELD_LENGTH / 105;
  const sy = FIELD_WIDTH / 68;
  const slot = slotOf(team, actor, direction);
  const instruction = slot.instruction;
  const role = slot.roleId;
  const ownBall = owner ? owner.side === actor.side : ball.lastTouch === actor.side && len2(ball.vx,ball.vy) > 2;
  const carrier = owner ?? ball;
  const width = t.width === 'wide' ? 1.18 : t.width === 'narrow' ? ownBall ? T.narrow.ball : T.narrow.block : 1;
  const ballDepth = direction > 0 ? ball.x : FIELD_LENGTH - ball.x;
  // A side that stands high holds that place only while the ball is far away. In the cage there are no lines to keep.
  const hold = ownBall || PITCH.id === 'small' ? 1 : clamp((ballDepth / sx - T.style.holdTo) / (T.style.holdFrom - T.style.holdTo), 0, 1);
  const forward = { 'ultra-defensive':-7, defensive:-4, balanced:0, attacking:5, 'ultra-attacking':9 }[t.mentality] * sx;
  const mentality = forward > 0 && actor.player.positionGroup === 'DEF' ? forward * hold : forward;
  const line = (t.defensiveLine === 'high' ? 7 * hold : t.defensiveLine === 'deep' ? -7 : 0) * sx;
  const homeDepth = direction > 0 ? actor.homeX : FIELD_LENGTH - actor.homeX;
  const duty = (instruction.duty === 'attack' ? 5 : instruction.duty === 'defend' ? -4 : 0) * sx;
  let depth = homeDepth + mentality + (actor.player.positionGroup === 'DEF' ? line : line * .3);
  let y = FIELD_WIDTH/2 + (actor.homeY - FIELD_WIDTH/2) * width + (ball.y - FIELD_WIDTH/2) * .1;
  let action: PlayerActionState = 'formation';
  const frame = frameFor(actors, team, ball, actor.side, direction, tick);
  const { opponents, teammates } = frame;
  // Easy opponents keep their shape but do not read the game: no lane cover, no pressing triggers, no overlapping runs, no stepping up.
  const reads = level !== 'easy';
  if (context.appeals && actor.player.positionGroup === 'DEF') return { x: actor.x, y: actor.y, action: 'formation' };
  if (!owner) {
    let meetX = ball.x, meetY = ball.y;
    if (PITCH.id === 'small') {
      // Meet the second ball in the cage after it comes back off the side board.
      const projectedY = ball.y + ball.vy * 0.35;
      const board = projectedY < 0 ? 0 : projectedY > FIELD_WIDTH ? FIELD_WIDTH : null;
      if (board !== null) {
        meetY = clamp(board - (projectedY - board) * 0.62, 1, FIELD_WIDTH - 1);
        meetX = clamp(ball.x + ball.vx * 0.32, 1, FIELD_LENGTH - 1);
      }
    }
    const receiver = teammates.reduce((best, other) => len2(other.x-meetX,other.y-meetY)<len2(best.x-meetX,best.y-meetY)?other:best,teammates[0]);
    if (receiver === actor) {
      if (meetY !== ball.y) return { x: meetX, y: meetY, action: 'press' };
      const horizon = clamp(len2(actor.x-ball.x,actor.y-ball.y)/7,0,.45);
      return {x:clamp(ball.x+ball.vx*horizon,1,FIELD_LENGTH-1),y:clamp(ball.y+ball.vy*horizon,1,FIELD_WIDTH-1),action:'press'};
    }
  }
  // The match situation: protecting a late lead or a clear one, chasing a late deficit, a man down.
  const protecting = reads && context.scoreDiff > 0 && (context.minute >= 75 || context.scoreDiff >= T.easesOff);
  const chasing = reads && context.scoreDiff < 0 && context.minute >= 80;
  if (!ownBall) {
    let count = t.pressing === 'low' ? 1 : t.pressing === 'gegenpress' ? ballDepth > FIELD_LENGTH / 2 || context.lostTicks < COUNTER_PRESS_TICKS ? 3 : T.style.pressBack : 2;
    // Pressing triggers: a carrier on the touchline or one who has just lost control of the ball is pounced on by one more player.
    if (reads && owner && count < 4 && (Math.abs(owner.y - FIELD_WIDTH / 2) > FIELD_WIDTH / 2 - 6 * sy || owner.action === 'heavy-touch')) count++;
    // Counter-press: just after losing the ball high up the pitch, one more player hunts it before the team drops off.
    if (reads && t.pressing !== 'low' && context.lostTicks < COUNTER_PRESS_TICKS && ballDepth > FIELD_LENGTH / 2) count++;
    if (chasing) count++;
    if (protecting || context.shortHanded) count = Math.max(1, count - 1);
    if (PITCH.id === 'small') count = Math.min(2, count);
    // Two at once and wherever he is; as long as he stands the others keep the shape instead of getting in their way.
    const sent = owner && context.sent;
    if (sent?.includes(actor.player.id)) return { x: clamp(ball.x, 1, FIELD_LENGTH - 1), y: clamp(ball.y, 1, FIELD_WIDTH - 1), action: 'press' };
    const rank = frame.pressers.indexOf(actor);
    if (!(sent && standsStill(owner)) && rank < count && rank >= 0 && (t.pressing !== 'low' || ballDepth < 60 * sx || !owner)) {
      const cover = rank === 0 ? 0 : -direction * (2.5 + rank) * sx;
      // Nobody covers passes while a man runs straight at the defence: the second one drops in behind the first.
      const running = !!owner && len2(owner.vx, owner.vy) > T.tackle.runnerPace && owner.vx * direction < -3;
      // In the cage a ball that comes loose before the goal is a chance at once, the boards keep it there. So the second one never goes for it or
      // for a pass in the own half: he stands between ball and goal.
      if (reads && PITCH.id === 'small' && rank === 1 && ballDepth < FIELD_LENGTH / 2) return { ...coverSpot(owner ?? ball, frame.pressers[0], direction), action: 'support-press' };
      // The first man contains the carrier in the own half: the second one closes the space behind him.
      if (owner && reads && rank === 1 && ballDepth < T.second.aiDepth * sx && frame.pressers[0].action === 'jockey') {
        return { ...coverSpot(owner, frame.pressers[0], direction), action: 'support-press' };
      }
      if (owner && reads && rank === 1 && !running) {
        const outlet = coverOutlet(owner, opponents, direction);
        if (outlet) {
          return { x: clamp(owner.x + (outlet.x - owner.x) * 0.38, 1, FIELD_LENGTH - 1),
            y: clamp(owner.y + (outlet.y - owner.y) * 0.38, 1, FIELD_WIDTH - 1), action: 'support-press' };
        }
      }
      return {x:clamp(ball.x+ball.vx*.22+cover,1,FIELD_LENGTH-1),y:clamp(ball.y+ball.vy*.22+(rank===0?0:(actor.y<ball.y?-1:1)*2.8*sy),1,FIELD_WIDTH-1),action:rank===0?'press':'support-press'};
    }
    depth += clamp((ballDepth-FIELD_LENGTH/2)*.35,-13*sx,9*sx);
    depth = Math.min(depth, Math.max(12*sx, ballDepth-5*sx));
    /** How far the back line moves as one (step-up or dropping off); applied after the individual duties below. */
    let lineShift = 0;
    // One block: the whole side shifts towards the ball, narrows, and nobody stands further ahead of the back line
    // than the block is long. A lead late on or a man down makes it deeper and tighter.
    const squeeze = context.shortHanded ? 0.8 : 0.88;
    y = FIELD_WIDTH / 2 + (actor.homeY - FIELD_WIDTH / 2) * width * squeeze + (ball.y - FIELD_WIDTH / 2) * 0.3;
    // The back line steps up together when the carrier has turned towards his own goal, has just lost control, or the
    // ball is played back: it squeezes the space and leaves runners offside.
    const turned = !!owner && owner.facingX * direction > 0.5;
    const backPass = !owner && ball.lastTouch !== actor.side && ball.vx * direction > 4;
    const stepUp = !reads ? 0 : owner?.action === 'heavy-touch' || turned || backPass ? 5 * sx : 0;
    // A deep line waits at the edge of the area and not on the goal line.
    const floor = t.defensiveLine === 'deep' && PITCH.id !== 'small' ? Math.min((T.style.lineFloor + style.block * T.style.blockHigher) * sx, ballDepth - 2 * sx) : -Infinity;
    const defLine = Math.max(floor, Math.min(frame.defHome + mentality + line + clamp((ballDepth - FIELD_LENGTH / 2) * .35, -13 * sx, 9 * sx), Math.max(12 * sx, ballDepth - 5 * sx)))
      + stepUp - (protecting ? 3 * sx : 0);
    const blockLength = ((t.pressing === 'gegenpress' ? 30 : t.pressing === 'low' ? 34 : 32) - (protecting || context.shortHanded ? 4 : 0) - style.block * T.style.blockShorter) * sx;
    if (actor.player.positionGroup === 'DEF') {
      depth = Math.max(depth, floor);
      lineShift = stepUp - (protecting ? 3 * sx : 0);
      // The defender who leaves the line to press is covered: his neighbours tuck in towards the gap he left.
      const first = frame.pressers[0];
      if (reads && first && first !== actor && first.player.positionGroup === 'DEF' && Math.abs(first.homeY - actor.homeY) < 20 * sy) {
        y += (first.homeY - y) * 0.25;
        depth -= 1.5 * sx;
      }
    } else {
      depth = Math.min(depth, defLine + blockLength);
      if (actor.player.positionGroup === 'MID') depth = Math.max(depth, defLine + 7 * sx);
      // One man stays up for the long ball out of the block.
      if ((style.block || style.counter) && actor === frame.outlet) depth = Math.max(depth, Math.min(ballDepth + T.style.outlet * sx, FIELD_LENGTH / 2));
    }
    // Recovery run: whoever was ahead of the ball when it was lost races back behind it (the long way home makes him sprint).
    if (reads && owner && actor.player.positionGroup !== 'GK' && homeDepth < ballDepth + 6 * sx && (direction > 0 ? actor.x : FIELD_LENGTH - actor.x) > ballDepth + 4 * sx) {
      depth = Math.min(depth, Math.max(10 * sx, ballDepth - 9 * sx));
    }
    const threat = instruction.marking !== 'zonal' ? frame.marks.get(actor.player.id) : undefined;
    if (threat) {
      const gap = instruction.marking === 'aggressive' ? 1.2 : 2.5;
      depth = (direction>0?threat.x:FIELD_LENGTH-threat.x)-gap;
      y=threat.y+(FIELD_WIDTH/2-threat.y)*.035;
    } else if (reads && owner && actor.player.positionGroup !== 'ATT') {
      // Lane cover: stand in the passing lane between the carrier and the most dangerous opponent of this zone.
      let danger: typeof owner | undefined;
      let dangerDepth = -Infinity;
      for (const other of opponents) {
        if (other === owner || other.player.positionGroup === 'GK') continue;
        if (Math.abs(other.y - actor.homeY) > 16 * sy || len2(other.x - owner.x, other.y - owner.y) > 28 * sx) continue;
        const otherDepth = direction > 0 ? FIELD_LENGTH - other.x : other.x;
        if (otherDepth > dangerDepth) { dangerDepth = otherDepth; danger = other; }
      }
      if (danger) {
        const carrierDepth = direction > 0 ? owner.x : FIELD_LENGTH - owner.x;
        const dangerPos = direction > 0 ? danger.x : FIELD_LENGTH - danger.x;
        const coverDepth = carrierDepth + (dangerPos - carrierDepth) * 0.45;
        depth += (clamp(coverDepth, homeDepth - 12 * sx, homeDepth + 14 * sx) - depth) * 0.6;
        y += (owner.y + (danger.y - owner.y) * 0.45 - y) * 0.6;
      }
    }
    // Attacked down the same flank again and again the side leans over to it, less when the ball is on the other side: that must not become an open door.
    // It comes after the covering of passing lanes, which would take most of it back; who marks a man stays with him.
    const lean = context.flank && !threat ? context.flank * clamp(1 + (ball.y - FIELD_WIDTH / 2) / FIELD_WIDTH * 4 * Math.sign(context.flank), 0, 1) : 0;
    if (lean) {
      const farBack = actor.player.positionGroup === 'DEF' && (actor.homeY - FIELD_WIDTH / 2) * lean < -16 * sy * Math.abs(lean);
      y += lean * T.flank.shift * sy * (farBack ? T.flank.farShare : 1);
      if (frame.wings[lean < 0 ? 0 : 1] === actor) {
        y += (FIELD_WIDTH / 2 + Math.sign(lean) * (FIELD_WIDTH / 2 - 10 * sy) - y) * Math.abs(lean) * T.flank.tuckIn;
        depth -= Math.abs(lean) * T.flank.tuckBack * sx;
      }
    }
    // The line moves as one, whatever each defender's own job: never past the ball, never into the six-yard box.
    if (lineShift) depth = Math.min(depth + lineShift, Math.max(10 * sx, ballDepth - 3 * sx));
    if (t.offsideTrap && actor.player.positionGroup === 'DEF' && ballDepth > FIELD_WIDTH/2) {
      // Together, but only while the man on the ball cannot pick out a runner: with time on the ball the line has to hold back.
      const first = frame.pressers[0], tight = owner && first ? clamp((T.trap.free - len2(first.x - owner.x, first.y - owner.y)) / (T.trap.free - T.trap.tight), 0, 1) : 1;
      depth += (clamp(ballDepth-T.trap.behind*sx+line,20*sx,FIELD_LENGTH/2+.5) - depth) * T.trap.step * tight;
    }
  } else {
    action = 'formation';
    depth += duty + clamp((ballDepth-FIELD_LENGTH/2)*.38,-10*sx,15*sx);
    const runners = (instruction.forwardRuns === 'often' ? 7 : instruction.forwardRuns === 'rarely' ? -5 : 0) * sx;
    if (!instruction.stayInPosition) {
      depth += runners;
      if (actor.player.positionGroup === 'MID') {
        // Distinct upper/lower channels give the carrier a pair of angled outlets.
        const ahead = instruction.duty === 'attack' || ['ap','ss','b2b','mezzala'].includes(role);
        depth = ballDepth+(ahead?9:-9)*sx+duty+mentality;
        y = clamp(carrier.y+(actor.homeY<FIELD_WIDTH/2?-1:1)*(t.width==='narrow'?8:13)*sy,5*sy,FIELD_WIDTH-5*sy);
      }
      if (['wb','w','mezzala'].includes(role)) {y=actor.homeY<FIELD_WIDTH/2?7*sy:FIELD_WIDTH-7*sy;depth+=6*sx;}
      if (['ifb','iw','if'].includes(role)) {y=FIELD_WIDTH/2+(actor.homeY-FIELD_WIDTH/2)*.40;depth+=(role==='if'?7:2)*sx;}
      if (['anchor','dlp'].includes(role)) {depth=ballDepth-13*sx;y=FIELD_WIDTH/2+(actor.homeY-FIELD_WIDTH/2)*.4;}
      if (role==='f9') {depth=ballDepth+3*sx;y=FIELD_WIDTH/2;}
      if (role==='tm') {depth=ballDepth+12*sx;y=FIELD_WIDTH/2+(actor.homeY-FIELD_WIDTH/2)*.4;}
      if (role==='poacher') {depth+=7*sx;y=FIELD_WIDTH/2+(actor.homeY-FIELD_WIDTH/2)*.35;}
      if (reads && owner && owner !== actor && actor.player.positionGroup !== 'DEF' && actor.player.positionGroup !== 'GK' && ballDepth > 30 * sx && ballDepth < 82 * sx && !['f9', 'tm', 'poacher', 'anchor', 'dlp'].includes(role)) {
        // Third man: the second-nearest option to the carrier, once a first outlet exists, runs beyond the ball into the space the first pass opens.
        // Attackers without a special role also form a triangle: wide of the carrier, ahead of him.
        let nearer = 0;
        const own = len2(actor.x - owner.x, actor.y - owner.y);
        for (const mate of teammates) if (mate !== actor && mate !== owner && len2(mate.x - owner.x, mate.y - owner.y) < own) nearer++;
        if (nearer === 1 && actor.player.positionGroup === 'MID') {
          depth = ballDepth + 13 * sx + duty;
          y = clamp(owner.y + (actor.y >= owner.y ? 1 : -1) * 10 * sy, 5 * sy, FIELD_WIDTH - 5 * sy);
        } else if (actor.player.positionGroup === 'ATT' && nearer < 3) {
          depth = ballDepth + 10 * sx + duty;
          y = clamp(owner.y + (actor.homeY < owner.y ? -1 : 1) * 12 * sy, 5 * sy, FIELD_WIDTH - 5 * sy);
        }
      }
      if (reads && owner && owner !== actor && actor.player.positionGroup === 'DEF') {
        const flank = Math.sign(actor.homeY - FIELD_WIDTH / 2);
        const wide = Math.abs(actor.homeY - FIELD_WIDTH / 2) > 16 * sy;
        if (wide && (role === 'fb' || (style.wing && role === 'wb')) && instruction.forwardRuns !== 'rarely' && Math.sign(owner.y - FIELD_WIDTH / 2) === flank && Math.abs(owner.y - FIELD_WIDTH / 2) > (15 - style.wing * 5) * sy && ballDepth > (45 - style.wing * 7) * sx) {
          // Overlap: the full-back runs past a winger who has the ball on his flank.
          depth = ballDepth + 6 * sx;
          y = FIELD_WIDTH / 2 + flank * (FIELD_WIDTH / 2 - 6 * sy);
        } else if (ballDepth < (38 + style.patience * 24) * sx && !wide && frame.pressers.indexOf(actor) < 3) {
          // Build-up from the back: the nearest centre-backs offer angled outlets behind and beside the carrier.
          depth = ballDepth - 9 * sx;
          y = clamp(owner.y + (actor.homeY < owner.y ? -1 : 1) * 11 * sy, 5 * sy, FIELD_WIDTH - 5 * sy);
        }
      }
    }
    if (style.wing && actor.player.positionGroup !== 'DEF' && Math.abs(actor.homeY - FIELD_WIDTH / 2) > 16 * sy && !instruction.stayInPosition) {
      // The winger holds the touchline until the ball is on the other side of the pitch.
      const flank = Math.sign(actor.homeY - FIELD_WIDTH / 2);
      // From there he comes in at the far post.
      const away = (carrier.y - FIELD_WIDTH / 2) * flank < -14 * sy;
      if (away && ballDepth > T.style.farFrom * sx) y = FIELD_WIDTH / 2 + flank * T.style.farPost * sy;
      else y += (FIELD_WIDTH / 2 + flank * (FIELD_WIDTH / 2 - 7 * sy) - y) * style.wing * T.style.wingHold;
    }
    if (actor.player.positionGroup === 'ATT') depth += style.push * sx;
    if (actor.player.positionGroup !== 'DEF' && !instruction.stayInPosition && ballDepth > 25 * sx) depth += strengthsOf(actor.player, team).runner * T.star.runAhead * sx;
    if (context.breaking && actor.player.positionGroup === 'ATT' && !instruction.stayInPosition) {
      // Straight away in behind, each in his own lane; how deep the line of the opponents allows is worked out below.
      depth += (FIELD_LENGTH - depth) * context.breaking;
      y += (FIELD_WIDTH / 2 + (actor.homeY - FIELD_WIDTH / 2) * .8 - y) * context.breaking;
    }
    // Chasing the game late on: midfielders and forwards push up, the full-backs join in; the centre-backs stay as cover.
    if (chasing && actor.player.positionGroup !== 'DEF') depth += 5 * sx;
    if (chasing && actor.player.positionGroup === 'DEF' && Math.abs(actor.homeY - FIELD_WIDTH / 2) > 16 * sy) depth += 4 * sx;
    // Seeing a lead out: fewer bodies forward.
    if (protecting && actor.player.positionGroup !== 'ATT') depth -= 4 * sx;
    if (t.buildUp === 'play-out-of-defence' && ballDepth<40*sx) {depth=Math.min(depth,ballDepth+12*sx);y=FIELD_WIDTH/2+(actor.homeY-FIELD_WIDTH/2)*1.1;}
    if (t.buildUp === 'long-ball' && actor.player.positionGroup === 'ATT') depth=Math.max(depth,72*sx);
    const boxRun = reads ? frame.boxRuns.get(actor.player.id) : undefined;
    if (boxRun) { depth = boxRun.depth; y = boxRun.y; }
    const lastLine = Math.max(ballDepth,opponents.length > 1 ? frame.secondDeepest : FIELD_LENGTH);
    depth=Math.min(depth,Math.max(FIELD_LENGTH/2-.5,lastLine-1.1+lineOvershoot(actor,instruction.forwardRuns,instruction.stayInPosition,tick)*sx));
    // Local separation keeps teammates from offering exactly the same pass.
    for (const mate of teammates) if (mate!==actor && mate!==owner && len2(mate.x-actor.x,mate.y-actor.y)<4) y+=(actor.homeY>=mate.homeY?1:-1)*2;
  }
  if (instruction.stayInPosition) {
    depth=clamp(depth,homeDepth-7*sx,homeDepth+7*sx);
    y=clamp(y,actor.homeY-6*sy,actor.homeY+6*sy);
  }
  return {x:clamp(direction>0?depth:FIELD_LENGTH-depth,1,FIELD_LENGTH-1),y:clamp(y,3,FIELD_WIDTH-3),action};
}

function coverOutlet(carrier: ArcadeActor, opponents: readonly ArcadeActor[], direction: 1 | -1): ArcadeActor | undefined {
  let outlet: ArcadeActor | undefined;
  let danger = 0;
  for (const opponent of opponents) {
    if (opponent === carrier || opponent.player.positionGroup === 'GK') continue;
    const gap = len2(opponent.x - carrier.x, opponent.y - carrier.y);
    const gain = (carrier.x - opponent.x) * direction;
    if (gap < 4 || gap > FIELD_LENGTH * 0.25 || gain <= 2) continue;
    const score = gain - gap * 0.35 - Math.abs(opponent.y - FIELD_WIDTH / 2) * 0.2;
    if (score > danger) { danger = score; outlet = opponent; }
  }
  return outlet;
}

/**
 * Attackers who like to run in behind misjudge the offside line now and then: for a second or two they
 * hover up to a few metres beyond the last defender. The roll is a pure function of player and time, so
 * matches stay deterministic.
 */
function lineOvershoot(actor: ArcadeActor, runs: string, stay: boolean, tick: number): number {
  if (actor.player.positionGroup !== 'ATT' || stay || runs === 'rarely') return 0;
  const window = Math.floor(tick / 100);
  const roll = (Math.imul(window + 1, 2654435761) ^ Math.imul(actor.player.kitNumber + 17, 40503)) >>> 0;
  const chance = runs === 'often' ? 90 : 80;
  const bucket = roll % 100;
  return bucket < chance ? 2 + (bucket / chance) * 4 : 0;
}
