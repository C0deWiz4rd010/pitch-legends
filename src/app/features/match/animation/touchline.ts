import * as THREE from 'three';
import type { ArcadeMatch } from '../../../core/services/arcade-match';
import type { PlayerRuntimeSnapshot, Side } from '../../../models/match.model';
import { figurePixels, fitDetail } from '../player-traces';
import type { ProceduralFootballer } from '../three-player.factory';
import { BENCH_FEET_Z, BENCH_PLACES, BENCH_SPACING, BENCH_X } from '../stadium/ground';
import { hash } from './celebration-stage';
import { Emotion, MOOD_CLIPS } from './clips-emotion';
import { CLASP, FOLDED, HUG, INSTRUCT, JACKS, KNEE_LIFTS, POINT, READY, SEATED, SIT, SIT_CLAP, SIT_DESPAIR, STRETCHES } from './clips-touchline';
import { hug, HUG_APART, HUG_TURN, shakeHands } from './greeting-pose';
import type { PoseMood } from './pose-context';
import { hypot } from './pose-math';
import { TouchFigure } from './touchline-figure';

/**
 * Life beside the pitch: the real substitutes on their benches, a coach in front of each, a few who warm up, a drink while play
 * is stopped, and the handshake of a substitution. Read from the match while it is drawn, never written to it.
 *
 * Everybody lives in scene space on the touchline's own clock, which stands still whenever the picture does. A player on the
 * pitch belongs to the match; whoever is drawn there is never drawn here as well.
 */

/** Minutes of a half after which some go and warm up, and after which they sit down again. */
const WARM_UP_FROM = 11, WARM_UP_UNTIL = 41;
/** Where they do it, metres from the halfway line, and how far outside the touchline (z). */
const WARM_NEAR = 21.5, WARM_FAR = 34;
const WARM_LANES = [-35.3, -36, -36.7], WARM_APART = 1.45;
/** The way along the boards. */
const PATH_Z = -36.7;
const COACH_Z = -35.6;
/** The handshake: both ends of it, and how long it lasts. */
const OFF_Z = -34.2, ON_Z = -34.95, GREET_SECONDS = 1.3, HUG_SECONDS = 1.9, LET_GO = 16;
/** From here two step into each other's arms: closer to each other by this much than for a handshake. */
const HUG_CLOSER = 0.12;
/** Seconds between two who leave for the bench together, and metres between two who were taken off together. */
const APART_SECONDS = 0.7, APART_METRES = 1.3;
/** How far from the halfway line two players change places. */
const SWAP_X = 4.6;
/** Nobody stands in front of the lens. */
const LENS = 2.6;
/** A play that has rested this long gives time for a drink (seconds). */
const THIRST_AFTER = 1.1;
/** Beside the pitch a figure counts as so much smaller for its level of detail. */
const ASIDE = 0.6;
/** Neither team wears one of them on purpose: the bib is the one furthest from both shirts. */
const BIBS = ['#dfe3e6', '#3d434a', '#ef7d2d', '#8fd14a'];

export interface TouchlineFrame {
  match: ArcadeMatch;
  /** Who is drawn on the pitch right now, live or in a replay. */
  players: readonly PlayerRuntimeSnapshot[];
  /** Seconds of simulation this picture is further on, or of the clock while a substitution is shown. */
  seconds: number;
  ballX: number;
  ballZ: number;
  goalBy: Side | null;
  goalAge: number;
  /** A replay shows an earlier moment: nobody may cheer about it yet. */
  replay: boolean;
  reduced: boolean;
  /** Fewer people on weaker machines. */
  few: boolean;
  camera: THREE.PerspectiveCamera;
  frustum: THREE.Frustum;
  /** Height of the picture in CSS pixels, and how many device pixels each of them has. */
  height: number;
  pixelRatio: number;
  /** Clock of the renderer in seconds. */
  now: number;
}

interface Bench {
  side: Side;
  /** Scene x of its middle. */
  x: number;
  coach: TouchFigure;
  /** Who sits where, by player id. */
  places: (string | null)[];
  roster: string[];
  warming: string[];
  /** At which end of their lanes they are, or are running to: always all together, so nobody meets anybody. */
  far: boolean;
  /** Number of the exercise, and the tick until which it lasts. */
  drill: number; drillUntil: number;
  /** The coach's next idea, and until when he follows this one. */
  idea: number; ideaUntil: number;
  /** Tick of the last chance of this side that came to nothing, and of a change of theirs. */
  gasp: number; applause: number;
  /** Tick of the next look at who should warm up. */
  callAt: number;
}

interface Change { side: Side; outId: string; inId: string; hurt: boolean }
/** Two who meet at the line; the coach takes the place of the one coming on when play goes on meanwhile. */
interface Meeting { off: TouchFigure; other: TouchFigure; x: number; bench: Bench; place: number; hug: boolean; phase: 'come' | 'greet' | 'part'; since: number; staged: boolean }
interface Bottle { x: number; y: number; z: number; fromX: number; fromY: number; fromZ: number; toX: number; toY: number; toZ: number; t: number }

export class Touchline {
  readonly group = new THREE.Group();
  private readonly figures = new Map<string, TouchFigure>();
  private readonly benches: Bench[];
  private readonly blobs: THREE.InstancedMesh;
  private readonly bottles: THREE.InstancedMesh;
  private readonly bib: string;
  private clock = 0;
  private matchTick = -1;
  private half = -1;
  /** Line-up as last seen: a new id at the same place is a substitution. */
  private readonly line: { id: string; side: Side }[] = [];
  private hurt: readonly string[] = [];
  private readonly changes: Change[] = [];
  private readonly meetings: Meeting[] = [];
  private shots = -1;
  private chance: { side: Side; at: number } | null = null;
  /** The next picture shows everybody where he belongs by now, without the way there. */
  private settled = false;
  /** One look at the line per stoppage: play has gone on since the last one. */
  private resumed = true;
  /** Seconds of the substitution being shown, or -1. */
  private shown = -1;
  private stoppedFor = 0;
  private drinker: { id: string; since: number; bottle: Bottle; done: number } | null = null;
  private served = false;
  private readonly mood: PoseMood = { kind: 'drink', since: 0 };
  private lastReduced = false;
  /** Presentation only, for the checks: figures drawn in the last picture. */
  drawn = 0;

  /** `coach` builds the figure of a side's coach, `modelOf` gives the model of a player if there is one. */
  constructor(private readonly match: ArcadeMatch, coach: (side: Side) => ProceduralFootballer, private readonly modelOf: (id: string) => ProceduralFootballer | undefined,
    shirts: readonly string[], blob: { geometry: THREE.BufferGeometry; material: THREE.Material }) {
    this.bib = bibColor(shirts);
    this.benches = (['home', 'away'] as const).map((side) => {
      const model = coach(side);
      this.group.add(model.mesh);
      return { side, x: side === 'home' ? -BENCH_X : BENCH_X, coach: new TouchFigure(`coach-${side}`, side, model), places: Array<string | null>(BENCH_PLACES).fill(null), roster: [], warming: [], far: false, drill: 0, drillUntil: 0, idea: 0, ideaUntil: 0, gasp: -1e6, applause: -1e6, callAt: 0 };
    });
    this.blobs = new THREE.InstancedMesh(blob.geometry, blob.material, 24);
    const bottle = bottleGeometry();
    this.bottles = new THREE.InstancedMesh(bottle, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }), 12);
    for (const mesh of [this.blobs, this.bottles]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false; mesh.count = 0;
      this.group.add(mesh);
    }
  }

  destroy(): void {
    for (const id of [...this.figures.keys()]) this.drop(id);
    for (const bench of this.benches) bench.coach.model.destroy();
    this.blobs.dispose();
    this.bottles.geometry.dispose(); (this.bottles.material as THREE.Material).dispose(); this.bottles.dispose();
    this.group.removeFromParent();
  }

  get tick(): number { return this.clock * 60; }
  /** A substitution is being shown and the match waits for it. */
  get showing(): boolean { return this.shown >= 0; }

  /** Looks at the live match, before it is drawn: who has come on, who has gone off. */
  observe(): void {
    const { match } = this, half = match.football.extra ? 1 + match.football.extra.period : match.halftimeReached ? 1 : 0;
    // Another half, a restored match or a jump: everybody is where he belongs.
    const jump = this.matchTick < 0 || match.tick < this.matchTick || match.tick - this.matchTick > 900 || half !== this.half;
    if (jump) { this.settled = false; this.changes.length = 0; this.endShow(); }
    if (jump || match.rule.phase === 'playing' || match.rule.phase === 'advantage') this.resumed = true;
    this.matchTick = match.tick; this.half = half;
    for (let place = 0; place < match.actors.length; place++) {
      const actor = match.actors[place], entry = this.line[place] ??= { id: actor.player.id, side: actor.side };
      if (entry.id !== actor.player.id) {
        if (!jump && entry.side === actor.side && actor.active) this.changes.push({ side: actor.side, outId: entry.id, inId: actor.player.id, hurt: this.wasHurt(entry.id) });
        entry.id = actor.player.id; entry.side = actor.side;
      }
    }
    this.line.length = match.actors.length;
    this.hurt = match.football.injuredIds ?? [];
    if (this.shots > match.shotLog.length || this.shots < 0) this.shots = match.shotLog.length;
    for (; this.shots < match.shotLog.length; this.shots++) { const shot = match.shotLog[this.shots]; if (shot.xG >= 0.11 && !shot.goal) this.chance = { side: shot.side, at: this.tick }; }
    if (this.shown > 0 && !this.meetings.some((meeting) => meeting.staged && (meeting.phase !== 'part' || this.tick - meeting.since < 95))) this.endShow();
  }

  /** The match forgets an injury with the change, which can come within the same picture: its report still knows. */
  private wasHurt(id: string): boolean {
    return this.hurt.includes(id) || this.match.events.some((event) => event.type === 'injury' && event.playerId === id);
  }

  /** Shows the changes just made at the line while the match waits. False when there is nothing to show or no moment for it. */
  startShow(few: boolean): boolean {
    this.observe();
    if (this.showing) return true;
    const { phase } = this.match.rule;
    if (!this.changes.length || !this.settled || !this.resumed || phase === 'playing' || phase === 'advantage' || phase === 'penalty' || this.match.shootout) return false;
    const pairs = this.changes.splice(0, few ? 2 : 3), centre = this.showX = (pairs[0].side === 'home' ? -1 : 1) * SWAP_X;
    let count = 0;
    pairs.forEach((change, index) => {
      const bench = this.benchOf(change.side), on = this.figure(change.inId, change.side), off = this.figure(change.outId, change.side);
      if (!on || !off) return;
      const x = centre + (index - (pairs.length - 1) / 2) * 2.3;
      const place = this.leaveSeat(bench, change.inId, change.outId), hug = hash(this.match.tick, index + 40) % 5 < 2, closer = hug ? HUG_CLOSER : 0;
      on.bib = null; on.model.mesh.castShadow = off.model.mesh.castShadow = true;
      on.place(x, ON_Z + closer, 0); on.act(READY, this.tick - index * 17);
      off.place(x + (x < 0 ? 0.5 : -0.5), change.hurt ? -31.6 : -29.6 + index * 0.7, Math.PI);
      off.limp = change.hurt ? 1 : 0; off.act(null, this.tick);
      off.vz = change.hurt ? -1.5 : -3.2;
      off.walk([[x, OFF_Z - closer]], change.hurt ? 1.6 : 3.4);
      this.meetings.push({ off, other: on, x, bench, place, hug, phase: 'come', since: this.tick, staged: true });
      count++;
    });
    if (!count) return false;
    // More than the picture has room for: the others are through already, he waits for nobody a second time.
    for (const change of this.changes.splice(0)) this.seatAtOnce(change);
    this.shown = 0; this.resumed = false;
    return true;
  }
  private showX = 0;

  /** Back to the match at once: whoever was on his way off is at the line, whoever comes on belongs to the pitch again. */
  endShow(): void {
    if (this.shown < 0) return;
    this.shown = -1;
    for (let i = this.meetings.length - 1; i >= 0; i--) {
      const meeting = this.meetings[i];
      if (!meeting.staged) continue;
      this.drop(meeting.other.id);
      const { off } = meeting;
      off.touch = null; off.model.mesh.castShadow = false;
      if (meeting.phase !== 'part') { off.place(meeting.x, OFF_Z - 0.4, Math.PI); this.sendHome(off, meeting.bench, meeting.place); }
      this.meetings.splice(i, 1);
    }
  }

  /** Drawn here and not on the pitch: the one who comes on while his arrival is shown. */
  claims(id: string): boolean { return this.shown >= 0 && this.meetings.some((meeting) => meeting.staged && (meeting.other.id === id || meeting.off.id === id)); }
  /** In the way of that picture. */
  blocks(x: number, z: number): boolean { return this.shown >= 0 && z < -20 && Math.abs(x - this.showX) < 11; }

  /** Camera of the substitution, low on the pitch beside the two. */
  shot(out: { x: number; y: number; z: number; lookX: number; lookY: number; lookZ: number; fov: number }): typeof out {
    const t = THREE.MathUtils.smoothstep(this.shown, 0, 4.4), inwards = this.showX < 0 ? 1 : -1, wide = this.meetings.filter((meeting) => meeting.staged).length > 1 ? 1.5 : 0;
    out.x = this.showX + inwards * (4.6 + wide - 0.9 * t); out.y = 1.7 - 0.1 * t; out.z = -31.3 + wide - 0.7 * t;
    out.lookX = this.showX - inwards * 0.2; out.lookY = 1.12; out.lookZ = -34.7; out.fov = 33 + wide * 2;
    return out;
  }

  /** What a player on the pitch does at the line while nobody needs him, or undefined. */
  moodOf(id: string, tick: number): PoseMood | undefined {
    if (!this.drinker || this.drinker.id !== id || this.drinker.done >= 0) return undefined;
    this.mood.since = tick - (this.tick - this.drinker.since);
    return this.mood;
  }

  update(frame: TouchlineFrame): void {
    const { seconds, reduced } = frame;
    this.clock += seconds;
    if (this.shown >= 0) this.shown += seconds;
    if (reduced !== this.lastReduced) { this.lastReduced = reduced; this.settled = false; }
    this.takeSeats(frame);
    // A change nobody could wait for: play goes on, and he leaves by the shortest way.
    if (seconds > 0 && this.shown < 0 && this.changes.length) for (const change of this.changes.splice(0)) this.quietChange(change);
    if (!this.settled) { this.settle(frame); this.settled = true; }
    if (seconds > 0) {
      if (this.chance && this.tick - this.chance.at > 78) { if (frame.goalAge > 3) this.benchOf(this.chance.side).gasp = this.tick; this.chance = null; }
      for (const bench of this.benches) { this.warmUp(bench, frame); this.sit(bench, frame); this.coach(bench, frame); }
      for (let i = this.meetings.length - 1; i >= 0; i--) if (this.meet(this.meetings[i], seconds)) this.meetings.splice(i, 1);
      for (const figure of this.everybody()) figure.move(seconds, frame.ballX - figure.x, frame.ballZ - figure.z);
      this.thirst(frame);
    }
    this.draw(frame);
  }

  /** Whoever is on the bench of the match gets his place; whoever is not any more, or is seen on the pitch, is let go. */
  private takeSeats(frame: TouchlineFrame): void {
    // A replay may show him from before he was taken off; afterwards he is back in his place.
    for (const player of frame.players) if (this.figures.has(player.id) && !this.claims(player.id)) {
      for (let i = this.meetings.length - 1; i >= 0; i--) if (this.meetings[i].off.id === player.id) this.meetings.splice(i, 1);
      this.drop(player.id); this.rosterTick = -1;
    }
    if (this.missing && !frame.replay || frame.few !== this.lastFew) { this.missing = false; this.lastFew = frame.few; this.rosterTick = -1; }
    for (const bench of this.benches) {
      if (this.settled && this.rosterTick === this.match.teleportEpoch) continue;
      const gone = this.match.football.subbedOutIds ?? [], team = bench.side === 'home' ? this.match.home : this.match.away;
      // Whoever was taken off gets a seat in any case: he is on his way to it.
      const free = this.match.benchFor(bench.side), room = frame.few ? Math.max(4, team.players.filter((player) => gone.includes(player.id)).length) : BENCH_PLACES;
      const keepers = free.filter((player) => player.positionGroup === 'GK'), others = free.filter((player) => player.positionGroup !== 'GK');
      const wanted = [...team.players.filter((player) => gone.includes(player.id)), ...others.slice(0, room - Math.min(1, keepers.length)), ...keepers.slice(0, 1)].map((player) => player.id);
      bench.roster = wanted.filter((id) => this.modelOf(id)).slice(0, room);
      for (const id of [...this.figures.keys()]) { const figure = this.figures.get(id)!; if (figure.side === bench.side && !bench.roster.includes(id) && !this.meetings.some((meeting) => meeting.off.id === id || meeting.other.id === id)) this.drop(id); }
      bench.places.forEach((id, place) => { if (id && !bench.roster.includes(id) && !this.meetings.some((meeting) => meeting.off.id === id)) bench.places[place] = null; });
      for (const id of bench.roster) {
        if (bench.places.includes(id) || this.line.some((entry) => entry.id === id) || this.changes.some((change) => change.outId === id)) continue;
        if (frame.players.some((player) => player.id === id)) { this.missing = true; continue; }
        const place = PLACE_ORDER.find((index) => index < room && !bench.places[index]);
        if (place === undefined) break;
        bench.places[place] = id;
        this.seat(bench, id, place);
      }
    }
    this.rosterTick = this.match.teleportEpoch;
  }
  private rosterTick = -1;
  /** Somebody of the bench is being seen in a replay. */
  private missing = false;
  private lastFew = false;

  private seat(bench: Bench, id: string, place: number): void {
    const figure = this.figure(id, bench.side);
    if (!figure) return;
    figure.limp = 0; figure.touch = null; figure.bib = null;
    figure.place(seatX(bench, place), BENCH_FEET_Z);
    this.sitDown(figure, place);
  }

  /** Two neighbours share a clock and look at each other when they talk. */
  private sitDown(figure: TouchFigure, place: number): void { figure.act(SIT, this.tick - hash(this.match.config.seed, (place >> 1) + (figure.side === 'home' ? 0 : 20)) % 960, place % 2 === 1); }

  /** Everybody at once where he would be by now: at the start, after a jump or another half. */
  private settle(frame: TouchlineFrame): void {
    this.meetings.length = 0; this.drinker = null; this.chance = null;
    for (const bench of this.benches) {
      bench.warming.length = 0; bench.far = false; bench.drillUntil = 0; bench.ideaUntil = 0; bench.gasp = bench.applause = -1e6;
      bench.places.forEach((id, place) => { if (id) this.seat(bench, id, place); });
      bench.coach.place(bench.x + (bench.side === 'home' ? 1.4 : -1.4), COACH_Z); bench.coach.act(FOLDED, this.tick);
      this.callWarmUp(bench, frame);
      for (const id of bench.warming) { const figure = this.figures.get(id); figure?.place(station(bench, figure.lane, false), WARM_LANES[figure.lane]); }
    }
  }

  private callWarmUp(bench: Bench, frame: TouchlineFrame): void {
    const time = minuteOfHalf(this.match), ready = bench.places.filter((id): id is string => !!id && !this.match.football.subbedOutIds?.includes(id) && !this.modelOf(id)!.goalkeeper);
    const wanted = frame.reduced || this.match.shootout || time < WARM_UP_FROM || time > WARM_UP_UNTIL ? 0 : Math.min(frame.few ? 1 : 1 + hash(this.match.config.seed, this.half * 2 + (bench.side === 'home' ? 1 : 0)) % 3, Math.max(0, ready.length - 1));
    const leaving: TouchFigure[] = [];
    for (let i = bench.warming.length - 1; i >= 0; i--) {
      const id = bench.warming[i];
      if (i < wanted && ready.includes(id)) continue;
      bench.warming.splice(i, 1);
      const figure = this.figures.get(id);
      if (figure && bench.places.includes(id)) leaving.push(figure);
    }
    // One after the other, whoever is nearest to the bench first.
    leaving.sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
    leaving.forEach((figure, index) => { this.sendHome(figure, bench, bench.places.indexOf(figure.id)); figure.wait(index * APART_SECONDS); });
    // The way out is free again once those on their way home have sat down.
    const busy = this.meetings.some((meeting) => meeting.bench === bench) || bench.places.some((id) => id && !bench.warming.includes(id) && this.figures.get(id)?.arrived === false);
    for (let i = 0; !busy && bench.warming.length < wanted && i < ready.length; i++) {
      const id = ready[(i + hash(this.match.config.seed, this.half + 7) ) % ready.length], figure = this.figures.get(id);
      if (!figure || bench.warming.includes(id)) continue;
      // Those who are there keep their lanes; he gets a free one.
      figure.lane = WARM_LANES.findIndex((_, lane) => !bench.warming.some((other) => this.figures.get(other)?.lane === lane));
      bench.warming.push(id);
      figure.act(null, this.tick);
      figure.bib = this.bib;
      figure.walk([[figure.x, PATH_Z + 0.1], [bench.x + outwards(bench) * 5, PATH_Z + 0.1], [station(bench, figure.lane, bench.far), WARM_LANES[figure.lane]]], 2.9);
      bench.drillUntil = this.tick + 60 * 6;
    }
  }

  /** One exercise after the other, together; a few steps back while the ball is near. */
  private warmUp(bench: Bench, frame: TouchlineFrame): void {
    if (this.tick >= bench.callAt) { bench.callAt = this.tick + 45; this.callWarmUp(bench, frame); }
    if (!bench.warming.length) return;
    const penalty = this.match.rule.phase === 'penalty';
    if (this.tick >= bench.drillUntil) {
      bench.drill++;
      const kind = drillOf(this.match.config.seed, bench);
      if (kind === 'jog' || kind === 'side') bench.far = !bench.far;
      bench.drillUntil = this.tick + (kind === 'jog' ? 330 : kind === 'side' ? 390 : kind === 'watch' ? 200 : 270);
      for (const id of bench.warming) {
        const figure = this.figures.get(id)!, { lane } = figure;
        if (kind === 'jog' || kind === 'side') {
          figure.act(null, this.tick);
          figure.walk([[station(bench, lane, bench.far), WARM_LANES[lane]]], kind === 'jog' ? 3 : 2.1, kind === 'side' ? 0 : null);
        } else figure.act(kind === 'knees' ? KNEE_LIFTS : kind === 'jacks' ? JACKS : kind === 'stretch' ? STRETCHES[(bench.drill + lane) % STRETCHES.length] : null, this.tick + lane * 7);
      }
    }
    for (const id of bench.warming) {
      const figure = this.figures.get(id)!;
      // The play comes his way, or somebody takes a penalty: he lets it be and watches.
      if (!penalty && !(frame.ballZ < -25 && Math.abs(frame.ballX - figure.x) < 9)) continue;
      figure.act(null, this.tick);
      if (figure.speed < 0.5 && figure.z > PATH_Z + 0.2 && !penalty) figure.walk([[figure.x, PATH_Z - 0.05]], 1.6, 0);
      else if (penalty) figure.stop();
    }
  }

  private sit(bench: Bench, frame: TouchlineFrame): void {
    const scored = !frame.replay && frame.goalAge < 8 ? frame.goalBy : null;
    for (let place = 0; place < bench.places.length; place++) {
      const id = bench.places[place], figure = id ? this.figures.get(id) : undefined;
      if (!figure || !figure.arrived || figure.speed > 0 || bench.warming.includes(id!) || this.meets(figure)) continue;
      const nature = hash(this.match.config.seed, place + (bench.side === 'home' ? 100 : 200)), delay = (nature % 40) / 100;
      const age = frame.goalAge - delay;
      let does: Emotion = SIT;
      if (scored === bench.side && age > 0.1 && age < 4.2 + nature % 3) does = MOOD_CLIPS[nature % 4 === 0 ? 'applaud' : 'cheer'];
      else if (scored === bench.side && age > 0.1 && age < 7.8) does = SIT_CLAP;
      else if (scored && scored !== bench.side && age > 0.3 && age < 5 + nature % 3) does = nature % 3 ? SIT_DESPAIR : SIT;
      else if (!frame.replay) {
        const gasp = this.tick - bench.gasp - delay * 60, clap = this.tick - bench.applause - delay * 60;
        if (gasp > 0 && gasp < 95 + nature % 40) does = nature % 5 < 3 ? SIT_DESPAIR : nature % 5 === 3 ? SIT_CLAP : SIT;
        else if (clap > 0 && clap < 170 + nature % 60) does = SIT_CLAP;
      }
      if (does === SIT) { if (figure.emotion !== SIT) this.sitDown(figure, place); } else figure.act(does, this.tick);
    }
  }

  private coach(bench: Bench, frame: TouchlineFrame): void {
    const { coach } = bench, scored = !frame.replay && frame.goalAge < 7 ? frame.goalBy : null;
    if (this.meets(coach)) return;
    if (scored) { coach.stop(); coach.act(scored === bench.side ? MOOD_CLIPS[frame.goalAge < 4.6 ? 'cheer' : 'applaud'] : MOOD_CLIPS[frame.goalAge < 4 ? 'hands-on-head' : 'hands-on-hips'], this.tick); bench.ideaUntil = this.tick + 40; return; }
    // Somebody passes: he makes room.
    const passing = this.everybody().find((figure) => figure !== coach && figure.speed > 0.5 && Math.abs(figure.x - coach.x) < 0.75 && Math.abs(figure.z - coach.z) < 1.3);
    if (passing && coach.arrived) { coach.act(null, this.tick); coach.walk([[coach.x + (coach.x > passing.x ? 1 : -1) * 1.2, COACH_Z]], 1.7); bench.ideaUntil = this.tick + 80; return; }
    if (this.tick < bench.ideaUntil) return;
    const draw = hash(this.match.config.seed + bench.idea++, bench.side === 'home' ? 3 : 4);
    const losing = bench.side === 'home' ? this.match.homeScore < this.match.awayScore : this.match.awayScore < this.match.homeScore;
    if (frame.reduced) { coach.act(FOLDED, this.tick); bench.ideaUntil = this.tick + 600; return; }
    if (draw % 3 === 0) {
      const x = bench.x + ((draw >>> 4) % 76) / 10 - 3.8;
      coach.act((draw >>> 9) % 3 ? null : MOOD_CLIPS.applaud, this.tick);
      coach.walk([[x, COACH_Z + ((draw >>> 12) % 7) / 10 - 0.3]], 1.35);
      bench.ideaUntil = this.tick + Math.abs(x - coach.x) / 1.35 * 60 + 50;
      return;
    }
    const pick = (draw >>> 5) % (losing ? 8 : 10);
    const [does, seconds] = pick < 2 ? [POINT, 3.6] as const : pick < 4 ? [INSTRUCT, 5.4] as const : pick < 5 ? [MOOD_CLIPS.protest, 3.5] as const : pick < 7 ? [MOOD_CLIPS['hands-on-hips'], 6] as const : pick < 8 ? [MOOD_CLIPS.applaud, 2.6] as const : [FOLDED, 9] as const;
    coach.act(does, this.tick);
    bench.ideaUntil = this.tick + seconds * 60;
  }

  /** Play went on (or nobody wants to watch): he is at the line, the coach has a hand for him, and then he sits down. */
  private quietChange(change: Change): void {
    const bench = this.benchOf(change.side), place = this.leaveSeat(bench, change.inId, change.outId);
    if (this.figures.has(change.inId)) this.drop(change.inId);
    const off = this.figure(change.outId, change.side);
    if (!off) return;
    const inwards = bench.x < 0 ? 1 : -1, x = bench.x + inwards * 2.6;
    // Taken off together they leave the pitch beside each other, not on one spot.
    let from = x + inwards * 1.6;
    while (this.everybody().some((figure) => figure !== off && hypot(figure.x - from, figure.z - OFF_Z + 0.35) < APART_METRES - 0.1)) from += inwards * APART_METRES;
    off.place(from, OFF_Z - 0.35, -inwards * Math.PI / 2);
    off.limp = change.hurt ? 1 : 0;
    off.act(null, this.tick);
    bench.applause = this.tick;
    // A second man at the same moment does not wait for the coach.
    if (this.meets(bench.coach)) { this.sendHome(off, bench, place); return; }
    off.walk([[x, OFF_Z - 0.75]], 1.5);
    bench.coach.act(null, this.tick); bench.coach.walk([[x - inwards * (change.hurt ? 0.5 : 0.75), OFF_Z - 0.85]], 2.1);
    this.meetings.push({ off, other: bench.coach, x, bench, place, hug: change.hurt, phase: 'come', since: this.tick, staged: false });
  }

  /** Nobody saw him go: he sits there already. */
  private seatAtOnce(change: Change): void {
    const bench = this.benchOf(change.side), place = this.leaveSeat(bench, change.inId, change.outId);
    if (this.figures.has(change.inId)) this.drop(change.inId);
    this.seat(bench, change.outId, place);
  }

  private meets(figure: TouchFigure): boolean {
    for (const meeting of this.meetings) if (meeting.off === figure || meeting.other === figure) return true;
    return false;
  }

  /** One step of a meeting; true when it is over. */
  private meet(meeting: Meeting, seconds: number): boolean {
    const { off, other, bench } = meeting, age = this.tick - meeting.since;
    if (meeting.phase === 'come') {
      if ((!off.arrived || !other.arrived || off.speed > 0.25) && age < 360) return false;
      meeting.phase = 'greet'; meeting.since = this.tick;
      for (const [figure, partner] of [[off, other], [other, off]] as const) {
        figure.act(meeting.hug ? HUG : CLASP, this.tick, false);
        figure.touch = (self, tick) => this.join(self, partner, tick - meeting.since, meeting.hug);
      }
      return false;
    }
    if (meeting.phase === 'greet') {
      // Closer for an embrace, and eye to eye.
      const last = greetingTicks(meeting.hug), over = age > last - LET_GO;
      const dx = other.x - off.x, dz = other.z - off.z, gap = hypot(dx, dz), apart = !meeting.hug ? 0.78 : over ? 0.6 : HUG_APART;
      const step = THREE.MathUtils.clamp(gap - apart, -0.8 * seconds, 0.5 * seconds) / 2;
      if (gap > 0.01) { off.x += dx / gap * step; off.z += dz / gap * step; other.x -= dx / gap * step; other.z -= dz / gap * step; }
      const aside = meeting.hug && !over ? HUG_TURN : 0;
      off.turn(dx, dz, seconds, aside); other.turn(-dx, -dz, seconds, aside);
      // The arms come down first: whoever walked off with them ahead would draw them through the other one.
      if (over) { off.act(null, this.tick); other.act(null, this.tick); }
      if (age < last) return false;
      meeting.phase = 'part'; meeting.since = this.tick;
      off.touch = other.touch = null;
      if (meeting.staged) {
        // The other one leaves towards the bench, so he passes on the far side of him, and then away from the lens.
        const side = this.showX < 0 ? -1 : 1;
        other.walk([[other.x - side * 0.95, other.z + 0.5], [other.x + side * 1.8, -24]], 5.4);
      } else { other.act(MOOD_CLIPS.applaud, this.tick); bench.ideaUntil = this.tick + 110; }
      this.sendHome(off, bench, meeting.place);
      return !meeting.staged;
    }
    return false;
  }

  /** The hands of a meeting, over the last pose of both. */
  private join(figure: TouchFigure, partner: TouchFigure, age: number, together: boolean): void {
    const still = this.lastReduced, last = greetingTicks(together);
    const share = (still ? 1 : THREE.MathUtils.smoothstep(age, together ? 4 : 6, together ? 26 : 20)) * (1 - THREE.MathUtils.smoothstep(age, last - LET_GO - 4, last - 2));
    if (together) { hug(figure, partner, share, still ? 0 : Math.max(0, Math.sin((age - 30) * 0.3)) * 0.05 * share); return; }
    shakeHands(figure, partner, share, still ? 1 : THREE.MathUtils.smoothstep(age, 16, 30), still ? 0 : Math.sin(Math.max(0, age - 20) * 0.42) * 0.03 * share);
  }

  private sendHome(figure: TouchFigure, bench: Bench, place: number): void {
    const x = seatX(bench, place);
    figure.act(null, this.tick);
    figure.walk([[figure.x + (x - figure.x) * 0.3, PATH_Z + 0.1], [x, PATH_Z - 0.6], [x, BENCH_FEET_Z]], figure.limp ? 1.2 : 2);
  }

  /** Takes the one who comes on from his place, which the other one gets. */
  private leaveSeat(bench: Bench, inId: string, outId: string): number {
    const warm = bench.warming.indexOf(inId);
    if (warm >= 0) bench.warming.splice(warm, 1);
    let place = bench.places.indexOf(inId);
    if (place < 0) place = PLACE_ORDER.find((index) => !bench.places[index]) ?? 0;
    bench.places[place] = outId;
    return place;
  }

  /** Near the far line, far from the ball and waiting: time for a drink. The bottle comes from the line and goes back there. */
  private thirst(frame: TouchlineFrame): void {
    const { rule } = this.match, stopped = !frame.replay && rule.phase !== 'playing' && rule.phase !== 'advantage' && rule.phase !== 'penalty' && !this.match.shootout;
    this.stoppedFor = stopped ? this.stoppedFor + frame.seconds : 0;
    if (!stopped) this.served = false;
    const { drinker } = this;
    if (drinker) {
      const { bottle } = drinker;
      bottle.t += frame.seconds;
      const player = frame.players.find((candidate) => candidate.id === drinker.id);
      if (drinker.done < 0 && (!stopped || !player || hypot(player.vx, player.vy) > 0.8 || this.tick - drinker.since > 420)) {
        drinker.done = this.tick;
        bottle.fromX = bottle.x; bottle.fromY = bottle.y; bottle.fromZ = bottle.z; bottle.t = 0;
        bottle.toX = bottle.x + 0.6; bottle.toY = 0.04; bottle.toZ = -34.9;
      }
      if (drinker.done >= 0 && this.tick - drinker.done > 900) this.drinker = null;
      return;
    }
    if (this.served || this.stoppedFor < THIRST_AFTER || frame.reduced || this.shown >= 0) return;
    const mirror = this.match.currentAttackDirection;
    let best: PlayerRuntimeSnapshot | null = null, bestZ = -20;
    for (const player of frame.players) {
      const x = (player.x - 52.5) * mirror, z = player.y - 34;
      if (!player.active || z >= bestZ || hypot(player.vx, player.vy) > 0.15 || player.action !== 'idle' || player.id === this.match.selectedPlayerId || player.id === this.match.ball.ownerId || hypot(x - frame.ballX, z - frame.ballZ) < 11 || this.modelOf(player.id)?.goalkeeper) continue;
      best = player; bestZ = z;
    }
    this.served = true;
    if (!best) return;
    const x = (best.x - 52.5) * mirror;
    this.drinker = { id: best.id, since: this.tick, done: -1, bottle: { x, y: 0.1, z: -34.7, fromX: x + 0.8, fromY: 0.1, fromZ: -34.8, toX: x, toY: 1, toZ: bestZ, t: 0 } };
  }

  private draw(frame: TouchlineFrame): void {
    const { camera } = frame;
    let blobs = 0;
    this.drawn = 0;
    let order = 0;
    for (const figure of this.everybody()) {
      order++;
      const { mesh, recipe } = figure.model;
      SPHERE.center.set(figure.x, 1, figure.z);
      const far = camera.position.distanceTo(SPHERE.center);
      if (far < LENS || !frame.frustum.intersectsSphere(SPHERE)) { figure.hide(); continue; }
      const pixels = figurePixels(recipe.height, far, camera.fov, frame.height, 1);
      // Nobody looks at them while the ball rolls: full faces and hands only once they are large, or shown.
      fitDetail(figure.model, pixels * frame.pixelRatio * (this.shown >= 0 ? 1 : ASIDE), !frame.few, frame.now);
      const calm = figure.speed === 0 && figure.emotion;
      const interval = pixels > 150 || this.shown >= 0 ? 0 : !calm ? 1 / 32 : figure.emotion === SIT && pixels < 110 ? 1 / 8 : 1 / 16;
      figure.show(this.tick, this.clock, interval, frame.ballX, frame.ballZ, frame.reduced);
      this.drawn++;
      if (blobs < 24) { MATRIX.makeRotationX(-Math.PI / 2).scale(BLOB).setPosition(mesh.position.x, 0.014, mesh.position.z); this.blobs.setMatrixAt(blobs++, MATRIX); }
    }
    this.blobs.count = blobs; this.blobs.instanceMatrix.needsUpdate = true;
    this.drawBottles();
  }

  private drawBottles(): void {
    let count = 0;
    // Three stand ready at the edge of each technical area.
    if (this.bottles.count === 0) for (const bench of this.benches) for (let i = 0; i < 3; i++) this.bottles.setMatrixAt(count++, MATRIX.makeTranslation(bench.x - outwards(bench) * (4.3 - i * 0.16), 0, -37.65 + (i % 2) * 0.1));
    count = 6;
    const { drinker } = this;
    if (drinker) {
      const { bottle } = drinker, model = this.modelOf(drinker.id), flight = THREE.MathUtils.clamp(bottle.t / 0.42, 0, 1);
      let turn = 0;
      if (drinker.done < 0 && model?.mesh.visible) {
        const hand = model.joints.rightHand;
        hand.updateWorldMatrix(true, false); model.joints.head.updateWorldMatrix(true, false);
        HAND.set(0.01, -0.075, 0.03).applyMatrix4(hand.matrixWorld);
        MOUTH.copy(model.headForm?.mouth ?? LIPS).applyMatrix4(model.joints.head.matrixWorld);
        AXIS.subVectors(MOUTH, HAND);
        const near = 1 - THREE.MathUtils.smoothstep(AXIS.length(), 0.22, 0.45);
        AXIS.normalize().lerp(UP, 1 - near).normalize();
        bottle.toX = HAND.x - AXIS.x * 0.08; bottle.toY = HAND.y - AXIS.y * 0.08; bottle.toZ = HAND.z - AXIS.z * 0.08;
        ROLL.setFromUnitVectors(UP, AXIS);
      } else { turn = 1; ROLL.setFromAxisAngle(AXIS.set(0, 0, 1), flight * Math.PI * 2.5); }
      bottle.x = THREE.MathUtils.lerp(bottle.fromX, bottle.toX, flight); bottle.z = THREE.MathUtils.lerp(bottle.fromZ, bottle.toZ, flight);
      bottle.y = THREE.MathUtils.lerp(bottle.fromY, bottle.toY, flight) + Math.sin(flight * Math.PI) * 0.55;
      if (turn || model?.mesh.visible) this.bottles.setMatrixAt(count++, MATRIX.makeRotationFromQuaternion(ROLL).setPosition(bottle.x, bottle.y, bottle.z));
    }
    this.bottles.count = count; this.bottles.instanceMatrix.needsUpdate = true;
  }

  /** Nothing of all this is in the picture (weak machine, software rendering). */
  setVisible(visible: boolean): void {
    this.group.visible = visible;
    // The match must not go on waiting for a picture nobody draws.
    if (!visible) { this.endShow(); this.meetings.length = this.changes.length = 0; }
    if (!visible) for (const id of [...this.figures.keys()]) this.drop(id);
    if (!visible) { this.settled = false; for (const bench of this.benches) bench.places.fill(null); }
  }

  /** What is going on, for the checks. */
  report(): { id: string; side: Side; x: number; z: number; speed: number; seated: boolean; warming: boolean }[] {
    return [...this.figures.values()].map((figure) => ({ id: figure.id, side: figure.side, x: figure.x, z: figure.z, speed: figure.speed, seated: !!figure.emotion && SEATED.has(figure.emotion), warming: this.benchOf(figure.side).warming.includes(figure.id) }));
  }

  private benchOf(side: Side): Bench { return this.benches[side === 'home' ? 0 : 1]; }

  private readonly all: TouchFigure[] = [];
  private everybody(): TouchFigure[] {
    this.all.length = 0;
    for (const bench of this.benches) if (bench.roster.length) this.all.push(bench.coach); else bench.coach.hide();
    for (const figure of this.figures.values()) this.all.push(figure);
    return this.all;
  }

  private figure(id: string, side: Side): TouchFigure | undefined {
    let figure = this.figures.get(id);
    const model = figure ? undefined : this.modelOf(id);
    if (model) this.figures.set(id, figure = new TouchFigure(id, side, model));
    return figure;
  }

  private drop(id: string): void {
    this.figures.get(id)?.release();
    this.figures.delete(id);
    for (const bench of this.benches) {
      const place = bench.places.indexOf(id), warm = bench.warming.indexOf(id);
      if (place >= 0) bench.places[place] = null;
      if (warm >= 0) bench.warming.splice(warm, 1);
    }
  }
}

/** From the middle outwards, so that a short bench does not sit in one corner. */
const PLACE_ORDER = [2, 3, 1, 4, 0, 5, 6];
function seatX(bench: { x: number }, place: number): number { return bench.x + (place - (BENCH_PLACES - 1) / 2) * BENCH_SPACING; }
function outwards(bench: { x: number }): number { return bench.x < 0 ? -1 : 1; }

/** Where somebody warms up: the near or the far end of his lane, clear of the others there. */
function station(bench: { x: number }, lane: number, far: boolean): number { return outwards(bench) * (far ? WARM_FAR - (WARM_LANES.length - 1 - lane) * WARM_APART : WARM_NEAR + lane * WARM_APART); }
function greetingTicks(together: boolean): number { return (together ? HUG_SECONDS : GREET_SECONDS) * 60; }

/** Minutes played in this half (the periods of extra time count as warm already). */
export function minuteOfHalf(match: Pick<ArcadeMatch, 'footballMinute' | 'halftimeReached' | 'football'>): number {
  return match.football.extra ? WARM_UP_FROM : match.halftimeReached ? match.footballMinute - 45 : match.footballMinute;
}

type Drill = 'jog' | 'side' | 'knees' | 'jacks' | 'stretch' | 'watch';
const DRILLS: readonly Drill[] = ['jog', 'stretch', 'jog', 'knees', 'side', 'stretch', 'jog', 'jacks', 'watch', 'side', 'stretch'];
function drillOf(seed: number, bench: Bench): Drill { return DRILLS[(bench.drill + hash(seed, bench.side === 'home' ? 11 : 12)) % DRILLS.length]; }

/** The bib that looks least like either shirt. */
export function bibColor(shirts: readonly string[]): string {
  let best = BIBS[0], most = -1;
  for (const bib of BIBS) {
    const a = new THREE.Color(bib), apart = Math.min(...shirts.map((shirt) => { const b = new THREE.Color(shirt); return hypot(a.r - b.r, a.g - b.g, a.b - b.b); }));
    if (apart > most) { most = apart; best = bib; }
  }
  return best;
}

/** A sports bottle, 21 cm, standing on its base. */
function bottleGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.LatheGeometry([[0, 0], [0.034, 0], [0.036, 0.02], [0.036, 0.135], [0.026, 0.155], [0.024, 0.158], [0.027, 0.162], [0.026, 0.182], [0.011, 0.187], [0.009, 0.21], [0, 0.21]].map(([x, y]) => new THREE.Vector2(x, y)), 10);
  const position = geometry.getAttribute('position'), colors: number[] = [], body = new THREE.Color('#e9f3f7'), cap = new THREE.Color('#1f6fc2');
  for (let i = 0; i < position.count; i++) { const color = position.getY(i) > 0.157 ? cap : body; colors.push(color.r, color.g, color.b); }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

const SPHERE = new THREE.Sphere(new THREE.Vector3(), 1.4), MATRIX = new THREE.Matrix4(), BLOB = new THREE.Vector3(1, 0.66, 1), UP = new THREE.Vector3(0, 1, 0);
const LIPS = new THREE.Vector3(0, 0.05, 0.12), HAND = new THREE.Vector3(), MOUTH = new THREE.Vector3(), AXIS = new THREE.Vector3(), ROLL = new THREE.Quaternion();
