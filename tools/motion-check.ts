// How the footballers move in real matches: AI matches are simulated and every player is posed tick by tick, then measured.
//   npm run motion:check                              all tables, about 40 seconds
//   npm run motion:check -- matches=1 ticks=2000      shorter
//   npm run motion:check -- action=slide,fall         only these actions (falls, transitions, contacts, turf)
//   npm run motion:check -- only=slide,pops,turf,ball,cost      only some tables
//   npm run motion:check -- seed=5 skip=3000 figure=built rows=40 clips=0
// To run it next to others: npx esbuild tools/motion-check.ts --bundle --platform=node --format=esm --outfile=tmp/motion-<you>.mjs && node tmp/motion-<you>.mjs
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { MATCH_TICK } from '../src/app/core/football/match-types';
import { isLocomotionAction } from '../src/app/core/football/action-timing';
import { ArcadeMatch } from '../src/app/core/services/arcade-match';
import { createNewGame } from '../src/app/data/generators';
import { installClipSet, setClipsEnabled } from '../src/app/features/match/animation/clip-store';
import { createModelledFootballer } from '../src/app/features/match/footballer/modelled-footballer';
import { FigureAssets, parseFigureAssets } from '../src/app/features/match/footballer/figure-assets';
import { createPlayerFootballer, Joint, poseFootballer, ProceduralFootballer } from '../src/app/features/match/three-player.factory';
import { EMPTY_MATCH_COMMAND, PlayerRuntimeSnapshot } from '../src/app/models/match.model';
import { KitDesign } from '../src/app/models/visual.model';

const given = Object.fromEntries(process.argv.slice(2).map((text) => text.split('=') as [string, string]));
const KNOWN = ['matches', 'ticks', 'skip', 'seed', 'action', 'only', 'figure', 'rows', 'clips'];
for (const key of Object.keys(given)) if (!KNOWN.includes(key)) throw new Error(`Unknown option ${key}; there are ${KNOWN.join(' ')}`);
const matches = Number(given['matches'] ?? 2), ticks = Number(given['ticks'] ?? 6000), skip = Number(given['skip'] ?? 200), seed = Number(given['seed'] ?? 7000), rows = Number(given['rows'] ?? 18);
const actions = given['action'] ? new Set(given['action'].split(',')) : null, only = given['only'] ? new Set(given['only'].split(',')) : null;
const wants = (table: string) => !only || only.has(table);

const buffer = (path: string): ArrayBuffer => { const file = readFileSync(path); return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer; };
installClipSet(JSON.parse(readFileSync('public/assets/anim/clips.json', 'utf8')), buffer('public/assets/anim/clips.bin'));
setClipsEnabled(given['clips'] !== '0');
const files = (level: string) => ({ body: buffer(`public/assets/figures/footballer-${level}.glb`), heads: buffer(`public/assets/figures/heads-${level}.glb`), gear: buffer(`public/assets/figures/gear-${level}.glb`) });
let assets: FigureAssets | null = null;
if (given['figure'] !== 'built') {
  // The far model is enough: only its bones are measured.
  (globalThis as { self?: unknown }).self ??= globalThis;
  const far = files('far'); assets = await parseFigureAssets({ near: far, medium: far, far });
}
const kit: KitDesign = { shirt: '#19b8a6', shorts: '#0d4f4a', socks: '#19b8a6', trim: '#f4f7f5', secondary: '#0d4f4a', number: '#ffffff', pattern: 'solid', collar: 'crew', sleeve: 'cuff' } as KitDesign;

const NAMES = ['hips', 'spine', 'chest', 'head', 'leftThigh', 'leftShin', 'leftFoot', 'rightThigh', 'rightShin', 'rightFoot', 'leftArm', 'leftForearm', 'leftHand', 'rightArm', 'rightForearm', 'rightHand'] as const satisfies readonly Joint[];
/** How much body there is around a joint, in metres; a little less than the skin, so that grass on the elbow does not count. */
const BODY: [Joint, number][] = [['hips', .10], ['chest', .10], ['head', .06], ['leftShin', .05], ['rightShin', .05], ['leftForearm', .035], ['rightForearm', .035], ['leftHand', .02], ['rightHand', .02]];
const SOLE = [new THREE.Vector3(.04, -.11, .16), new THREE.Vector3(-.04, -.11, .16), new THREE.Vector3(.03, -.11, -.06), new THREE.Vector3(-.03, -.11, -.06)];
const FEET = ['leftFoot', 'rightFoot'] as const;

const groups = <T>() => new Map<string, T[]>();
const push = <T>(map: Map<string, T[]>, key: string, value: T) => { const list = map.get(key); if (list) list.push(value); else map.set(key, [value]); };
const quantile = (values: number[], share: number) => { const sorted = [...values].sort((a, b) => a - b); return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0; };

interface Foot { planted: number; slide: number; sole: THREE.Vector3[]; low: number }
interface Trail {
  model: ProceduralFootballer; quaternions: THREE.Quaternion[]; hips: THREE.Vector3; feet: [Foot, Foot]; tick: number; action: string; changed: number; from: string;
  worst: { angle: number; joint: string; hips: number }; x: number; y: number; speed: number; facing: number; kind: string; contact: number;
}
const slides = groups<number>(), pops = groups<{ angle: number; joint: string; hips: number }>(), turf = groups<{ depth: number; part: string }>(), poses = new Map<string, number>(), gaps = groups<{ gap: number; away: number }>();
let spikes = 0, posed = 0;
const recorded: { model: ProceduralFootballer; state: PlayerRuntimeSnapshot; tick: number; x: number; y: number; z: number }[] = [];

function kindOf(state: PlayerRuntimeSnapshot, trail: Trail): string {
  const speed = Math.hypot(state.vx, state.vy), facing = Math.atan2(state.facingX, state.facingY);
  const yaw = Math.abs(Math.atan2(Math.sin(facing - trail.facing), Math.cos(facing - trail.facing))) * 60, push = (speed - trail.speed) * 60;
  trail.speed = speed; trail.facing = facing;
  if (speed < .5) return yaw > .8 ? 'turning on the spot' : 'standing';
  const ahead = (state.vx * state.facingX + state.vy * state.facingY) / speed;
  if (ahead < -.7) return 'backwards';
  if (ahead < .7) return 'sideways';
  if (yaw > 1.5) return 'turning';
  return push > 3 ? 'accelerating' : push < -3 ? 'braking' : 'straight';
}

const point = new THREE.Vector3(), local = new THREE.Vector3();
/** Free space between the ball and the part of the body that touches it, in metres (0 when they meet or overlap). */
function gapToBall(model: ProceduralFootballer, contact: NonNullable<PlayerRuntimeSnapshot['contact']>): number {
  const ball = point.set(contact.x, contact.z, contact.y), j = model.joints;
  const box = (joint: Joint, lx: number, hx: number, ly: number, hy: number, lz: number, hz: number) => {
    j[joint].worldToLocal(local.copy(ball));
    return Math.hypot(local.x - THREE.MathUtils.clamp(local.x, lx, hx), local.y - THREE.MathUtils.clamp(local.y, ly, hy), local.z - THREE.MathUtils.clamp(local.z, lz, hz));
  };
  let distance: number;
  if (contact.kind === 'foot') distance = box(`${contact.foot}Foot`, -.045, .045, -.11, .02, -.07, .19);
  else if (contact.kind === 'head') distance = box('head', -.07, .07, 0, .2, -.07, .1);
  else if (contact.kind === 'chest') distance = box('chest', -.16, .16, -.15, .08, -.1, .11);
  else if (contact.kind === 'thigh') distance = box(`${contact.foot}Thigh`, -.07, .07, -model.thighLength, 0, -.07, .07);
  else distance = Math.min(box('leftHand', -.05, .05, -.16, 0, -.05, .05), box('rightHand', -.05, .05, -.16, 0, -.05, .05));
  return Math.max(0, distance - .11);
}

function measure(trail: Trail, state: PlayerRuntimeSnapshot, tick: number): void {
  const { model } = trail, j = model.joints, counted = !actions || actions.has(state.action);
  model.mesh.updateMatrixWorld(true);
  posed++;
  const fresh = trail.tick !== tick - 1 || Math.hypot(state.x - trail.x, state.y - trail.y) > 1;
  const kind = kindOf(state, trail);
  if (counted) poses.set(state.action, (poses.get(state.action) ?? 0) + 1);

  // Feet: how far the lowest point of a sole that stays on the turf travels over it, added up over one step.
  let deepest = 0, part = '';
  FEET.forEach((name, i) => {
    const foot = trail.feet[i];
    let low = Infinity, lowest = 0;
    SOLE.forEach((corner, k) => {
      point.copy(corner).applyMatrix4(j[name].matrixWorld);
      if (point.y < low - 1e-6) { low = point.y; lowest = k; }
    });
    if (-low > deepest) { deepest = -low; part = name; }
    const down = low < .015, before = foot.low < .015;
    if (!fresh && down && before && isLocomotionAction(state.action)) {
      point.copy(SOLE[lowest]).applyMatrix4(j[name].matrixWorld);
      foot.slide += Math.hypot(point.x - foot.sole[lowest].x, point.z - foot.sole[lowest].z); foot.planted++;
      if (foot.planted === 1) trail.kind = model.goalkeeper ? 'goalkeeper' : kind;
    } else if (foot.planted) {
      if (foot.planted >= 3 && !actions) push(slides, trail.kind, foot.slide * 100);
      foot.planted = 0; foot.slide = 0;
    }
    SOLE.forEach((corner, k) => foot.sole[k].copy(corner).applyMatrix4(j[name].matrixWorld));
    foot.low = low;
  });
  for (const [name, thickness] of BODY) { const depth = thickness - point.setFromMatrixPosition(j[name].matrixWorld).y; if (depth > deepest) { deepest = depth; part = name === 'leftShin' || name === 'rightShin' ? 'knee' : name.endsWith('Forearm') ? 'elbow' : name; } }
  if (counted && deepest > .02) push(turf, state.action, { depth: deepest * 100, part });

  // Joints: the largest turn within one tick, for the first ticks after a change of action and for the rest of it.
  const flush = () => { if (trail.worst.joint && (!actions || actions.has(trail.action) || actions.has(trail.from))) push(pops, trail.changed ? `${trail.from} > ${trail.action}` : `(during ${trail.action})`, trail.worst); trail.worst = { angle: 0, joint: '', hips: 0 }; };
  if (fresh) { trail.worst = { angle: 0, joint: '', hips: 0 }; trail.changed = 0; trail.from = state.action; }
  else if (state.action !== trail.action) { flush(); trail.from = trail.action; trail.changed = tick; }
  else if (trail.changed && tick - trail.changed > 8) { flush(); trail.changed = 0; }
  trail.action = state.action;
  NAMES.forEach((name, i) => {
    const angle = fresh ? 0 : THREE.MathUtils.radToDeg(trail.quaternions[i].angleTo(j[name].quaternion));
    if (angle > trail.worst.angle) { trail.worst.angle = angle; trail.worst.joint = name; }
    if (angle > 25 && counted) spikes++;
    trail.quaternions[i].copy(j[name].quaternion);
  });
  if (!fresh) trail.worst.hips = Math.max(trail.worst.hips, trail.hips.distanceTo(j.hips.position) * 100);
  trail.hips.copy(j.hips.position);

  const contact = state.contact;
  if (contact && contact.tick === tick && trail.contact !== tick && counted) {
    trail.contact = tick;
    // A dribbled ball is taken by whichever boot swings through; the match only names one of them.
    const gap = contact.dribble && contact.kind === 'foot' ? Math.min(gapToBall(model, { ...contact, foot: 'left' }), gapToBall(model, { ...contact, foot: 'right' })) : gapToBall(model, contact);
    push(gaps, `${state.action}, ${contact.kind}${contact.dribble && isLocomotionAction(state.action) ? ' (dribbling)' : ''}`, { gap: gap * 100, away: Math.hypot(contact.x - state.x, contact.y - state.y) * 100 });
  }
  trail.tick = tick; trail.x = state.x; trail.y = state.y;
}

const teams = createNewGame({ managerName: 'Motion', clubName: 'Motion FC', seed: 20_260_809 }).teams;
const started = performance.now();
for (let index = 0; index < matches; index++) {
  const match = new ArcadeMatch(teams[index % 4], teams[4 + index % 4], {
    mode: 'instant', controllerMode: 'auto', seed: seed + index, fixtureId: `motion-${index}`, controlledTeamId: teams[index % 4].id, halfMinutes: 3,
    difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai',
    camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: false },
  });
  const trails = new Map<string, Trail>();
  for (let tick = 0; !match.finished && tick < skip + ticks; tick++) {
    if (match.phase === 'halftime') match.resumeSecondHalf();
    if (match.phase === 'goalReplay') match.endReplay();
    match.step(MATCH_TICK, EMPTY_MATCH_COMMAND);
    if (tick < skip) continue;
    const snapshot = match.snapshot(), look = { x: snapshot.ball.x, y: snapshot.ball.y, z: snapshot.ball.z };
    for (const state of snapshot.players) {
      if (!state.active) continue;
      let trail = trails.get(state.id);
      if (!trail) {
        const player = match.actors.find((actor) => actor.player.id === state.id)!.player;
        const model = assets ? createModelledFootballer(assets, { identity: player.visuals, kit, goalkeeper: player.positionGroup === 'GK', leftFooted: player.foot === 'Left', look: player.appearanceOverride, detail: 'far' })
          : createPlayerFootballer({ ...player, lastName: '', firstName: '' }, kit, false, false, 'far');
        const foot = (): Foot => ({ planted: 0, slide: 0, sole: SOLE.map(() => new THREE.Vector3()), low: 1 });
        trails.set(state.id, trail = { model, quaternions: NAMES.map(() => new THREE.Quaternion()), hips: new THREE.Vector3(), feet: [foot(), foot()], tick: -9, action: '', changed: 0, from: '', worst: { angle: 0, joint: '', hips: 0 }, x: 0, y: 0, speed: 0, facing: 0, kind: '', contact: -1 });
      }
      const { model } = trail;
      model.mesh.position.set(state.x, 0, state.y); model.mesh.rotation.y = Math.atan2(state.facingX, state.facingY);
      poseFootballer(model, state, snapshot.tick, snapshot.tick * MATCH_TICK, false, 0, look, match.isInjured(state.id) ? 1 : 0);
      measure(trail, state, snapshot.tick);
      if (index === 0 && tick < skip + 400) recorded.push({ model, state, tick: snapshot.tick, ...look });
    }
  }
}

const line = (cells: (string | number)[], widths: number[]) => cells.map((cell, i) => i ? String(cell).padStart(widths[i]) : String(cell).padEnd(widths[0])).join('  ');
const table = (title: string, head: string[], widths: number[], body: (string | number)[][]) => { console.log(`\n${title}\n${line(head, widths)}`); for (const row of body) console.log(line(row, widths)); };
console.log(`${matches} matches from seed ${seed}, ${ticks} ticks each, ${posed} poses, ${assets ? 'modelled' : 'built-in'} figures, ${((performance.now() - started) / 1000).toFixed(0)} s`);
if (wants('slide') && !actions) table('FOOT SLIDE: way of a planted boot over the turf, cm per step', ['movement', 'steps', 'median', 'p95'], [22, 7, 7, 7],
  ['straight', 'accelerating', 'braking', 'turning', 'sideways', 'backwards', 'standing', 'turning on the spot', 'goalkeeper'].map((kind) => { const list = slides.get(kind) ?? []; return [kind, list.length, quantile(list, .5).toFixed(1), quantile(list, .95).toFixed(1)]; }));
if (wants('pops')) {
  const list = [...pops].map(([key, all]) => { const worst = all.reduce((a, b) => b.angle > a.angle ? b : a); return { key, n: all.length, median: quantile(all.map((one) => one.angle), .5), p95: quantile(all.map((one) => one.angle), .95), worst, hips: Math.max(...all.map((one) => one.hips)) }; });
  table(`POPS: largest turn of a joint within one tick, degrees (${spikes} joint turns over 25 degrees, ${(spikes / posed * 1000).toFixed(1)} per 1000 poses)`, ['action (first 8 ticks after a change)', 'n', 'median', 'p95', 'max', 'joint', 'hips cm'], [38, 5, 7, 6, 6, 12, 7],
    list.sort((a, b) => b.p95 - a.p95).slice(0, rows).map(({ key, n, median, p95, worst, hips }) => [key, n, median.toFixed(0), p95.toFixed(0), worst.angle.toFixed(0), worst.joint, hips.toFixed(0)]));
}
if (wants('turf')) table('BELOW THE TURF by more than 2 cm', ['action', 'poses', 'share', 'median cm', 'max cm', 'deepest'], [22, 7, 6, 9, 7, 10],
  [...turf].map(([action, list]) => { const worst = list.reduce((a, b) => b.depth > a.depth ? b : a); return { all: poses.get(action)!, list, worst, action }; }).sort((a, b) => b.worst.depth - a.worst.depth).slice(0, rows)
    .map(({ action, all, list, worst }) => [action, all, `${(list.length / all * 100).toFixed(0)}%`, quantile(list.map((one) => one.depth), .5).toFixed(1), worst.depth.toFixed(1), worst.part]));
if (wants('ball')) table('BALL: gap between it and the part that touches it on the contact tick, cm (away: from the middle of the player)', ['action, part', 'n', 'median', 'p95', 'away'], [34, 6, 7, 7, 6],
  [...gaps].sort((a, b) => b[1].length - a[1].length).slice(0, rows + 10).map(([key, list]) => [key, list.length, quantile(list.map((one) => one.gap), .5).toFixed(1), quantile(list.map((one) => one.gap), .95).toFixed(1), quantile(list.map((one) => one.away), .5).toFixed(0)]));
if (wants('cost') && recorded.length) {
  const costs: number[] = [], look = { x: 0, y: 0, z: 0 };
  for (let round = 0; round < 7; round++) {
    const begin = performance.now();
    for (const { model, state, tick, x, y, z } of recorded) { look.x = x; look.y = y; look.z = z; poseFootballer(model, state, tick, (tick + round * 1000) * MATCH_TICK, false, 0, look); }
    costs.push((performance.now() - begin) * 1000 / recorded.length);
  }
  console.log(`\nCOST: ${quantile(costs, .5).toFixed(1)} microseconds per figure (best round ${Math.min(...costs).toFixed(1)}), ${(quantile(costs, .5) * 22 / 1000).toFixed(2)} ms for 22`);
}
