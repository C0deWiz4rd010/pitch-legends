import { exp } from '../schoolworld/exact';
import { CUP_WORDS, CupRule, PRIZE_WORDS } from '../../data/story-mode/year-words';
import type { SchoolStyle } from '../../data/story-mode/school-words';
import { RIVAL_SCHOOL } from '../../data/story-mode/written-schools';
import type { BothWords } from '../schoolworld/map/sheet';
import { School, SchoolWorld, Tier, schoolOf } from '../schoolworld/world';
import { Rng, clamp } from '../util';
import { hash32 } from '../visual-identity';

export type SeasonPart = 'autumn' | 'winter' | 'spring' | 'summer';
export const PARTS: readonly SeasonPart[] = ['autumn', 'winter', 'spring', 'summer'];
export type StoryStyle = SchoolStyle;
export const US = 'home';

export interface Fixture {
  round: number;
  a: string;
  b: string;
  score?: [number, number];
  /** Who won on penalties. */
  pens?: 'a' | 'b';
  /** Places it is about, for the third round of a knockout: 1 means the final. */
  for?: number;
}

export interface TournamentPlan {
  part: SeasonPart;
  tier: Tier;
  name: BothWords;
  mode: 'group' | 'semis' | 'knockout';
  small: boolean;
  night: boolean;
  /** The school that hosts it; its ground and its weather count. */
  host: string;
  rule: CupRule;
  prize: keyof typeof PRIZE_WORDS;
  teams: string[];
  fixtures: Fixture[];
  round: number;
  /** Points taken or given by the rule, by team. */
  extra: Record<string, number>;
  place?: number;
  /** Points every opponent brings on top: the autumn cup is one we have outgrown, the summer one a mountain. */
  edge: number;
}

/** The others train too: points they gain from one part of the year to the next. */
export const PART_STEP = 1.2;
/** Five of our men are always our best five; the others bring theirs as well. Measured against the real engine. */
export const SMALL_EDGE = 2;
/** What the sides of a step of the ladder are worth. */
export const TIER_STRENGTH: Record<Tier, number> = { 1: 50, 2: 57, 3: 64, 4: 70 };

/** The rival grows with the ladder: wherever we play, his side is one of the best. */
export function strengthOf(school: School, tier: Tier, part: SeasonPart, harder = 0): number {
  const base = school.id === RIVAL_SCHOOL ? TIER_STRENGTH[tier] + 3 : TIER_STRENGTH[school.tier] + school.edge;
  return Math.round(base + PARTS.indexOf(part) * PART_STEP + harder);
}

export const MODES: Record<SeasonPart, { mode: TournamentPlan['mode']; small: boolean; rules: readonly CupRule[] }> = {
  autumn: { mode: 'group', small: false, rules: ['three-goals', 'no-draws', 'fair', 'short-break'] }, winter: { mode: 'semis', small: true, rules: ['pick', 'pick', 'short-break'] },
  spring: { mode: 'group', small: true, rules: ['two-of-three', 'no-draws', 'three-goals'] }, summer: { mode: 'knockout', small: false, rules: ['old-boy', 'short-break'] },
};

export interface CupWishes {
  year: number;
  part: SeasonPart;
  tier: Tier;
  /** Schools met this year, to be drawn last. */
  met: readonly string[];
  /** Whether an old boy exists who could come back. */
  oldBoys: boolean;
  night: boolean;
  /** German names of earlier cups. */
  usedNames: readonly string[];
  /** Schools that won the first meeting. */
  beatUs: readonly string[];
  houseRules: readonly string[];
}

/** Autumn is for feeling how far we have come. On the first step there is nobody we have outgrown yet: the weakest come, on a bad day. */
export const autumnEdge = (tier: Tier, year: number): number => (tier === 1 ? -8 : year > 5 ? -6 : -4);
export const SUMMER_EDGE = 3;

export function drawCup(world: SchoolWorld, rng: Rng, wish: CupWishes): TournamentPlan {
  const { mode, rules } = MODES[wish.part], size = mode === 'knockout' ? 8 : 4, small = MODES[wish.part].small || (wish.part === 'autumn' && wish.houseRules.includes('cramped'));
  const easy = wish.part === 'autumn', high = wish.part === 'summer', from = easy ? Math.max(1, wish.tier - 1) : wish.tier;
  const of = (tier: number): School[] => world.schools.filter((school) => school.tier === tier && school.id !== RIVAL_SCHOOL), owes = (school: School): number => Number(wish.beatUs.includes(school.id));
  const all = rng.shuffle(of(from)), pool = easy ? (wish.tier === 1 ? all.sort((a, b) => a.edge - b.edge) : all.sort((a, b) => owes(b) - owes(a))) : all.sort((a, b) => Number(wish.met.includes(a.id)) - Number(wish.met.includes(b.id)));
  // The rival pays every entry fee, but he does not play for leaves; in spring he sometimes prefers a training camp.
  const rival = !easy && (wish.part !== 'spring' || rng.bool(0.5)), guests = high && wish.tier < 4 ? [rng.pick(of(wish.tier + 1))] : [];
  const old = high && wish.houseRules.includes('old-scores') ? rng.shuffle(world.schools.filter((school) => owes(school) && school.id !== RIVAL_SCHOOL)) : [];
  const others = [...new Set([...old, ...guests, ...pool].map((school) => school.id))].slice(0, size - 1 - (rival ? 1 : 0));
  if (high) rng.shuffle(others);
  const teams = [US, ...others, ...(rival ? [RIVAL_SCHOOL] : [])], host = schoolOf(world, rng.pick(others));
  const words = rng.shuffle(CUP_WORDS[wish.part]), word = words.find((w) => !wish.usedNames.some((used) => used.startsWith(`${w[0]}pokal`))) ?? words[0];
  const first = wish.year === 1, name = first ? { autumn: CUP_WORDS.autumn[0], winter: CUP_WORDS.winter[0], spring: CUP_WORDS.spring[0], summer: CUP_WORDS.summer[0] }[wish.part] : word;
  const usable = rules.filter((rule) => rule !== 'old-boy' || wish.oldBoys);
  const rule = first ? ({ autumn: 'three-goals', winter: 'pick', spring: 'two-of-three', summer: 'short-break' } as const)[wish.part] : rng.pick(usable);
  const plan: TournamentPlan = {
    part: wish.part, tier: wish.tier, name: { de: `${name[0]}pokal ${host.call.de}`, en: `${host.call.en} ${name[1]} Cup` }, mode, small, night: wish.part === 'winter' || wish.night || (wish.part === 'summer' && rng.bool(0.5)), host: host.id, rule,
    prize: wish.part === 'summer' ? 'bricks' : rng.pick(['find', 'bricks', 'mood', 'grow'] as const), teams, fixtures: [], round: 0, extra: {}, edge: high ? SUMMER_EDGE : easy ? autumnEdge(wish.tier, wish.year) : 0,
  };
  if (mode === 'group') {
    // The rival, when he is there, waits until the last round.
    const [x, y, z] = [teams[1], teams[2], teams[3]];
    plan.fixtures = [{ round: 0, a: US, b: x }, { round: 0, a: y, b: z }, { round: 1, a: y, b: US }, { round: 1, a: z, b: x }, { round: 2, a: US, b: z }, { round: 2, a: x, b: y }];
  } else if (mode === 'semis') plan.fixtures = [{ round: 0, a: US, b: teams[1] }, { round: 0, a: teams[2], b: teams[3] }];
  else plan.fixtures = [{ round: 0, a: US, b: teams[1] }, { round: 0, a: teams[2], b: teams[3] }, { round: 0, a: teams[4], b: teams[5] }, { round: 0, a: teams[6], b: teams[7] }];
  return plan;
}

/** Free choice: we meet the side we picked, the other two play each other. */
export function pickOpponent(plan: TournamentPlan, id: string): void {
  const rest = plan.teams.filter((team) => team !== US && team !== id);
  plan.fixtures = [{ round: 0, a: US, b: id }, { round: 0, a: rest[0], b: rest[1] }];
}

export const ownFixture = (plan: TournamentPlan): Fixture | undefined => plan.fixtures.find((f) => f.round === plan.round && !f.score && (f.a === US || f.b === US));

/** Goals of a match nobody watches: two Poisson rolls whose mean follows the difference in strength, as measured on the engine. */
export function quickScore(rng: Rng, a: number, b: number, small: boolean): [number, number] {
  const lean = (a - b) / (small ? 9 : 15), mean = small ? 0.72 : 1.02;
  return [poisson(rng, clamp(mean * exp(lean * 0.72), 0.08, 5)), poisson(rng, clamp(mean * exp(-lean * 0.72), 0.08, 5))];
}

export function poisson(rng: Rng, mean: number): number {
  const limit = exp(-mean);
  let product = rng.next(), count = 0;
  while (product > limit && count < 12) { count++; product *= rng.next(); }
  return count;
}

const wonBy = (f: Fixture): string => { const [x, y] = f.score!; return x > y || (x === y && f.pens === 'a') ? f.a : f.b; };
const lostBy = (f: Fixture): string => (wonBy(f) === f.a ? f.b : f.a);

/** Enters our result, plays the other matches of the round and sets up the next one. */
export function closeRound(plan: TournamentPlan, ours: { goals: number; against: number; pens?: 'won' | 'lost'; reds: number }, strength: (id: string) => number, seed: number): void {
  const own = ownFixture(plan)!, home = own.a === US, decide = plan.mode !== 'group' || plan.rule === 'no-draws';
  own.score = home ? [ours.goals, ours.against] : [ours.against, ours.goals];
  if (ours.goals === ours.against && decide) own.pens = (ours.pens === 'won') === home ? 'a' : 'b';
  if (plan.rule === 'fair' && ours.reds) plan.extra[US] = (plan.extra[US] ?? 0) - ours.reds;
  for (const f of plan.fixtures.filter((x) => x.round === plan.round && !x.score)) {
    const rng = new Rng(hash32(`${seed}|${plan.part}|${plan.round}|${f.a}|${f.b}`));
    f.score = quickScore(rng, strength(f.a), strength(f.b), plan.small);
    if (f.score[0] === f.score[1] && decide) f.pens = rng.bool(0.5) ? 'a' : 'b';
  }
  if (plan.rule === 'three-goals') for (const f of plan.fixtures.filter((x) => x.round === plan.round)) { if (f.score![0] >= 3) plan.extra[f.a] = (plan.extra[f.a] ?? 0) + 1; if (f.score![1] >= 3) plan.extra[f.b] = (plan.extra[f.b] ?? 0) + 1; }
  const done = plan.fixtures.filter((f) => f.round === plan.round);
  plan.round++;
  if (plan.mode === 'semis' && plan.round === 1) plan.fixtures.push({ round: 1, a: wonBy(done[0]), b: wonBy(done[1]), for: 1 }, { round: 1, a: lostBy(done[0]), b: lostBy(done[1]), for: 3 });
  if (plan.mode === 'knockout' && plan.round === 1) plan.fixtures.push({ round: 1, a: wonBy(done[0]), b: wonBy(done[1]) }, { round: 1, a: wonBy(done[2]), b: wonBy(done[3]) }, { round: 1, a: lostBy(done[0]), b: lostBy(done[1]), for: 5 }, { round: 1, a: lostBy(done[2]), b: lostBy(done[3]), for: 5 });
  if (plan.mode === 'knockout' && plan.round === 2) plan.fixtures.push({ round: 2, a: wonBy(done[0]), b: wonBy(done[1]), for: 1 }, { round: 2, a: lostBy(done[0]), b: lostBy(done[1]), for: 3 }, { round: 2, a: wonBy(done[2]), b: wonBy(done[3]), for: 5 }, { round: 2, a: lostBy(done[2]), b: lostBy(done[3]), for: 7 });
  if (!ownFixture(plan)) plan.place = ranking(plan).indexOf(US) + 1;
}

export interface TableRow { id: string; played: number; points: number; goals: number; against: number }

export function table(plan: TournamentPlan): TableRow[] {
  const rows = plan.teams.map((id): TableRow => ({ id, played: 0, points: plan.extra[id] ?? 0, goals: 0, against: 0 }));
  for (const f of plan.fixtures) {
    if (!f.score) continue;
    for (const [id, mine, theirs, side] of [[f.a, f.score[0], f.score[1], 'a'], [f.b, f.score[1], f.score[0], 'b']] as const) {
      const row = rows.find((r) => r.id === id)!;
      row.played++; row.goals += mine; row.against += theirs;
      row.points += mine > theirs ? 3 : mine < theirs ? 0 : f.pens ? (f.pens === side ? 2 : 1) : 1;
    }
  }
  return rows.sort((x, y) => y.points - x.points || y.goals - y.against - (x.goals - x.against) || y.goals - x.goals || plan.teams.indexOf(x.id) - plan.teams.indexOf(y.id));
}

/** All sides from first to last. */
export function ranking(plan: TournamentPlan): string[] {
  if (plan.mode === 'group') return table(plan).map((row) => row.id);
  const last = Math.max(...plan.fixtures.map((f) => f.round)), places = new Map<number, string>();
  for (const f of plan.fixtures) if (f.round === last && f.for && f.score) { places.set(f.for, wonBy(f)); places.set(f.for + 1, lostBy(f)); }
  return [...places.entries()].sort((a, b) => a[0] - b[0]).map(([, id]) => id);
}

/** Points for the year, by place. */
export const YEAR_POINTS: Record<number, readonly number[]> = { 4: [10, 6, 3, 1], 8: [14, 10, 7, 5, 3, 2, 1, 1] };
/** Enough to go up. */
export const POINTS_TO_RISE = 21;
