import { PLACE_WORDS } from '../../../data/story-mode/atlas-words';
import { Lay, Pair, SCHOOL_TYPES } from '../../../data/story-mode/school-words';
import { HOME_SCHOOL } from '../../../data/story-mode/written-schools';
import { Rng } from '../../util';
import { hash32 } from '../../visual-identity';
import * as exact from '../exact';
import type { School, SchoolWorld } from '../world';
import { Grid, rough } from './field';
import { Land, makeLand } from './lands';
import { Street, Streets, layStreets } from './net';
import { HOUSE, NAME, PENNANT, PLACE, RAIL, ROAD, Room, SHADE, STEEP, TITLE, WATER } from './room';
import { Box, Pt, along, area, boxOf, boxesMeet, dist, distToLine, distToSegment, gapOf, inside, lengthOf, mix } from './shapes';
import type { BothWords, PlaceKind } from './sheet';
import { Site, TINTS, fill, r1, round, scatter } from './town';
import { cableCar, ferries, frontier, guard, infill, leftovers, rampart, solitaires, traffic } from './wall-life';
import { Lettering, ROSE, TAKEN, best, marginBox, roseSpot, sorted, titleSpot } from './wall-names';
import { LandKind, RemarkTag, ShoreLook, WALL_H, WALL_W, WallBridge, WallMap, WallName, WallNet, WallPlace, WallRoad, WallShore, nameBoxes } from './wall';
import { phoneView } from './wall-phone';
import { districtLine, worldNames } from './wall-titles';
import { BASIN_STOCK, DRY_LINES, Grain, HOME_REASON, LANDMARKS, QUARTER_STOCK, REASONS } from './wall-words';
import { cutLine, leaves, reachOf, shortest, touches } from './ways';

const both = ([de, en]: Pair): BothWords => ({ de, en });
/** Sheet units for a kilometre. */
const KM = 700;
/** Where nothing hides the sheet: the rail with the scale plates hangs over the upper edge, the desk over the lower one. */
const SAFE: Box = [110, 190, 2890, 1790];
const FIRS: Record<LandKind, number> = { harbour: 0.12, river: 0.15, mountain: 0.85, mine: 0.2, lakes: 0.55, islands: 0.25, mills: 0.05, hilltown: 0.3, border: 0.8 };
export const PENNANT_SIZE: readonly [number, number] = [128, 186];

/** Everything a story can send somebody to, with the ground it needs. */
const PLAN: readonly { kind: PlaceKind; wide: number; high: number; foot: number }[] = [
  { kind: 'stadium', wide: 282, high: 222, foot: 128 }, { kind: 'station', wide: 196, high: 92, foot: 80 }, { kind: 'harbour', wide: 120, high: 92, foot: 84 }, { kind: 'works', wide: 190, high: 138, foot: 128 }, { kind: 'park', wide: 250, high: 180, foot: 170 }, { kind: 'towers', wide: 170, high: 142, foot: 134 },
  { kind: 'church', wide: 132, high: 138, foot: 128 }, { kind: 'market', wide: 184, high: 104, foot: 94 }, { kind: 'depot', wide: 178, high: 88, foot: 78 }, { kind: 'library', wide: 148, high: 104, foot: 94 }, { kind: 'office', wide: 146, high: 124, foot: 114 }, { kind: 'cage', wide: 152, high: 104, foot: 70 }, { kind: 'gardens', wide: 150, high: 96, foot: 88 },
  { kind: 'workshop', wide: 148, high: 88, foot: 78 }, { kind: 'hall', wide: 132, high: 88, foot: 78 }, { kind: 'bakery', wide: 72, high: 72, foot: 64 }, { kind: 'kiosk', wide: 62, high: 60, foot: 52 },
];

/** The trade a school teaches decides what its building looks like. */
export function schoolHouse(school: School): string {
  const written: Record<string, string> = { mole: 'pier', werft: 'craft', fisch: 'trade', ober: 'boarding' };
  return written[school.id] ?? SCHOOL_TYPES.find((type) => { const [front, back] = type.name[0].split('{P}'); return school.name.de.startsWith(front) && school.name.de.endsWith(back); })?.id ?? 'evening';
}

/** The district of a world. Always the same one for the same word, in every browser. */
export const wallDistrict = (world: SchoolWorld): WallMap => heartOf(world).map;
/** The district with the land under it. The three larger sheets are drawn around it, so the last ones are kept. */
const known = new Map<string, { map: WallMap; land: Land }>();
export function heartOf(world: SchoolWorld): { map: WallMap; land: Land } {
  const old = known.get(world.word); if (old) return old;
  const made = make(world); known.set(world.word, made); if (known.size > 2) known.delete(known.keys().next().value!);
  return made;
}
function make(world: SchoolWorld): { map: WallMap; land: Land } {
  // Rivers and coast are the dear part: a few street plans are tried on the same ground before it is given up.
  for (let ground = 0; ground < 80; ground++) { const land = makeLand(world.seed, ground); for (let plan = 0; plan < 3; plan++) { const map = draw(world, { ...land }, ground * 3 + plan); if (map) return { map, land }; } }
  throw new Error(`no district map for ${world.word}`);
}

function draw(world: SchoolWorld, land: Land, attempt: number): WallMap | null {
  const rng = new Rng(hash32(`${world.seed}|wall-district-v1|${attempt}`)), { ground } = land, kind = land.kind;

  const title = titleSpot(ground, land.hub, world.seed, land.mole), roseBox = roseSpot(ground, land.hub, title, world.seed, land.mole);
  const held: Box[] = [title, roseBox], steepOf = land.steep;
  land.steep = (x, y) => (held.some((b) => x > b[0] - 26 && x < b[2] + 26 && y > b[1] - 26 && y < b[3] + 26) ? 1 : steepOf(x, y));

  const net = layStreets(land, rng, attempt);
  if (!net || net.streets.length < 26) return null;
  const room = new Room();
  room.fill(WATER, (x, y) => ground.at(x, y) < 14);
  room.fill(STEEP, (x, y) => steepOf(x, y) > 0.5);
  for (const box of held) room.box(TITLE, box);
  // The pier waits for its school.
  if (land.mole) { const [a, b, c, d] = land.mole, x = (a + c) / 2, y = (b + d) / 2; room.box(PLACE, [x - 135, y - 146, x + 135, y + 146]); }
  const wide = (s: Street): number => (s.main ? 26 : 19);
  for (const s of net.streets) room.line(ROAD, s.line, wide(s) + 8);
  const rail = layRail(land, room, rng);
  if (rail) room.line(RAIL, rail, 26);

  const streets = net.streets, nearStreet = room.gap(ROAD), nearRail = rail ? room.gap(RAIL) : null;
  // Wall and frontier are older than every school, so they get their ground first.
  const wall = kind === 'hilltown' ? rampart(land, room) : [], border = kind === 'border' ? frontier(land, room, rng) : null;
  const wood = rough(hash32(`${world.seed}|woods|${attempt}`), 3), high = (x: number, y: number): number => Math.max(steepOf(x, y), kind === 'hilltown' ? 1 - dist({ x, y }, land.hub) / 700 : 0);
  const places: WallPlace[] = [], letters = new Lettering(room, ground), site = new Site(rng, ground, hash32(`${world.seed}|site|${attempt}`)), lanes: Pt[][] = [];

  /** Everything that lies between a door and the street in the way. */
  type Gates = WallPlace['gates'];
  const graph: WallNet = { nodes: net.nodes, edges: streets }, middles = streets.map((s) => s.line[s.line.length >> 1]);
  const joins = (s: Street, at: number): boolean => (net.inner.has(s.a) && !leaves(cutLine(s.line, at, 0))) || (net.inner.has(s.b) && !leaves(cutLine(s.line, at, lengthOf(s.line))));
  /** The nearest street for every door, the shortest lanes first. A lane crosses nothing, not even the house it belongs to. */
  const gatesFor = (doors: readonly Pt[], solid: readonly Box[], most: number): Gates => {
    const found: (Gates[number] & { long: number })[] = [];
    for (const p of doors) {
      let least = 330, one: (typeof found)[number] | null = null;
      for (let e = 0; e < streets.length; e++) {
        const s = streets[e]; if (s.over || Math.abs(middles[e].x - p.x) > 700 || Math.abs(middles[e].y - p.y) > 700) continue;
        let at = 0;
        for (let i = 1; i < s.line.length; i++) {
          const a = s.line[i - 1], b = s.line[i], l = dist(a, b), t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (l * l || 1))), q = mix(a, b, t), d = dist(p, q);
          if (d < least - 1 && q.x > 70 && q.x < WALL_W - 70 && q.y > 70 && q.y < WALL_H - 70 && !solid.some((o) => touches([p, q], o)) && room.lineFree(p, q, WATER | PLACE | TITLE | STEEP | NAME | PENNANT) && joins(s, at + l * t)) { least = d; one = { edge: e, at: r1(at + l * t), lane: [p, q].map(round), long: d }; }
          at += l;
        }
      }
      if (one) found.push(one);
    }
    const out: Gates = [];
    for (const { long, ...g } of found.sort((a, b) => a.long - b.long)) if (out.length < most && long > 0 && !out.some((o) => dist(o.lane[1], g.lane[1]) < 90)) out.push(g);
    return out;
  };
  /** Doors of a box without a yard: the middle of every side and its thirds. */
  const around = (box: Box): Pt[] => [0.5, 0.25, 0.75].flatMap((t) => [{ x: box[0] + (box[2] - box[0]) * t, y: box[3] + 8 }, { x: box[0] - 8, y: box[1] + (box[3] - box[1]) * t }, { x: box[2] + 8, y: box[1] + (box[3] - box[1]) * t }, { x: box[0] + (box[2] - box[0]) * t, y: box[1] - 8 }]);
  const settle = (place: Omit<WallPlace, 'x' | 'y'>): WallPlace => {
    const [door] = place.gates, done: WallPlace = { ...place, x: door.lane[0].x, y: door.lane[0].y }, yard = place.pitch ? 12 : 0;
    // Tracing paper is a little larger than the school under it: no name may lie below its edge.
    room.box(PLACE, [place.box[0] - yard, place.box[1] - yard, place.box[2] + yard, place.box[3] + yard]);
    for (const g of place.gates) { room.line(ROAD, g.lane, 12); lanes.push(g.lane); }
    places.push(done);
    return done;
  };
  /** Best boxes first, until one of them passes. */
  const seat = <T>(w: number, h: number, step: number, value: (x: number, y: number, box: Box) => number | null, tries: number, accept: (box: Box) => T | null, yard = 0): T | null => {
    const list: { v: number; box: Box }[] = [];
    for (let y = SAFE[1]; y + h <= SAFE[3]; y += step) for (let x = SAFE[0]; x + w <= SAFE[2]; x += step) {
      const box: Box = [x, y, x + w, y + h];
      if (!room.free([x - yard, y - yard, x + w + yard, y + h + yard], TAKEN & ~WATER) || !room.free(box, WATER)) continue;
      const v = value(x + w / 2, y + h / 2, box);
      if (v !== null) list.push({ v: v - Math.max(0, nearStreet.at(x + w / 2, y + h / 2) - Math.min(w, h) / 2) / 160, box });
    }
    list.sort((a, b) => b.v - a.v || a.box[1] - b.box[1] || a.box[0] - b.box[0]);
    // Where it did not work it will not work a step further on either: the next try goes somewhere else.
    const failed: Box[] = [];
    for (const { box } of list) { if (failed.length >= tries) break; if (failed.some((f, i) => Math.abs(f[0] - box[0]) + Math.abs(f[1] - box[1]) < (i < 8 ? 40 : 75))) continue; const done = accept(box); if (done) return done; failed.push(box); }
    return null;
  };
  /** A pennant hangs at its own school: at most half its width away, and nearer to it than to any other. */
  const hangsBy = (flag: Box, box: Box): boolean => { const own = gapOf(flag, box); return own <= PENNANT_SIZE[0] * (attempt < 15 ? 0.5 : attempt < 33 ? 0.8 : 2) && (attempt > 47 || places.every((p) => !p.pennant || gapOf(flag, p.box) > own + 20)); };
  const pennantFor = (box: Box, gates: Gates): Box | null => {
    const [pw, ph] = PENNANT_SIZE, more = Math.min(6, attempt) * 20, mid = { x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2 }, list: Box[] = [];
    for (let y = box[1] - ph - 40 - more; y <= box[3] + 40 + more; y += 20) for (let x = box[0] - pw - 60 - more; x <= box[2] + 60 + more; x += 20) if (x > 80 && y > 170 && x + pw < WALL_W - 80 && y + ph < WALL_H - 90) list.push([x, y, x + pw, y + ph]);
    return best(list, (b) => (room.free(b, PLACE | NAME | ROAD | RAIL | PENNANT | TITLE) && !boxesMeet(b, [box[0] - 12, box[1] - 12, box[2] + 12, box[3] + 12]) && !gates.some((g) => touches(g.lane, [b[0] - 8, b[1] - 8, b[2] + 8, b[3] + 8])) && hangsBy(b, box) ? -dist({ x: b[0] + pw / 2, y: b[1] + ph / 2 }, mid) - gapOf(b, box) * 2 : null));
  };
  const { names } = letters, label = letters.label.bind(letters);

  // The own school stands where the tram turns round, out of the way of everybody.
  const home = seat(440, 306, 20, (x, y) => { const d = dist({ x, y }, land.hub); return -Math.abs(d - 700) / 260 + Math.min(1, ground.at(x, y) / 260) * 0.4 + (x > 480 && x < 2520 ? 0.6 : 0) + wood(x / 300, y / 300) * 0.5; }, 60, (box) => {
    const [x, y] = box, pitch: Box = [x + 128, y + 188, x + 312, y + 282], house: Box = [x + 84, y + 4, x + 344, y + 170], solid = [house, less(pitch, 2)], mx = (pitch[0] + pitch[2]) / 2, my = (pitch[1] + pitch[3]) / 2;
    const gates = gatesFor([{ x: mx, y: pitch[3] + 3 }, { x: pitch[0] - 3, y: my }, { x: pitch[2] + 3, y: my }, { x: pitch[0] - 3, y: pitch[1] + 12 }, { x: pitch[2] + 3, y: pitch[1] + 12 }], solid, 4), pennant = gates.length > (attempt < 9 ? 1 : 0) ? pennantFor(box, gates) : null;
    return pennant ? { box, gates, pennant, pitch } : null;
  }, 12);
  if (!home) return null;
  room.box(PENNANT, home.pennant);
  settle({ id: 'home', kind: 'home', sign: 'school-home', color: HOME_SCHOOL.primary, name: both(HOME_NAME), box: home.box, foot: { x: home.box[0] + 214, y: home.box[1] + 172 }, pitch: home.pitch, ground: 'cinder', pennant: home.pennant, reason: both(HOME_REASON), gates: home.gates });
  const homeAt = { x: (home.box[0] + home.box[2]) / 2, y: (home.box[1] + home.box[3]) / 2 }, reach = reachOf(graph, home.gates);
  /** About how long the way from the own school is, over the nearest crossings. */
  const walk = (x: number, y: number): number => { let least = Infinity; for (let i = 0; i < net.nodes.length; i++) { const d = reach.best[i] + dist(net.nodes[i], { x, y }); if (d < least) least = d; } return least; };

  // The others stand where their trade wants them, about as far away as the tram ride says.
  const schools = world.schools.filter((s) => s.tier === 1).sort((a, b) => a.km - b.km || (a.id < b.id ? -1 : 1)), stands: { school: School; c: Pt; box: Box; name: WallName }[] = [];
  const suits = (lay: Lay, x: number, y: number): number => {
    const g = ground.at(x, y), d = dist({ x, y }, land.hub);
    switch (lay) {
      case 'coast': case 'river': return -Math.max(0, g - 190) / 100;
      case 'hill': return high(x, y) * 2 + Math.min(1, Math.max(0, 1 - (y - 190) / 700)) * (kind === 'mountain' ? 1.6 : 0.4);
      case 'wood': return Math.min(1, d / 1100) + wood(x / 420 + 7, y / 420) * 1.4;
      case 'plain': return Math.min(1, d / 1000) - wood(x / 420 + 7, y / 420) * 1.2;
      case 'town': return -d / 420;
      case 'works': return nearRail ? -Math.max(0, nearRail.at(x, y) - 190) / 170 : -Math.max(0, g - 260) / 200;
      case 'rich': return -Math.max(0, g - 220) / 180 + Math.min(1, d / 900);
    }
  };
  const groupAt = (x: number, y: number): number => { const i = net.quarters.findIndex((q) => inside(q.ring, x, y)); return i < 0 ? -1 - Math.floor(x) : net.quarters[i].group; }, off = (p: Pt, b: Box): number => dist(p, nearestOf(p, b));
  // The shipyard and the school on the pier cannot do without the water.
  const wharf = (school: School, x: number, y: number): number => (school.id === 'mole' || school.id === 'werft' ? -Math.max(0, ground.at(x, y) - 175) / 40 : 0);
  const placeSchool = (school: School, nth: number, loose: boolean): boolean => {
    const ring = [...stands.map((s) => s.c), homeAt], want = Math.max(470, Math.min(1900, school.km * KM)), limit = nth === 0 ? 1.74 : nth < 3 ? (loose ? 2.25 : 1.95) : loose ? 2.9 : 2.3;
    const value = (x: number, y: number): number => { const far = dist({ x, y }, homeAt); return suits(school.lay, x, y) * 1.5 + wharf(school, x, y) - Math.abs(far - want) / (nth ? 420 : 260) - Math.max(0, walk(x, y) / Math.max(200, far - 130) - 1.35) * 2.2 - ring.reduce((sum, p) => sum + Math.max(0, 1 - dist({ x, y }, p) / 560) * 3, 0); };
    const onPier = school.id === 'mole' && land.mole !== null, build = (box: Box): { box: Box; gates: Gates; pennant: Box; pitch: Box; foot: Pt } | null => {
      const [x, y] = box, w = box[2] - x, side = w > 300, left = (hash32(`${world.seed}|${school.id}|hand`) & 1) === 0, foot = side ? { x: x + (left ? 122 : w - 122), y: y + 150 } : { x: x + w / 2, y: y + 150 }, px = side ? (left ? x + 246 : x + 10) : x + 31, py = side ? y + 58 : y + 166, pitch: Box = [px, py, px + 182, py + 92], mx = px + 91, my = py + 46;
      const house: Box = [foot.x - 110, y + 4, foot.x + 110, foot.y - 2], doors = [{ x: mx, y: pitch[3] + 3 }, { x: px - 3, y: my }, { x: pitch[2] + 3, y: my }, ...(side ? [{ x: foot.x, y: foot.y + 3 }, { x: mx, y: py - 3 }] : [{ x: px - 3, y: py + 12 }, { x: pitch[2] + 3, y: py + 12 }])];
      const gates = gatesFor(doors, [house, less(pitch, 2)], 4); if (!gates.length) return null;
      if (shortest(graph, reach, home.gates, gates) > limit * Math.max(1, off(homeAt, box))) return null;
      // A phone shows half the sheet: the first game lies in it together with the own school.
      if (!nth && Math.max(home.box[2], box[2]) - Math.min(home.box[0], box[0]) > 1340) return null;
      // Nobody moves in under the name of somebody else.
      if (stands.some((s) => s.name && off({ x: (s.name.box[0] + s.name.box[2]) / 2, y: (s.name.box[1] + s.name.box[3]) / 2 }, box) < off({ x: (s.name.box[0] + s.name.box[2]) / 2, y: (s.name.box[1] + s.name.box[3]) / 2 }, s.box) + 30)) return null;
      if (attempt < 48 && places.some((p) => p.pennant && gapOf(p.pennant, box) <= gapOf(p.pennant, p.box) + 20)) return null;
      const pennant = pennantFor(box, gates); if (!pennant) return null;
      // Its quarter is written in its own block and nearer to it than to any other school.
      const paper: Box = [x - 13, y - 13, box[2] + 13, box[3] + 13], mid = { x: x + w / 2, y: (y + box[3]) / 2 }, beside = (q: Pt, swim: number): boolean => room.lineFree(q, nearestOf(q, paper), ROAD | RAIL | swim);
      const fits = (swim: number) => (u: number, v: number, b: Box): number | null => { const q = { x: u, y: v }, d = off(q, box); return boxesMeet(b, paper) || boxesMeet(b, [pennant[0] - 6, pennant[1] - 6, pennant[2] + 6, pennant[3] + 6]) || gates.some((g) => touches(g.lane, [b[0] - 9, b[1] - 9, b[2] + 9, b[3] + 9])) || d > 190 || !beside(q, swim) || stands.some((s) => off(q, s.box) < d + 30) || off(q, home.box) < d + 30 ? null : -d * 1.5; };
      const name = label(school.call, 'quarter', [37, 34], { x: mid.x, y: box[3] + 36 }, 420, 'land', { value: fits(WATER) }) ?? (onPier ? label(school.call, 'quarter', [37, 34], { x: mid.x, y: box[3] + 36 }, 420, 'water', { value: fits(0), step: 10 }) : null);
      if (!name) return null;
      stands.push({ school, c: mid, box, name });
      return { box, gates, pennant, pitch, foot };
    };
    const shapes = rng.bool(0.6) ? ([[244, 266], [438, 166]] as const) : ([[438, 166], [244, 266]] as const);
    let found: ReturnType<typeof build> = null;
    if (onPier && land.mole) { const [a, b, c, d] = land.mole; found = build([(a + c) / 2 - 122, (b + d) / 2 - 133, (a + c) / 2 + 122, (b + d) / 2 + 133]); }
    for (const [w, h] of shapes) found ??= seat(w, h, 20, value, 80, build, 12);
    if (!found) return false;
    room.box(PENNANT, found.pennant);
    settle({ id: school.id, kind: 'school', sign: `school-${schoolHouse(school)}`, color: school.primary, name: school.name, call: school.call, ground: school.ground, reason: both(REASONS[school.lay][hash32(`${world.seed}|why|${school.id}`) % REASONS[school.lay].length]), km: school.km, ...found });
    return true;
  };
  for (let i = 0; i < schools.length; i++) if (!placeSchool(schools[i], i, false) && !(attempt > 2 && placeSchool(schools[i], i, true))) return null;

  // One big thing to steer by, then everything a story needs.
  const marks = LANDMARKS.filter((m) => !m.lands || m.lands.includes(kind)), mark = marks[hash32(`${world.seed}|mark`) % marks.length], markName = both(mark.names[hash32(`${world.seed}|mark-name`) % mark.names.length]);
  const markAt = room.find(mark.wide, mark.high, TAKEN, SAFE, 20, (x, y) => { const d = dist({ x, y }, land.hub), g = ground.at(x, y); return mark.near === 'hub' ? -d / 300 : mark.near === 'shore' ? -Math.max(0, g - 140) / 90 - d / 2000 : mark.near === 'high' ? high(x, y) * 2 - y / 1500 : mark.near === 'works' ? -(nearRail ? nearRail.at(x, y) : g) / 260 : Math.min(1, d / 900) - Math.abs(y - 800) / 1400; });
  if (!markAt) return null;
  room.box(PLACE, markAt);
  site.sign(mark.sign, (markAt[0] + markAt[2]) / 2, markAt[3] - 10, 1);
  label(markName, 'mark', [34], { x: (markAt[0] + markAt[2]) / 2, y: markAt[3] + 30 }, 240, 'land');

  for (const plan of PLAN) {
    const text = PLACE_WORDS[plan.kind][hash32(`${world.seed}|${plan.kind}`) % PLACE_WORDS[plan.kind].length], others = places.map((p) => ({ x: (p.box[0] + p.box[2]) / 2, y: (p.box[1] + p.box[3]) / 2 }));
    const found = seat(plan.wide, plan.high, 20, (x, y) => {
      const d = dist({ x, y }, land.hub), g = ground.at(x, y), crowd = others.reduce((sum, p) => sum + Math.max(0, 1 - dist({ x, y }, p) / 380) * 1.6, 0), chanceOf = wood(x / 260 + plan.wide, y / 260);
      switch (plan.kind) {
        case 'station': case 'depot': case 'works': case 'workshop': return (plan.kind === 'depot' ? -Math.abs(dist({ x, y }, homeAt) - 600) / 500 : nearRail ? -Math.max(0, nearRail.at(x, y) - plan.high / 2 - 20) / (plan.kind === 'station' ? 30 : 160) : -g / 300) - crowd + chanceOf;
        case 'harbour': return -Math.max(0, g - 70) / 40 - crowd + chanceOf;
        case 'market': case 'church': case 'office': case 'library': return -d / 330 - crowd + chanceOf;
        case 'stadium': return -Math.abs(d - 800) / 500 - crowd * 1.4 + chanceOf;
        case 'park': return -Math.abs(d - 620) / 400 - crowd + chanceOf;
        default: return -Math.abs(d - 560) / 700 - crowd + chanceOf * 1.4;
      }
    }, 60, (box) => { const gates = gatesFor(around(box), [less(box, 2)], 2); return gates.length ? { box, gates } : null; });
    if (!found) return null;
    const [x, y] = found.box;
    settle({ id: plan.kind, kind: plan.kind, sign: plan.kind, name: text, box: found.box, foot: { x: x + plan.wide / 2, y: y + plan.foot }, ...(plan.kind === 'cage' ? { pitch: [x + 14, y + 34, x + 138, y + 96] as Box, ground: 'asphalt' as const } : plan.kind === 'stadium' ? { pitch: [x + 82, y + 94, x + 200, y + 150] as Box, ground: 'grass' as const } : {}), gates: found.gates });
  }

  // Names that are not tied to a place: water first, because it has only one.
  const words = new Rng(hash32(`${world.seed}|names`)), called = worldNames(world), lakes = [...land.lakes].sort((a, b) => b.rx * b.ry - a.rx * a.ry);
  const deepest = best(pointsOf(ground, 6).filter((p) => p.x > 240 && p.x < 2760 && p.y > 230 && p.y < 1720 && room.free([p.x - 150, p.y - 40, p.x + 150, p.y + 40], TAKEN & ~WATER) && !lakes.some((l) => dist(l.c, p) < 400)), (p) => Math.min(300, -ground.at(p.x, p.y)));
  if (land.sea && deepest) label(called.sea, 'water', [58, 48, 38], deepest, 420, 'water');
  lakes.forEach((l, i) => { if (l.rx > 190) label(i ? called.lakes[i - 1] : called.lake, 'water', i ? [42, 36] : [56, 46, 36], l.c, 380, 'water'); });
  land.streams.forEach((s, i) => { const most = Math.max(...s.wide), name = i ? called.rivers[i - 1] : called.river; if (most > 60 && !s.mute && !letters.along(name, s.line, i ? [35, 32] : [46, 40, 35, 32, 28], i ? 0.5 : 0.6) && !i) letters.along(name, s.line, [32, 28], 0.6, most / 2 + 8); });
  if (land.basins.length) label(both(words.pick(BASIN_STOCK)), 'water', [35], land.basins[0], 320, 'water', { step: 10 });
  if (kind === 'mountain') label(called.range, 'range', [44, 36], { x: WALL_W / 2, y: 430 }, 900, 'land', { mask: TAKEN & ~STEEP });

  // Quarters: what is built there follows from who lives there.
  const grains = grainsFor(land, net, places, stands, rng, steepOf, wood);
  const count = new Map<Grain, number>();
  const free = net.quarters.map((q, i) => ({ q, i, size: Math.abs(area(q.ring)) })).filter(({ q, i }) => grains[i] && q.group === i && ground.at(q.c.x, q.c.y) > 60 && q.c.x > 200 && q.c.x < 2800 && q.c.y > 220 && q.c.y < 1780).sort((a, b) => b.size - a.size);
  const stock = new Map<Grain, Pair[]>();
  let given = 0;
  for (const { q, i } of free) {
    if (given >= 6) break;
    const grain = grains[i]!;
    if ((count.get(grain) ?? 0) >= 2 || stands.some((s) => dist(s.c, q.c) < 330 || groupAt(s.c.x, s.c.y) === q.group)) continue;
    if (!stock.has(grain)) stock.set(grain, words.shuffle(QUARTER_STOCK[grain]));
    if (label(both(stock.get(grain)![count.get(grain) ?? 0]), 'quarter', [35], q.c, 170, 'land')) { given++; count.set(grain, (count.get(grain) ?? 0) + 1); }
  }

  letters.phone();
  const margins = spotsForRemarks(letters, land, net, grains, rng);

  // Now the town grows around all this. What must be seen keeps a strip below it free of houses.
  for (const p of places) room.box(SHADE, [p.box[0] - 6, p.box[3], p.box[2] + 6, p.box[3] + 44]);
  for (const b of [...names.filter((n) => n.prints.includes('room')).flatMap(nameBoxes), markAt, roseBox]) room.box(SHADE, [b[0] - 6, b[3], b[2] + 6, b[3] + 34]);
  const loop = homeLoop(home.box), roads = roadsOf(net, rail, lanes, loop), bridges = [...bridgesOf(net, kind), ...railBridges(rail, ground)], fir = FIRS[kind], street = frontage(streets), full = (TAKEN & ~PENNANT) | HOUSE | SHADE;
  for (const { p, turn, tower } of wall) site.sign(tower ? 'turret' : 'rampart', p.x, p.y, 1, { turn });
  if (border) { roads.push({ line: border, wide: 3, look: 'border' }); guard(site, room, border, net); }
  const grainAt = (x: number, y: number): Grain | null => { const i = net.quarters.findIndex((q) => inside(q.ring, x, y)); return i < 0 ? null : grains[i]; };
  roads.push(...solitaires(site, land, room, grainAt), ...ferries(land, room));
  site.gap = room.gap(full);
  net.quarters.forEach((q, i) => { const grain = grains[i]; if (grain) { site.patch('tint', q.ring, TINTS[grain].ground); fill(site, q.ring, grain, street(q.c), { fir }); } });
  for (const p of site.patches) if (p.look === 'block' || p.look === 'field') room.ring(HOUSE, p.ring);
  for (const s of site.signs) if (s.sign === 'tower' || s.sign === 'allotment') room.box(HOUSE, [s.x - 26, s.y - 30, s.x + 26, s.y + 4]);
  site.gap = room.gap(full);
  net.quarters.forEach((q, i) => { const grain = grains[i]; if (grain) infill(site, q.ring, boxOf(q.ring), grain, street(q.c)); });
  for (const h of site.houses) room.box(HOUSE, boxOf([h.a, h.b]));
  site.gap = room.gap(full & ~SHADE);
  furnish(site, places);
  if (land.mole && !places.some((p) => p.id === 'mole' && boxesMeet(p.box, land.mole!))) quayside(site, room, land.mole);
  leftovers(site, room, wood, (x, y) => { const g = grainAt(x, y); return g === 'wood' || g === 'orchard' || g === 'garden' || g === 'park' || g === 'field' || g === 'vine'; });
  site.gap = room.gap(full & ~SHADE);
  nature(site, land, room, kind, steepOf, wood, fir);
  if (kind === 'mountain') { const car = cableCar(site, room); if (car) roads.push(car); }
  traffic(site, room, net, rail, loop, kind === 'mine' || kind === 'harbour');
  const { coast, shores } = shoreline(land, hash32(`${world.seed}|shore|${attempt}`));
  waterfront(site, land, shores, kind, [...names.filter((n) => n.prints.includes('room')).flatMap(nameBoxes), ...margins.map(marginBox), ...places.map((p) => p.box), markAt, ...held], bridges, rng, margins.find((m) => m.on === 'water') ?? null);

  const ruler = { long: 280, text: { de: '400 m', en: '400 m' } }, done = { net: { nodes: net.nodes.map(round), edges: streets.map((s) => ({ a: s.a, b: s.b, line: s.line.map(round) })) }, places, names, kept: [title, roseBox, markAt] }, phone = phoneView(done, schools[0].id); if (!phone.whole) return null;
  return {
    ...done, phone: phone.view,
    scale: 'district', word: world.word, seed: world.seed, land: kind, coast, shores, patches: site.patches, roads, bridges, houses: sorted(site.houses, margins), signs: site.signs, margins,
    title: { box: title, name: world.district, sheet: districtLine(world, kind, land.plan), dry: both(DRY_LINES[hash32(`${world.seed}|dry`) % DRY_LINES.length]), ruler },
    rose: { x: roseBox[0] + 112, y: roseBox[1] + 146, r: ROSE },
  };
}

const HOME_NAME: Pair = [HOME_SCHOOL.name.de, HOME_SCHOOL.name.en];
/** The point of a box that lies nearest. */
const nearestOf = (p: Pt, [x0, y0, x1, y1]: Box): Pt => ({ x: Math.max(x0, Math.min(x1, p.x)), y: Math.max(y0, Math.min(y1, p.y)) });
const less = ([a, b, c, d]: Box, by: number): Box => [a + by, b + by, c - by, d - by];

/** Line 9 turns round the own pitch. */
const homeLoop = ([x0, y0, x1, y1]: Box): Pt[] => { const a = x0 + 12, b = y0 + 166, c = x1 - 12, d = y1 - 10, r = 34, bend = (x: number, y: number, from: number): Pt[] => [0, 1, 2, 3, 4].map((i) => { const t = (from + i / 4) * (Math.PI / 2); return { x: x + exact.cos(t) * r, y: y + exact.sin(t) * r }; }); const ring = [...bend(c - r, d - r, 0), ...bend(a + r, d - r, 1), ...bend(a + r, b + r, 2), ...bend(c - r, b + r, 3)]; return [...ring, ring[0]].map(round); };

function pointsOf(grid: Grid, every: number): Pt[] { const out: Pt[] = []; for (let r = 0; r < grid.rows; r += every) for (let c = 0; c < grid.cols; c += every) out.push({ x: grid.left + c * grid.step, y: grid.top + r * grid.step }); return out; }

/** One railway from edge to edge. It keeps away from houses by the water and crosses streets at once. */
function layRail(land: Land, room: Room, rng: Rng): Pt[] | null {
  const { ground } = land, step = 20, grid = new Grid(WALL_W / step + 1, WALL_H / step + 1, step);
  const gap = room.gap(ROAD), wave = rough(rng.int(0, 1e9), 2);
  for (let i = 0; i < grid.data.length; i++) { const p = grid.point(i), g = ground.at(p.x, p.y); grid.data[i] = land.steep(p.x, p.y) > 0.2 ? Infinity : g < 44 ? 15 : 1 + Math.max(0, 1 - gap.at(p.x, p.y) / 40) * 5 + Math.max(0, 1 - dist(p, land.hub) / 520) * 7 + Math.max(0, 1 - g / 130) * 2 + (wave(p.x / 300, p.y / 300) + 1) * 1.1; }
  const ends: Pt[] = [];
  for (let x = 0; x <= WALL_W; x += 100) for (const y of [0, WALL_H]) ends.push({ x, y });
  for (let y = 100; y < WALL_H; y += 100) for (const x of [0, WALL_W]) ends.push({ x, y });
  const dry = ends.filter((p) => grid.data[grid.index(p.x, p.y)] !== Infinity && ground.at(p.x, p.y) > 60), pairs: [Pt, Pt][] = [];
  for (const a of dry) for (const b of dry) if (dist(a, b) > 1900 && (a.x < b.x || (a.x === b.x && a.y < b.y))) pairs.push([a, b]);
  const score = ([a, b]: [Pt, Pt]): number => -Math.abs(distToSegment(land.hub, a, b) - 520);
  for (const [a, b] of rng.shuffle(pairs).slice(0, 60).sort((p, q) => score(q) - score(p)).slice(0, 4)) {
    const line = grid.way(a, b, (i) => grid.data[i]);
    if (!line || lengthOf(line) >= 5200) continue;
    const track = curved(line, 7), wet = track.filter((p) => ground.at(p.x, p.y) < 0).length;
    if (wet < track.length * 0.2) return track;
  }
  return null;
}
/** Takes the steps of the lattice out of a line. */
export function curved(line: readonly Pt[], every: number): Pt[] {
  const few = line.filter((_, i) => i % every === 0 || i === line.length - 1), out: Pt[] = [];
  let run = few.map((p) => p);
  for (let k = 0; k < 2; k++) run = run.map((p, i) => (i && i < run.length - 1 ? mix(p, mix(run[i - 1], run[i + 1], 0.5), 0.5) : p));
  for (let i = 0; i < run.length - 1; i++) { const a = run[Math.max(0, i - 1)], b = run[i], c = run[i + 1], d = run[Math.min(run.length - 1, i + 2)]; for (let k = 0; k < 6; k++) { const t = k / 6, f = (p: number, q: number, r: number, s: number): number => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t); out.push({ x: f(a.x, b.x, c.x, d.x), y: f(a.y, b.y, c.y, d.y) }); } }
  out.push(run[run.length - 1]);
  return out;
}

function roadsOf(net: Streets, rail: Pt[] | null, lanes: readonly Pt[][], loop: Pt[]): WallRoad[] {
  const roads: WallRoad[] = lanes.map((line) => ({ line: [...line], wide: 9, look: 'lane' as const }));
  for (const s of net.streets) roads.push({ line: s.line.map(round), wide: s.main ? 25 : 18, look: s.main ? 'main' : 'road' });
  // Line 9 takes the main roads.
  for (const s of net.streets) if (s.main && !s.over) roads.push({ line: s.line.map(round), wide: 8, look: 'tram' });
  roads.push({ line: loop, wide: 8, look: 'tram' });
  if (rail) roads.push({ line: rail.map(round), wide: 15, look: 'rail' });
  return roads;
}
export function railBridges(rail: readonly Pt[] | null, ground: Grid): WallBridge[] {
  const out: WallBridge[] = [];
  for (let i = 0; rail && i < rail.length; i++) { let k = i; while (k < rail.length && ground.at(rail[k].x, rail[k].y) < 8) k++; if (k > i) { const line = rail.slice(Math.max(0, i - 1), k + 1).map(round); if (line.length > 1 && lengthOf(line) > 24) out.push({ line, wide: 17, look: 'rail' }); i = k; } }
  return out;
}
function bridgesOf(net: Streets, kind: LandKind): WallBridge[] {
  return net.streets.filter((s) => s.over).map((s) => { const line = s.line.slice(s.over![0], s.over![1] + 1).map(round), long = lengthOf(line); return { line, wide: s.main ? 23 : 17, look: long > 190 ? 'arch' as const : kind === 'mountain' || kind === 'lakes' || kind === 'border' ? 'wood' : 'stone' }; });
}
/** Direction of the street that runs past a point. */
const frontage = (streets: readonly Street[]) => (c: Pt): number => {
  let least = Infinity, angle = 0;
  for (const s of streets) { if (s.over) continue; const d = distToLine(c, s.line); if (d < least) { least = d; const a = s.line[0], b = s.line[s.line.length - 1]; angle = exact.atan2(b.y - a.y, b.x - a.x); } }
  // Blocks lie along the sheet rather than across it, so that fronts look at the reader.
  while (angle > Math.PI / 4) angle -= Math.PI / 2;
  while (angle < -Math.PI / 4) angle += Math.PI / 2;
  return angle * 0.8;
};

const COUNTRYSIDE: Record<LandKind, readonly Grain[]> = {
  harbour: ['field', 'wood', 'garden', 'meadow', 'field'], river: ['field', 'orchard', 'meadow', 'vine', 'wood'], mountain: ['meadow', 'wood', 'meadow', 'chalet', 'wood'], mine: ['field', 'garden', 'wood', 'meadow', 'field'], lakes: ['wood', 'meadow', 'orchard', 'marsh', 'wood'],
  islands: ['meadow', 'field', 'wood', 'marsh', 'orchard'], mills: ['field', 'field', 'meadow', 'field', 'orchard'], hilltown: ['vine', 'orchard', 'vine', 'field', 'wood'], border: ['wood', 'wood', 'meadow', 'wood', 'field'],
};
const TOWNSIDE: Record<LandKind, readonly Grain[]> = {
  harbour: ['dense', 'rows', 'dense', 'ware', 'tower', 'villa'], river: ['dense', 'rows', 'villa', 'works', 'dense'], mountain: ['chalet', 'rows', 'chalet', 'villa'], mine: ['miner', 'miner', 'works', 'rows', 'miner', 'tower'], lakes: ['villa', 'rows', 'chalet', 'dense', 'fisher'],
  islands: ['fisher', 'rows', 'villa', 'fisher', 'dense'], mills: ['rows', 'rows', 'garden', 'dense', 'villa'], hilltown: ['dense', 'villa', 'rows', 'old'], border: ['rows', 'chalet', 'works', 'rows', 'tower'],
};
const BY_LAY: Record<Lay, readonly Grain[]> = { coast: ['fisher', 'ware'], river: ['dense', 'ware'], hill: ['villa', 'vine', 'meadow'], wood: ['wood'], plain: ['rows', 'meadow', 'field'], town: ['dense', 'old'], works: ['works', 'miner'], rich: ['villa'] };
const BY_PLACE: Partial<Record<PlaceKind, Grain>> = { gardens: 'garden', works: 'works', towers: 'tower', harbour: 'ware', park: 'park', market: 'old', depot: 'rows', cage: 'dense' };

function grainsFor(land: Land, net: Streets, places: readonly WallPlace[], stands: readonly { school: School; c: Pt }[], rng: Rng, steep: (x: number, y: number) => number, wood: (x: number, y: number) => number): (Grain | null)[] {
  const { ground, kind, hub } = land, middle = (p: WallPlace): Pt => ({ x: (p.box[0] + p.box[2]) / 2, y: (p.box[1] + p.box[3]) / 2 }), out: (Grain | null)[] = [], core = kind === 'mountain' || kind === 'islands' || kind === 'lakes' || kind === 'border' ? [230, 480, 900] : kind === 'mills' ? [260, 520, 980] : [300, 640, 1150];
  let town = rng.int(0, 9), country = rng.int(0, 9);
  net.quarters.forEach((q, i) => {
    if (q.group !== i && out[q.group]) { out.push(out[q.group]); return; }
    const d = dist(q.c, hub), school = stands.find((s) => inside(q.ring, s.c.x, s.c.y)), place = places.filter((p) => { const m = middle(p); return inside(q.ring, m.x, m.y); }).map((p) => BY_PLACE[p.kind]).find((g) => g);
    if (steep(q.c.x, q.c.y) > 0.6) { out.push(null); return; }
    const near = ground.at(q.c.x, q.c.y) < 230 && land.docks.some((p) => dist(p, q.c) < 620);
    out.push(
      d < core[0] ? 'old' : school ? rng.pick(BY_LAY[school.school.lay]) : place && (d > core[1] || place !== 'works') ? place
        : d < core[1] ? (near && rng.bool(0.5) ? 'ware' : 'dense') : near && rng.bool(0.6) ? (kind === 'islands' || kind === 'lakes' ? 'fisher' : 'ware') : d < core[2] && wood(q.c.x / 420 + 7, q.c.y / 420) < 0.3 ? TOWNSIDE[kind][town++ % TOWNSIDE[kind].length] : COUNTRYSIDE[kind][country++ % COUNTRYSIDE[kind].length],
    );
  });
  return out;
}

/** What can be remarked upon in this district, and where. */
function spotsForRemarks(letters: Lettering, land: Land, net: Streets, grains: readonly (Grain | null)[], rng: Rng): WallMap['margins'] {
  const salt: RemarkTag = land.kind === 'harbour' || land.kind === 'islands' || land.kind === 'mills' ? 'sea' : 'lake', among = (...list: Grain[]) => (x: number, y: number): boolean => { const i = net.quarters.findIndex((q) => inside(q.ring, x, y)), grain = i < 0 ? null : grains[i]; return !!grain && list.includes(grain); };
  return letters.remarks([
    { about: salt, on: 'water', fits: () => true }, { about: salt, on: 'water', fits: () => true }, { about: 'field', on: 'land', fits: among('field', 'meadow', 'orchard', 'vine', 'marsh') }, { about: 'wood', on: 'land', fits: among('wood') },
    { about: 'town', on: 'land', fits: among('rows', 'villa', 'garden', 'tower', 'park') }, { about: 'works', on: 'land', fits: among('ware', 'works', 'miner') }, { about: 'height', on: 'land', fits: (x, y) => land.steep(x, y) > 0.6 }, { about: 'shore', on: 'land', fits: (x, y) => land.ground.at(x, y) < 90 },
  ], rng, 5);
}

/** What stands on the places themselves. */
function furnish(site: Site, places: readonly WallPlace[]): void {
  for (const p of places) {
    const trees = site.rng.int(3, 6);
    if (p.kind !== 'school' && p.kind !== 'home') continue;
    for (let i = 0; i < trees; i++) { const left = i % 2 === 0, x = left ? p.box[0] + 8 : p.box[2] - 8, y = p.box[1] + 30 + site.rng.float(0, 1) * (p.box[3] - p.box[1] - 40); if (!p.pitch || x < p.pitch[0] - 10 || x > p.pitch[2] + 10) site.sign(p.kind === 'home' ? 'blossom' : 'tree', x, y, site.rng.float(6, 8.5)); }
  }
}

const LAYDOWN: Box = [64, 64, WALL_W - 64, WALL_H - 64];
/** Peaks, hills, woods and what else nobody planted. */
function nature(site: Site, land: Land, room: Room, kind: LandKind, steep: (x: number, y: number) => number, wood: (x: number, y: number) => number, fir: number): void {
  const rng = site.rng, whole: Pt[] = [{ x: LAYDOWN[0], y: LAYDOWN[1] }, { x: LAYDOWN[2], y: LAYDOWN[1] }, { x: LAYDOWN[2], y: LAYDOWN[3] }, { x: LAYDOWN[0], y: LAYDOWN[3] }];
  if (kind === 'mountain') {
    for (let y = 184; y < 640; y += 66) for (let x = -60; x < WALL_W + 90; x += 176) {
      const p = { x: x + rng.float(-46, 46) + (y % 132 ? 88 : 0), y: y + rng.float(-14, 14) }, s = steep(p.x, p.y);
      if (s < 0.6 || room.at(p.x, p.y) & (NAME | TITLE | PLACE) || !room.free([p.x - 120, p.y - 120, p.x + 120, p.y], NAME | TITLE)) continue;
      site.sign('peak', p.x, p.y, rng.float(0.75, 1.25) * (1.25 - (y - 250) / 900), { flip: rng.bool(0.5) });
    }
    scatter(site, whole, 420, (p) => { const s = steep(p.x, p.y); if (s > 0.12 && s < 0.97) site.sign('fir', p.x, p.y, rng.float(18, 30)); }, 8, 15);
  } else if (kind === 'hilltown' || kind === 'river' || kind === 'border' || kind === 'harbour') {
    // Green humps at the upper edge, where the sheet ends and the country goes on.
    for (let x = 60; x < WALL_W; x += rng.float(120, 190)) { const y = rng.float(128, 156); if (land.ground.at(x, y) > 90 && land.ground.at(x - 90, y) > 30 && land.ground.at(x + 90, y) > 30 && room.free([x - 90, y - 50, x + 90, y + 4], ROAD | RAIL | NAME | TITLE | HOUSE | PLACE)) site.sign('hill', x, y, rng.float(0.8, 1.2)); }
  }
  // Woods where the noise wants them and nobody else is.
  scatter(site, whole, 260, (p) => { if (wood(p.x / 420 + 7, p.y / 420) > 0.12) { if (rng.bool(fir)) site.sign('fir', p.x, p.y, rng.float(18, 30)); else site.sign('tree', p.x, p.y, rng.float(6.5, 10)); } }, 26, 19);
}

/** Coast rings and what each stretch looks like: where men built, it is a quay. */
function shoreline(land: Land, seed: number): { coast: Pt[][]; shores: WallShore[] } {
  const wave = rough(seed, 2), looks: Record<LandKind, readonly ShoreLook[]> = { harbour: ['beach', 'bank', 'beach'], river: ['bank', 'reed', 'beach'], mountain: ['cliff', 'bank', 'beach'], mine: ['bank', 'reed', 'bank'], lakes: ['reed', 'bank', 'beach'], islands: ['cliff', 'beach', 'beach'], mills: ['dyke', 'reed', 'dyke'], hilltown: ['bank', 'reed', 'bank'], border: ['bank', 'cliff', 'reed'] };
  const hard = land.kind === 'mine' || land.kind === 'mills';
  const coast = land.ground.rings(0).filter((ring) => Math.abs(area(ring)) > 900).map((ring) => { const n = ring.length; return ring.map((p, i) => round(mix(p, mix(ring[(i + n - 1) % n], ring[(i + 1) % n], 0.5), 0.5))); }), shores: WallShore[] = [];
  for (const ring of coast) {
    const look = ring.map((p): ShoreLook | null => {
      if (p.x < 30 || p.y < 30 || p.x > WALL_W - 30 || p.y > WALL_H - 30) return null;
      if (land.docks.some((d) => dist(d, p) < (land.kind === 'harbour' ? 560 : 300)) || land.basins.some((b) => dist(b, p) < 190) || (land.depot && dist(land.depot.c, p) < 220) || (land.pier && distToSegment(p, land.pier.from, land.pier.to) < 40)) return 'quay';
      const [a, b, c] = looks[land.kind], v = wave(p.x / 360, p.y / 360);
      return hard && a !== 'dyke' ? 'quay' : v < -0.18 ? a : v < 0.2 ? b : c;
    });
    let from = 0;
    for (let i = 1; i <= ring.length; i++) if (i === ring.length || look[i] !== look[from]) { if (look[from] && i - from > 3) shores.push({ look: look[from]!, line: ring.slice(from, Math.min(ring.length, i + 1)), seed: hash32(`${seed}|${shores.length}`) }); from = i; }
  }
  return { coast, shores };
}

/** A pier without its school is a place for cranes, sheds and boxes: nobody leaves a good quay empty. */
function quayside(site: Site, room: Room, [x0, y0, x1, y1]: Box): void {
  const { rng } = site, ring: Pt[] = [{ x: x0 + 14, y: y0 + 14 }, { x: x1 - 14, y: y0 + 14 }, { x: x1 - 14, y: y1 - 14 }, { x: x0 + 14, y: y1 - 14 }], bar = NAME | HOUSE | ROAD | RAIL | TITLE | PENNANT, flip = rng.bool(0.5);
  site.patch('block', ring, '#dfc59a', { edge: 1.6 });
  for (const t of [0.2, 0.5, 0.8]) { const x = x0 + (x1 - x0) * t, y = y0 + 92, b: Box = [x - 34, y - 70, x + 34, y + 6]; if (!room.free(b, bar)) continue; site.sign('crane', x, y, 0.8, { flip, paint: rng.pick(['slate', 'ochre', 'red']) }); room.box(HOUSE, b); }
  site.gap = room.gap(bar | WATER); fill(site, ring, 'ware', rng.float(-0.1, 0.1), { fir: 0 });
  site.gap = room.gap((TAKEN & ~PENNANT) | HOUSE);
}

/** Cranes, boats, bathing huts and everything else by and on the water. */
function waterfront(site: Site, land: Land, shores: readonly WallShore[], kind: LandKind, held: readonly Box[], bridges: readonly WallBridge[], rng: Rng, joke: Pt | null): void {
  const { ground } = land, gap = site.gap, used: Box[] = [...held, ...bridges.map((b) => boxOf(b.line, 26))];
  const claim = (box: Box): boolean => { if (used.some((o) => boxesMeet(o, box))) return false; used.push(box); return true; };
  const salt = kind === 'harbour' || kind === 'islands' || kind === 'mills', big = kind === 'harbour' || kind === 'river' || kind === 'mine' || kind === 'islands';
  for (const shore of shores) {
    const long = lengthOf(shore.line);
    for (let d = 40; d < long - 30; d += shore.look === 'quay' ? 74 : 46) {
      const p = along(shore.line, d), nx = -exact.sin(p.angle), ny = exact.cos(p.angle), inland = { x: p.x + nx * 16, y: p.y + ny * 16 }, yard = { x: p.x + nx * 52, y: p.y + ny * 52 };
      if (p.x < 90 || p.x > 2910 || p.y < 130 || p.y > 1900) continue;
      const dry = ground.at(yard.x, yard.y) > 30 && gap.at(yard.x, yard.y) > 20;
      if (shore.look === 'quay') {
        if (big && dry && rng.bool(0.42) && claim([inland.x - 46, inland.y - 70, inland.x + 46, inland.y + 4])) site.sign('crane', inland.x, inland.y + 4, rng.float(0.78, 1.02), { flip: rng.bool(0.5), paint: rng.pick(['slate', 'ochre', 'red', 'slate']) });
        else if (dry && rng.bool(0.3) && claim([yard.x - 46, yard.y - 30, yard.x + 46, yard.y + 16])) site.sign(big ? 'containers' : rng.pick(['nets', 'crates', 'rowboat']), yard.x, yard.y, 1, { more: rng.int(2, 3) });
        else if (rng.bool(0.3)) site.sign('bollard', p.x + nx * 7, p.y + ny * 7, 1);
      } else if (shore.look === 'beach') { if (dry && rng.bool(0.3)) site.sign(rng.pick(['parasol', 'parasol', 'basket', 'rowboat']), p.x + nx * 24, p.y + ny * 24, 1); }
      else if (shore.look === 'reed') { if (rng.bool(0.6)) site.sign('reeds', p.x + nx * 4, p.y + ny * 4, 1); }
    }
  }
  if (land.pier) { const end = land.pier.to, p = mix(land.pier.to, land.pier.from, 0.06); if (claim([end.x - 30, end.y - 130, end.x + 30, end.y + 6])) site.sign('lighthouse', p.x, p.y + 4, 1.1); }
  else if (salt) { const cliff = shores.filter((s) => s.look === 'cliff' || s.look === 'beach' || s.look === 'dyke').map((s) => along(s.line, lengthOf(s.line) / 2)).map((p) => ({ x: p.x - exact.sin(p.angle) * 30, y: p.y + exact.cos(p.angle) * 30 })).find((p) => gap.at(p.x, p.y) > 20 && p.x > 120 && p.x < 2880 && p.y > 300 && p.y < 1850 && claim([p.x - 30, p.y - 130, p.x + 30, p.y + 6])); if (cliff) site.sign('lighthouse', cliff.x, cliff.y, 1); }
  if (land.depot) for (let i = 0; i < 4; i++) { const { c, long, wide } = land.depot, p = { x: c.x + (i - 1.5) * 64, y: c.y + 18 }; if (long < 0 || wide < 0 || ground.at(p.x - 26, p.y) < 8 || ground.at(p.x + 26, p.y) < 8) continue; site.sign('store', p.x, p.y, 1); }
  // Afloat: each boat needs its own depth of water, and room.
  const afloat = (b: Box): boolean => { for (let i = 0; i <= 4; i++) for (const y of [b[1] * 0.6 + b[3] * 0.4, b[3]]) if (ground.at(b[0] + ((b[2] - b[0]) * i) / 4, y) > -12) return false; return true; };
  const sail = (sign: string, n: number, box: Box, depth: number, more: () => Partial<Parameters<Site['sign']>[4]> = () => ({})): void => {
    for (let i = 0, guard = 0; i < n && guard < 240; guard++) {
      // The beast keeps to the remark about it, as long as there is room.
      const close = joke && box[2] === 168 && guard < 90, x = close ? joke.x + rng.float(-260, 260) : rng.float(110, 2890), y = close ? joke.y + rng.float(-190, 190) : rng.float(180, 1900), b: Box = [x + box[0], y + box[1], x + box[2], y + box[3]];
      if (ground.at(x, y) > -depth || !afloat(b) || b[0] < 70 || b[2] > 2930 || b[1] < 76 || b[3] > 1926 || !claim(b)) continue;
      site.sign(sign, x, y, rng.float(0.88, 1.12), { flip: rng.bool(0.5), afloat: true, ...more() }); i++;
    }
  };
  if (big) sail('freighter', kind === 'mine' ? 1 : 3, [-118, -74, 118, 8], 44, () => ({ more: rng.int(150, 210) }));
  if (kind === 'mine' || kind === 'river' || kind === 'hilltown' || kind === 'mills') sail('barge', 3, [-66, -26, 66, 8], 30);
  sail(salt ? 'serpent' : 'pike', 1, [-70, -70, 168, 12], 60);
  sail('ferry', 1, [-62, -52, 62, 8], 52);
  if (salt || kind === 'lakes' || kind === 'mountain') sail('sailboat', salt ? 9 : 7, [-18, -40, 18, 8], 46, () => ({ paint: rng.pick(['cream', 'ochre', 'red', 'white']) }));
  sail('tug', big ? 4 : 1, [-28, -28, 30, 8], 32);
  sail('rowboat', 5, [-14, -8, 14, 8], 20, () => ({ turn: rng.float(-0.4, 0.4) }));
  if (salt) sail('gull', 7, [-12, -10, 12, 6], 20); else sail('ducks', 4, [-16, -8, 16, 6], 18);
  if (salt) sail('buoy', 4, [-8, -18, 8, 6], 30);
}
