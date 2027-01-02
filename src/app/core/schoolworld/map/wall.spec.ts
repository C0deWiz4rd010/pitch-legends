import { nameInk } from '../../../features/story/map/print';
import { dye, useSeason } from '../../../features/story/map/ink';
import { Slip, boxThrough, lensOf, pinSlips, pinsOf } from '../../../features/story/map/slips';
import { schoolWorld } from '../world';
import { Box, Pt, boxesMeet, dist, inside } from './shapes';
import type { SheetScale } from './sheet';
import { PRINT_MODES, WALL_FRAME, WALL_H, WALL_W, WallMap } from './wall';
import { remarksFor, wallMap } from './wall-maps';
import { nameWidth } from './wall-names';
import { leaves, touches, waysFrom } from './ways';

const SHEETS: readonly SheetScale[] = ['district', 'city', 'region', 'country'], ROOM = lensOf([{ x: 262, y: 92 }, { x: 1454, y: 84 }, { x: 1458, y: 890 }, { x: 258, y: 884 }]), HAND = lensOf([{ x: 0, y: 0 }, { x: 1446, y: 0 }, { x: 1446, y: 964 }, { x: 0, y: 964 }]);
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
    if (edge(n.box)) wrong.push(`name ${n.text.de} off the sheet`);
    if (!phone && n.box[2] - n.box[0] < long) wrong.push(`name ${n.text.de} cut`);
    if (n.size < (phone ? 54 : 26)) wrong.push(`name ${n.text.de} too small`);
    for (const s of solid) if (!(phone && s.id.startsWith('mark')) && boxesMeet(less(n.box, 1), less(s.box, 1))) wrong.push(`name ${n.text.de} on ${s.id}`);
    for (const o of names) if (o !== n && o.prints.some((p) => n.prints.includes(p)) && boxesMeet(n.box, o.box)) wrong.push(`name ${n.text.de} on ${o.text.de}`);
    if (!phone) for (const r of map.roads) if (r.look !== 'ferry' && r.look !== 'border' && r.look !== 'cable' && r.look !== 'path' && r.look !== 'lane' && r.look !== 'stream' && touches(r.line, less(n.box, 3))) wrong.push(`name ${n.text.de} on a ${r.look}`);
  }
  for (const m of map.margins) { const b: Box = [m.x - m.wide / 2, m.y - m.size * 0.8, m.x + m.wide / 2, m.y + m.size * 0.2]; if (edge(b) || solid.some((s) => boxesMeet(b, s.box)) || names.some((n) => n.prints.some((p) => m.prints.includes(p)) && boxesMeet(b, n.box))) wrong.push(`remark about ${m.about} is not free`); }
  const plaque = map.plaque; if (edge(plaque) || places.some((p) => boxesMeet(p.box, plaque)) || names.some((n) => n.prints.includes('phone') && boxesMeet(n.box, plaque))) wrong.push('plaque is not free');
  const home = places.find((p) => p.id === 'home')!, seen = (b: Box): boolean => b[0] >= map.phone[0] && b[2] <= map.phone[1];
  if (![home.box, home.pennant!, plaque, ...names.filter((n) => n.prints.includes('phone')).map((n) => n.box)].every(seen)) wrong.push('the phone does not show the own school, the plaque and its names');
  if (net.edges.some((e) => dist(e.line[0], net.nodes[e.a]) > 1 || dist(e.line[e.line.length - 1], net.nodes[e.b]) > 1)) wrong.push('net torn');
  const others = places.filter((p) => p.id !== 'home'), ways = others.map((p) => waysFrom(map, 'home', [p.id])[0]);
  ways.forEach((way, i) => {
    if (way.length < 2) { wrong.push(`no way to ${others[i].id}`); return; }
    if (leaves(way)) wrong.push(`way to ${others[i].id} leaves the sheet`);
    for (const s of [...places.filter((p) => p.pitch).map((p) => ({ id: `pitch of ${p.id}`, box: p.pitch! })), ...places.filter((p) => p !== others[i] && p.id !== 'home'), ...pennants, ...marks]) if (touches(way, less(s.box, 4))) wrong.push(`way to ${others[i].id} over ${s.id}`);
    for (const n of names) if (!n.prints.includes('phone') && touches(way, less(n.box, 8))) wrong.push(`way to ${others[i].id} over ${n.text.de}`);
  });
  return wrong;
}

/** A full week on the home screen: own school, the next game, two other ways, three known schools. On the phone short words and only what it shows at first. */
export function slipFaults(map: WallMap, mode: 'room' | 'phone' = 'room'): string[] {
  const small = mode === 'phone', schools = map.places.filter((p) => p.kind === 'school' && (!small || (p.box[0] >= map.phone[0] && p.box[2] <= map.phone[1]))).sort((a, b) => a.km! - b.km! || (a.id < b.id ? -1 : 1)), goals = schools.slice(0, 3), wrong: string[] = [], pins = pinsOf(map), ways = waysFrom(map, 'home', goals.map((p) => p.id));
  const slips: Slip[] = small ? [{ id: 'home', at: 'home', wide: 176, high: 80 }, ...goals.map((p) => ({ id: p.id, at: p.id, wide: 200, high: 80 }))] : [{ id: 'next', at: goals[0].id, wide: 246, high: 58 }, { id: 'home', at: 'home', wide: 150, high: 50 }, ...goals.slice(1).map((p) => ({ id: p.id, at: p.id, wide: 160, high: 48 })), ...schools.slice(3, 6).map((p) => ({ id: p.id, at: p.id, wide: 150, high: 27 }))];
  const view: Box = small ? [map.phone[0] * 0.482, 30, map.phone[1] * 0.482, 934] : [290, 118, 1430, 862], lens = small ? HAND : ROOM, done = pinSlips({ pins, mode, lens, view, slips, ways, rope: small ? 8 : 7 });
  done.forEach((s, i) => {
    // A phone may be too full for the third and fourth slip, the page then lists them. The own school and the next game always hang.
    if (!s) { if (!small || i < 2) wrong.push(`no spot for slip ${slips[i].id}`); return; }
    const b: Box = [s.x, s.y, s.x + slips[i].wide, s.y + slips[i].high], solid = [...map.places.filter((p) => p.pitch).map((p) => p.box), ...map.places.flatMap((p) => (p.pennant ? [p.pennant] : [])), ...map.names.filter((n) => n.prints.includes(mode)).map((n) => n.box), map.kept[0], ...(small ? [map.plaque] : [])].map((x) => boxThrough(lens, x));
    if (b[0] < view[0] || b[1] < view[1] || b[2] > view[2] + 4 || b[3] > view[3] + 4) wrong.push(`slip ${s.id} out of sight`);
    if (solid.some((x) => boxesMeet(x, b)) || ways.some((w) => touches(w.map(lens), b)) || done.some((o, j) => o && j < i && boxesMeet(b, [o.x, o.y, o.x + slips[j].wide, o.y + slips[j].high]))) wrong.push(`slip ${s.id} covers something`);
  });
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

describe('school wall maps', () => {
  afterEach(() => { Object.assign(Math, real); });

  it('covers nothing, cuts no name and leads to every school, on all four sheets', () => {
    for (let i = 1; i <= MANY; i++) { const world = schoolWorld(`b${i}`); for (const sheet of SHEETS) { const map = wallMap(world, sheet); expect([...wallFaults(map), ...slipFaults(map), ...slipFaults(map, 'phone').map((w) => `phone: ${w}`)], `${world.word} ${sheet}`).toEqual([]); } }
  }, 60000 + MANY * 8000);

  it('lays out the same sheets to the last digit in a browser that counts differently', () => {
    for (const word of ['a1', 'a5', 'a9']) {
      const here = SHEETS.map((sheet) => JSON.stringify(wallMap(schoolWorld(word), sheet)));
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
