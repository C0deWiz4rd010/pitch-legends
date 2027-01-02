import { nameInk } from '../../../features/story/map/print';
import { dye, useSeason } from '../../../features/story/map/ink';
import { FURTHEST, PinnedSlip, Slip, THREAD, boxThrough, lensOf, paperBox, phoneView, pinSlips, pinsOf, plaqueSpot } from '../../../features/story/map/slips';
import { schoolWorld } from '../world';
import { Box, Pt, boxesMeet, dist, gapOf, inside } from './shapes';
import type { SheetScale } from './sheet';
import { Land, makeLand } from './lands';
import { PRINT_MODES, WALL_FRAME, WALL_H, WALL_W, WallMap, nameBoxes } from './wall';
import { heartOf } from './wall-district';
import { PHONE_WIDE } from './wall-phone';
import { remarksFor, wallMap } from './wall-maps';
import { marginBox, nameWidth } from './wall-names';
import { worldNames } from './wall-titles';
import { BASIN_STOCK } from './wall-words';
import { detour, leaves, touches, waysFrom } from './ways';

const SHEETS: readonly SheetScale[] = ['district', 'city', 'region', 'country'], ROOM = lensOf([{ x: 262, y: 92 }, { x: 1454, y: 84 }, { x: 1458, y: 890 }, { x: 258, y: 884 }]);
const less = ([a, b, c, d]: Box, by: number): Box => [a + by, b + by, c - by, d - by];

/** What must be true of every sheet of every world. Returns what is wrong. */
export function wallFaults(map: WallMap): string[] {
  const wrong: string[] = [], { places, names, kept, net } = map, dry = (x: number, y: number): boolean => map.coast.reduce((n, r) => n + Number(inside(r, x, y)), 0) % 2 === 1, schools = places.filter((p) => p.kind === 'home' || p.kind === 'school');
  const edge = (b: Box): boolean => b[0] < WALL_FRAME || b[1] < WALL_FRAME || b[2] > WALL_W - WALL_FRAME || b[3] > WALL_H - WALL_FRAME, pennants = places.filter((p) => p.pennant).map((p) => ({ id: `pennant ${p.id}`, box: p.pennant! })), marks = kept.map((box, i) => ({ id: i < 1 ? 'title' : `mark ${i}`, box }));
  if (schools.length !== 8) wrong.push(`${schools.length} schools`);
  for (const s of schools) {
    if (!s.pitch || !s.pennant) wrong.push(`${s.id} without pitch or pennant`);
    else if (s.pitch[0] < s.box[0] - 1 || s.pitch[1] < s.box[1] - 1 || s.pitch[2] > s.box[2] + 1 || s.pitch[3] > s.box[3] + 1) wrong.push(`pitch of ${s.id} sticks out`);
    const [x0, y0, x1, y1] = less(s.box, 6); if (![[x0, y0], [x1, y0], [x1, y1], [x0, y1], [(x0 + x1) / 2, (y0 + y1) / 2]].every(([x, y]) => dry(x, y))) wrong.push(`${s.id} in the water`);
    if (!s.reason?.de || !s.reason.en) wrong.push(`${s.id} without a reason`);
  }
  const solid = [...places.map((p) => ({ id: p.id, box: p.box })), ...pennants, ...marks];
  solid.forEach((a, i) => { if (edge(a.box)) wrong.push(`${a.id} off the sheet`); for (const b of solid.slice(i + 1)) if (boxesMeet(less(a.box, 1), less(b.box, 1))) wrong.push(`${a.id} on ${b.id}`); });
  for (const n of names) {
    const long = nameWidth(n.text, n.look, n.size), phone = n.prints.includes('phone');
    const over = (b: Box, by: number): boolean => nameBoxes(n).some((q) => boxesMeet(less(q, by), b)), on = (o: typeof n): boolean => nameBoxes(o).some((b) => over(b, 0));
    if (edge(n.box)) wrong.push(`name ${n.text.de} off the sheet`);
    if (!phone && !n.path && n.box[2] - n.box[0] < long) wrong.push(`name ${n.text.de} cut`);
    if (n.size < (phone ? 54 : 26)) wrong.push(`name ${n.text.de} too small`);
    for (const s of solid) if (!(phone && s.id.startsWith('mark')) && over(less(s.box, 1), 1)) wrong.push(`name ${n.text.de} on ${s.id}`);
    // Tracing paper lies over unknown schools and would cut the letters.
    if (!phone) for (const s of schools) if (over(paperBox(s), 1)) wrong.push(`name ${n.text.de} under the paper of ${s.id}`);
    for (const o of names) if (o !== n && o.prints.some((p) => n.prints.includes(p)) && on(o)) wrong.push(`name ${n.text.de} on ${o.text.de}`);
    if (!phone) for (const r of map.roads) if (r.look !== 'ferry' && r.look !== 'border' && r.look !== 'cable' && r.look !== 'path' && r.look !== 'lane' && r.look !== 'limit' && nameBoxes(n).some((b) => touches(r.line, less(b, 4)))) wrong.push(`name ${n.text.de} on a ${r.look}`);
  }
  for (const m of map.margins) { const b = marginBox(m); if (edge(b) || solid.some((o) => boxesMeet(b, o.box)) || names.some((n) => n.prints.some((p) => m.prints.includes(p)) && nameBoxes(n).some((q) => boxesMeet(b, q))) || map.houses.some((h) => b[0] + 9 < h.a.x && b[2] - 9 > h.a.x && b[1] + 9 < h.a.y && b[3] - 9 > h.a.y)) wrong.push(`remark about ${m.about} is not free`); }
  // Everybody must know at a glance which name belongs to which school.
  for (const n of names) { const own = places.find((p) => p.name.de === n.text.de && !n.prints.includes('phone') && (p.kind === 'school' || p.kind === 'home')); if (!own) continue; const gap = (p: (typeof places)[number]): number => { const dx = Math.max(p.box[0] - n.box[2], n.box[0] - p.box[2], 0), dy = Math.max(p.box[1] - n.box[3], n.box[1] - p.box[3], 0); return Math.sqrt(dx * dx + dy * dy); }; if (schools.some((p) => p !== own && gap(p) < gap(own))) wrong.push(`name ${n.text.de} nearer to another school`); }
  if (net.edges.some((e) => dist(e.line[0], net.nodes[e.a]) > 1 || dist(e.line[e.line.length - 1], net.nodes[e.b]) > 1)) wrong.push('net torn');
  const others = places.filter((p) => p.id !== 'home'), ways = others.map((p) => waysFrom(map, 'home', [p.id])[0]);
  ways.forEach((way, i) => {
    if (way.length < 2) { wrong.push(`no way to ${others[i].id}`); return; }
    const a = places.find((p) => p.id === 'home')!, z = others[i], ends = (p: Pt, { box: b, kind }: (typeof places)[number]): boolean => { const by = kind === 'school' || kind === 'home' ? 5 : 12; return p.x >= b[0] - by && p.x <= b[2] + by && p.y >= b[1] - by && p.y <= b[3] + by; };
    if (!ends(way[0], a) || !ends(way[way.length - 1], z)) wrong.push(`way to ${z.id} does not begin and end at the doors`);
    if (z.kind === 'school') { const r = detour(way, a.box, z.box), next = !others.some((o) => o.kind === 'school' && (o.km! < z.km! || (o.km === z.km && o.id < z.id))); if (r > (next ? 1.8 : 3)) wrong.push(`way to ${z.id} ${r.toFixed(2)} times as long as the crow flies`); }
    if (leaves(way)) wrong.push(`way to ${others[i].id} leaves the sheet`);
    for (const s of [...places.filter((p) => p.pitch).map((p) => ({ id: `pitch of ${p.id}`, box: p.pitch! })), ...places.filter((p) => p !== others[i] && p.id !== 'home'), ...pennants, ...marks]) if (touches(way, less(s.box, 4))) wrong.push(`way to ${others[i].id} over ${s.id}`);
    for (const n of names) if (!n.prints.includes('phone') && nameBoxes(n).some((b) => touches(way, less(b, 8)))) wrong.push(`way to ${others[i].id} over ${n.text.de}`);
  });
  return wrong;
}

/** A full week on the home screen: own school, the next game, two other ways, three known schools. On the phone short words and only what it shows at first. */
export function slipFaults(map: WallMap, mode: 'room' | 'phone' = 'room'): string[] {
  const small = mode === 'phone', schools = map.places.filter((p) => p.kind === 'school').sort((a, b) => a.km! - b.km! || (a.id < b.id ? -1 : 1)), wrong: string[] = [], pins = pinsOf(map), phone = phoneView(map, schools[0].id), [from, to] = phone.view, lens: (p: Pt) => Pt = small ? ({ x, y }) => ({ x: (x - from) * 0.482, y: y * 0.482 }) : ROOM;
  const shown = small ? schools.filter((p) => p.box[0] >= from && p.box[2] <= to) : schools, goals = shown.slice(0, 3), ways = waysFrom(map, 'home', goals.map((p) => p.id));
  if (small && (!phone.whole || ways[0].some((p) => p.x < from || p.x > to))) wrong.push('the phone cuts the way to the next game');
  const slips: Slip[] = small ? [{ id: 'home', at: 'home', wide: 176, high: 80, close: true }, ...goals.map((p, i) => ({ id: p.id, at: p.id, wide: 200, high: 80, close: !i }))] : [{ id: 'next', at: goals[0].id, wide: 246, high: 58, close: true }, { id: 'home', at: 'home', wide: 150, high: 50, close: true }, ...goals.slice(1).map((p) => ({ id: p.id, at: p.id, wide: 160, high: 48 })), ...schools.slice(3, 6).map((p) => ({ id: p.id, at: p.id, wide: 150, high: 27 }))];
  const view: Box = small ? [0, 30, PHONE_WIDE * 0.482, 934] : [290, 118, 1430, 862], board = { pins, mode, lens, view, slips, ways, rope: small ? 8 : 7 }, done = pinSlips(board), plate = small ? plaqueSpot(board, done, 220, 74) : null;
  const firm = [...map.places.flatMap((p) => [...(p.pitch ? [p.box] : []), ...(p.pennant ? [p.pennant] : [])]), map.kept[0]].map((x) => boxThrough(lens, x)), solid = [...firm, ...[...map.names.filter((n) => n.prints.includes(mode)).flatMap(nameBoxes), ...map.margins.filter((m) => m.prints.includes(mode)).map(marginBox)].map((x) => boxThrough(lens, x))], boxOf = (s: PinnedSlip, i: number): Box => [s.x, s.y, s.x + slips[i].wide, s.y + slips[i].high];
  done.forEach((s, i) => {
    // Own school and next game always hang, if need be over a printed name. Any other slip without room is said in the list of the page; `missing` counts them, the test allows a few.
    const close = slips[i].close, under = close ? firm : solid; if (!s) { if (close) wrong.push(`no slip for ${slips[i].id}`); return; }
    const b = boxOf(s, i), own = boxThrough(lens, map.places.find((p) => p.id === slips[i].at)!.box);
    if (b[0] < view[0] || b[1] < view[1] || b[2] > view[2] + 4 || b[3] > view[3] + 4) wrong.push(`slip ${s.id} out of sight`);
    if (under.some((x) => boxesMeet(x, b)) || ways.some((w) => touches(w.map(lens), b)) || done.some((o, j) => o && j < i && boxesMeet(b, boxOf(o, j)))) wrong.push(`slip ${s.id} covers something`);
    if (s.away > slips[i].high * (close ? FURTHEST * 3 : THREAD) + 1) wrong.push(`slip ${s.id} far from its school`);
    if (s.away > 8 && !s.over && ([...under.filter((x) => !boxesMeet(x, less(own, 2))), ...done.flatMap((o, j) => (o && j !== i ? [boxOf(o, j)] : []))].some((x) => touches(s.thread, less(x, 1))) || ways.some((w) => crosses(w.map(lens), s.thread, own)))) wrong.push(`thread of ${s.id} over something`);
  });
  if (plate && ([...solid, ...done.flatMap((s, i) => (s ? [boxOf(s, i)] : []))].some((x) => boxesMeet(x, less(plate, 1))) || ways.some((w) => touches(w.map(lens), plate)) || done.some((s) => s && touches(s.thread, plate)))) wrong.push('the small title covers something');
  return wrong;
}
/** Whether a way runs across a thread, outside of the school the thread belongs to. */
function crosses(way: readonly Pt[], [q, p]: readonly [Pt, Pt], own: Box): boolean {
  for (let i = 1; i < way.length; i++) { const a = way[i - 1], b = way[i], d = (b.x - a.x) * (p.y - q.y) - (b.y - a.y) * (p.x - q.x); if (!d) continue; const t = ((q.x - a.x) * (p.y - q.y) - (q.y - a.y) * (p.x - q.x)) / d, u = ((q.x - a.x) * (b.y - a.y) - (q.y - a.y) * (b.x - a.x)) / d, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t; if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && !(x > own[0] - 8 && x < own[2] + 8 && y > own[1] - 8 && y < own[3] + 8)) return true; }
  return false;
}
/** How many slips of a full week find no room, and whether one of the two most important is among them. */
export function slipsMissing(map: WallMap, mode: 'room' | 'phone' = 'room'): { all: number; first: number; over: number } {
  const small = mode === 'phone', schools = map.places.filter((p) => p.kind === 'school').sort((a, b) => a.km! - b.km! || (a.id < b.id ? -1 : 1)), [from] = phoneView(map, schools[0].id).view, lens: (p: Pt) => Pt = small ? ({ x, y }) => ({ x: (x - from) * 0.482, y: y * 0.482 }) : ROOM;
  const slips: Slip[] = [{ id: 'next', at: schools[0].id, wide: small ? 200 : 246, high: small ? 80 : 58, close: true }, { id: 'home', at: 'home', wide: small ? 176 : 150, high: small ? 80 : 50, close: true }, ...(small ? [] : schools.slice(1, 3)).map((p) => ({ id: p.id, at: p.id, wide: 160, high: 48 }))], done = pinSlips({ pins: pinsOf(map), mode, lens, view: small ? [0, 30, PHONE_WIDE * 0.482, 934] : [290, 118, 1430, 862], slips, ways: waysFrom(map, 'home', schools.slice(0, small ? 1 : 3).map((p) => p.id)) });
  return { all: done.filter((s) => !s).length, first: done.slice(0, 2).filter((s) => !s).length, over: done.filter((s) => s?.over).length };
}

/** Land and water of a sheet on a lattice of 30 x 20, and how little two such sheets share at best, mirrored ones included: 1 is nothing at all. */
export function waterOf(land: Land): Uint8Array { const out = new Uint8Array(600); for (let i = 0; i < 600; i++) out[i] = land.ground.at((i % 30) * 100 + 50, Math.floor(i / 30) * 100 + 50) < 0 ? 1 : 0; return out; }
export function apart(a: Uint8Array, b: Uint8Array): number {
  let least = 1;
  for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { let both = 0, one = 0; for (let i = 0; i < 600; i++) { const c = i % 30, r = Math.floor(i / 30), j = (fy ? 19 - r : r) * 30 + (fx ? 29 - c : c); both += a[i] & b[j]; one += a[i] | b[j]; } least = Math.min(least, 1 - both / Math.max(1, one)); }
  return least;
}
/** Every sheet calls the waters by the names the world gave them. */
export function bankFaults(word: string, draw = wallMap): string[] {
  const world = schoolWorld(word), { land } = heartOf(world), names = worldNames(world), wrong: string[] = [];
  for (const sheet of SHEETS) {
    const map = draw(world, sheet), waters = map.names.filter((n) => n.look === 'water' && n.prints.includes('room')).map((n) => n.text.de), known = [names.river, names.sea, names.lake, ...names.rivers, ...names.lakes].map((n) => n.de).concat(BASIN_STOCK.map(([de]) => de));
    for (const w of waters) if (!known.includes(w)) wrong.push(`${sheet}: ${w} is unknown to the world`);
    if (land.streams.length && !waters.includes(names.river.de)) wrong.push(`${sheet}: no name on the ${names.river.de}`);
  }
  return wrong;
}

const light = (color: string): number => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string): number => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const real = { sin: Math.sin, cos: Math.cos, atan2: Math.atan2, exp: Math.exp, log: Math.log, pow: Math.pow, hypot: Math.hypot };
/** Another browser: now and then the last digit is a different one. */
function otherBrowser(): void {
  let calls = 0;
  for (const name of Object.keys(real) as (keyof typeof real)[]) (Math as unknown as Record<string, unknown>)[name] = (...args: number[]) => { const value = (real[name] as (...a: number[]) => number)(...args); return calls++ % 5 === 2 ? value * (1 + 2.3e-16) : value; };
}
/** WALL_WORLDS=320 goes through as many words; without it a handful has to do. */
const MANY = Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env['WALL_WORLDS'] ?? 6);

/** Two tests look at the same sheets. */
const kept = new Map<string, WallMap>(), drawn = (word: string, sheet: SheetScale): WallMap => { const key = `${word}/${sheet}`, map = kept.get(key) ?? wallMap(schoolWorld(word), sheet); kept.set(key, map); return map; };

describe('school wall maps', () => {
  afterEach(() => { Object.assign(Math, real); });

  it('covers nothing, cuts no name and leads to every school, on all four sheets', () => {
    for (let i = 1; i <= MANY; i++) { const world = schoolWorld(`b${i}`); for (const sheet of SHEETS) { const map = wallMap(world, sheet); expect([...wallFaults(map), ...slipFaults(map), ...slipFaults(map, 'phone').map((w) => `phone: ${w}`)], `${world.word} ${sheet}`).toEqual([]); } }
  }, 60000 + MANY * 8000);

  it('calls the waters of a world the same on all four sheets', () => {
    let missing = 0; const wrong: string[] = []; for (let i = 1; i <= Math.max(12, MANY / 4); i++) { const f = bankFaults(`c${i}`); missing += f.filter((w) => w.includes('no name on')).length; wrong.push(...f.filter((w) => !w.includes('no name on')).map((w) => `c${i} ${w}`)); }
    expect(wrong).toEqual([]); expect(missing).toBeLessThan(Math.max(12, MANY / 4) * 4 * 0.12);
  }, 60000 + MANY * 4000);

  it('has room for the slips of the week beside their schools', () => {
    let sheets = 0, first = 0, all = 0, over = 0; for (let i = 1; i <= Math.max(6, MANY / 8); i++) for (const sheet of SHEETS) for (const mode of ['room', 'phone'] as const) { const n = slipsMissing(drawn(`d${i}`, sheet), mode); sheets++; first += n.first; all += n.all; over += n.over; }
    expect(first).toBe(0); expect(all / sheets).toBeLessThan(0.25); expect(over / sheets).toBeLessThan(0.1);
  }, 60000 + MANY * 2000);

  it('hangs a pennant at its own school', () => {
    let all = 0, wide = 0, wrong = 0; for (let i = 1; i <= Math.max(6, MANY / 8); i++) for (const sheet of SHEETS) { const hung = drawn(`d${i}`, sheet).places.filter((p) => p.pennant); for (const p of hung) { const own = gapOf(p.box, p.pennant!); all++; if (own > 64) wide++; if (hung.some((o) => o !== p && gapOf(o.box, p.pennant!) <= own)) wrong++; } }
    expect(wide / all).toBeLessThan(0.05); expect(wrong / all).toBeLessThan(0.02);
  }, 60000 + MANY * 2000);

  it('draws no two lands of a kind from one template', () => {
    const kinds = new Map<string, { plan: number; water: Uint8Array }[]>(); for (let i = 1; i <= 150; i++) { const land = makeLand(schoolWorld(`k${i}`).seed, 0); kinds.set(land.kind, [...(kinds.get(land.kind) ?? []), { plan: land.plan, water: waterOf(land) }]); }
    for (const [kind, list] of kinds) { const far = list.flatMap((a, i) => list.slice(i + 1).map((b) => apart(a.water, b.water))).sort((a, b) => a - b); expect(new Set(list.map((l) => l.plan)).size, kind).toBeGreaterThan(2); expect(far[Math.floor(far.length / 2)], kind).toBeGreaterThan(0.45); }
  }, 60000);

  it('lays out the same sheets to the last digit in a browser that counts differently', () => {
    for (const word of ['a1', 'a5', 'a9']) {
      const here = SHEETS.map((sheet) => JSON.stringify(wallMap(schoolWorld(word), sheet)));
      // The district of a word is remembered: two others push it out.
      heartOf(schoolWorld('x1')); heartOf(schoolWorld('x2'));
      otherBrowser();
      const there = SHEETS.map((sheet) => JSON.stringify(wallMap(schoolWorld(word), sheet)));
      Object.assign(Math, real);
      SHEETS.forEach((sheet, i) => expect(there[i] === here[i], `${word} ${sheet}`).toBe(true));
    }
  }, 120000);

  it('says nothing twice at the edge within five years', () => {
    const map = wallMap(schoolWorld('a1'), 'district'), heard = map.margins.map((_, i) => Array.from({ length: 20 }, (_u, term) => remarksFor(map, term)[i]!.de));
    for (const list of heard) expect(new Set(list).size).toBe(20);
    for (let term = 0; term < 20; term++) for (const mode of PRINT_MODES) { const now = remarksFor(map, term).filter((_, i) => map.margins[i].prints.includes(mode)).map((r) => r!.de); expect(new Set(now).size).toBe(now.length); }
  });

  it('prints every name with enough contrast in every season', () => {
    for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) { useSeason(season); for (const look of ['quarter', 'water', 'town', 'note', 'mark', 'range'] as const) for (const on of ['land', 'water'] as const) { if (look === 'water' && on === 'land') continue; const { ink, halo } = nameInk({ look, on }); expect(contrast(dye(ink), dye(halo)), `${season} ${look} on ${on}`).toBeGreaterThan(4.5); } expect(contrast('#7d3324', dye('#f4e8cc')), `${season} state`).toBeGreaterThan(4.5); }
    useSeason('spring');
  });
});
