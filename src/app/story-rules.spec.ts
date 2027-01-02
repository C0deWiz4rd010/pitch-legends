import { describe, expect, it } from 'vitest';
import { BUILDINGS, FINDS, TRADE_PRICE, buildingOf } from './data/story-mode/finds';
import { HOUSE_RULES } from './data/story-mode/year-words';
import { RIVAL_SCHOOL } from './data/story-mode/written-schools';
import { PROMISES } from './data/story-mode/promises';
import type { StopKind } from './data/story-mode/year-words';
import { schoolOf, schoolWorld } from './core/schoolworld/world';
import { beatUsFirst, factNames, firstMeeting, holds, speakersHere } from './core/story/cast';
import { Action, act, barred, cupStrength, detention, endingOf, harder, lastChance, leaver, lineupFor, playable, startStory, testStrength, waysOf } from './core/story/engine';
import { STYLES, STYLE_PLAN, bonuses, factsOf, kickoff, ourTeam, theirTeam } from './core/story/match';
import { builtFor, findsMax, nextStep, stylesOf } from './core/story/rules';
import { SCENES } from './data/story-mode/scenes';
import { byId, storyId } from './core/story/squad';
import { MODES, PARTS, SUMMER_EDGE, TIER_STRENGTH, US, autumnEdge, closeRound, drawCup, table } from './core/story/year';
import { playUntil } from './core/story/story-bot';
import type { MatchFacts, StoryMatch, StoryState } from './models/story-mode.model';
import { Rng } from './core/util';
import { Cond } from './core/rpg/conditions';
import { defaultTactics } from './models/tactics.model';

/** One small test for every rule of the school year, each with the number that stands on the page. A rule that is changed by accident turns one of these red. */
const WORD = 'KRAN-KREIDE-07', world = schoolWorld(WORD), ONE = world.schools.find((school) => school.tier === 1 && !school.written)!.id;
const start = (): StoryState => {
  const s = startStory(world, { word: WORD, firstName: 'Jonte', lastName: 'Brandt', archetype: 'finisher', onlyFootball: true, run: 1, now: 'x' });
  s.waiting = [];
  for (const p of s.players) { p.fitness = 60; p.morale = 56; }
  return s;
};
/** A term that begins with this stop and has one more behind it. */
function at(s: StoryState, kind: StopKind, school?: string): StoryState {
  s.term = { at: null, done: [], stops: [{ id: 'x', layer: 0, kind, place: 'park', to: ['y'], ...(school ? { school } : {}) }, { id: 'y', layer: 1, kind: 'rest', place: 'park', to: [] }] };
  return s;
}
const go = (s: StoryState, kind: StopKind, school?: string): StoryState => act(world, at(s, kind, school), { do: 'go', stop: 'x' });
const mean = (s: StoryState, key: 'fitness' | 'morale'): number => s.players.reduce((sum, p) => sum + p[key], 0) / s.players.length;
const facts = (goals: number, against: number, more: Partial<MatchFacts> = {}): MatchFacts => ({ goals, against, scorers: [], assists: [], started: ['hero', 'piet'], played: ['hero', 'piet'], reds: [], theirReds: 0, missedPenalties: 0, ownGoals: 0, cleanSheet: !against, heroSaved: 0, best: null, injured: [], ending: {}, ...more });
const a = (more: Partial<StoryMatch> = {}): StoryMatch => ({ id: 'm', kind: 'friendly', schoolId: ONE, small: false, home: true, weather: 'clear', night: false, derby: false, knockout: false, strength: 50, ...more });
const play = (s: StoryState, match: StoryMatch, result: MatchFacts): StoryState => { s.waiting = [{ is: 'match', match }]; return act(world, s, { do: 'played', facts: result }); };
/** In the middle of the autumn cup, first match waiting. */
function cup(change: (s: StoryState) => void = () => undefined, part: StoryState['part'] = 'autumn'): StoryState {
  const s = start();
  s.part = part;
  change(s);
  if (part !== 'autumn') s.tournament = drawCup(world, new Rng(5), { year: 1, part, tier: 1, met: [], oldBoys: false, night: false, usedNames: [], beatUs: [], houseRules: s.rules });
  s.term = { at: 'z', done: ['z'], stops: [{ id: 'z', layer: 0, kind: 'rest', place: 'park', to: [] }] };
  return until(act(world, s, { do: 'onlyFootball', on: true }) && act(world, { ...s, waiting: [{ is: 'standings' }] }, { do: 'next' }), 'draw');
}
/** Answers what is asked with the first answer until this kind is waiting. */
function until(s: StoryState, is: StoryState['waiting'][number]['is']): StoryState {
  for (let guard = 0; guard < 40 && s.waiting[0]?.is !== is; guard++) {
    const first = s.waiting[0], move: Action = first.is === 'scene' && first.picked === undefined && SCENES.find((x) => x.id === first.scene)!.choices ? { do: 'choose', index: 0 } : first.is === 'rule' ? { do: 'rule', rule: first.offer[0] } : first.is === 'sky' ? { do: 'sky', weather: first.offer[0] } : first.is === 'opponent' ? { do: 'opponent', school: first.offer[0] } : first.is === 'lesson' ? { do: 'lesson', lesson: first.offer[0] } : first.is === 'finds' ? { do: 'take', find: null } : first.is === 'build' ? { do: 'build', building: null } : { do: 'next' };
    const next = act(world, s, move);
    if (next === s) throw new Error(`stands still at ${first.is}`);
    s = next;
  }
  return s;
}
const waitingMatch = (s: StoryState): StoryMatch => { const first = until(s, 'match').waiting[0]; if (first.is !== 'match') throw new Error('no match'); return first.match; };

describe('a stop on the way', () => {
  it('rest brings 22 strength and 3 mood, and makes the tournament one harder', () => {
    const s = go(start(), 'rest');
    expect(mean(s, 'fitness')).toBe(60 + 2 + 22);
    expect(mean(s, 'morale')).toBe(56 + 3);
    expect(s.idle).toBe(1);
    const other = s.tournament!.teams.find((id) => id !== US)!;
    expect(cupStrength(world, s, other) - cupStrength(world, { ...s, idle: 0 }, other)).toBe(1);
    // Friendlies and the cage do not care.
    expect(testStrength(s, schoolOf(world, other), false)).toBe(testStrength({ ...s, idle: 0 }, schoolOf(world, other), false));
  });

  it('studying brings 14 marks less the 5 every step costs, and 2 mood go', () => {
    const s = go(start(), 'study');
    expect(s.marks).toBe(60 - 5 + 14);
    expect(mean(s, 'morale')).toBe(54);
  });

  it('training costs 14 strength and makes the chosen line better, not another one', () => {
    for (const group of ['GK', 'DEF', 'MID', 'ATT'] as const) {
      const before = go(start(), 'training'), after = act(world, before, { do: 'drill', group });
      expect(mean(before, 'fitness')).toBe(60 + 2 - 14);
      const key = { GK: 'goalkeeping', DEF: 'defending', MID: 'passing', ATT: 'shooting' }[group] as 'passing', gain = (line: string): number => { const men = before.players.filter((p) => p.positionGroup === line); return men.reduce((sum, p) => sum + byId(after.players, storyId(p))!.attributes[key] - p.attributes[key], 0) / men.length; };
      for (const other of ['GK', 'DEF', 'MID', 'ATT']) if (other !== group) expect(gain(group), `${group} over ${other}`).toBeGreaterThan(gain(other) + 0.8);
    }
  });

  it('the workshop brings 2 bricks for 10 strength, lost property costs 8 marks, a newcomer 4', () => {
    const shop = go(start(), 'workshop');
    expect(shop.bricks).toBe(2);
    expect(mean(shop, 'fitness')).toBe(60 + 2 - 10);
    expect(go(start(), 'lost').marks).toBe(60 - 5 - 8);
    expect(go(start(), 'newcomer').marks).toBe(60 - 5 - 4);
  });

  it('a newcomer joins when he is welcome, and only then', () => {
    const s = go(start(), 'newcomer'), item = s.waiting[0];
    if (item.is !== 'newcomer') throw new Error(item.is);
    const yes = act(world, s, { do: 'welcome', yes: true }), no = act(world, s, { do: 'welcome', yes: false });
    expect(yes.players).toHaveLength(s.players.length + 1);
    expect(yes.players.at(-1)!.id).toBe(item.player.id);
    expect(yes.trust[item.player.id]).toBe(50);
    expect(no.players).toHaveLength(s.players.length);
  });
});

describe('a match', () => {
  it('won lifts the mood by 6 in a tournament and by 4 in a friendly, three goals more by 9 and 5', () => {
    const lift = (kind: StoryMatch['kind'], goals: number, against: number): number => { const s = play(cup(), a({ kind }), facts(goals, against)), item = s.waiting[0]; return item.is === 'report' ? (item.changes.find((c) => c.what === 'mood')?.by ?? 0) : NaN; };
    expect([lift('tournament', 1, 0), lift('tournament', 3, 0), lift('friendly', 1, 0), lift('friendly', 3, 0)]).toEqual([6, 9, 4, 5]);
    expect([lift('tournament', 0, 1), lift('tournament', 0, 3), lift('friendly', 0, 1)]).toEqual([-5, -8, -3]);
    expect(lift('friendly', 1, 1)).toBe(0);
  });

  it('won on penalties counts as won, lost on penalties as lost', () => {
    const won = play(cup(), a({ kind: 'tournament', knockout: true }), facts(1, 1, { shootout: 'won' })), lost = play(cup(), a({ kind: 'tournament', knockout: true }), facts(1, 1, { shootout: 'lost' }));
    expect(won.records.at(-1)).toMatchObject({ won: true, drawn: false });
    expect(lost.records.at(-1)).toMatchObject({ won: false, drawn: false });
    expect(won.beaten[ONE]).toBe(1);
    expect(lost.beaten[ONE]).toBeUndefined();
  });

  it('with a red card in a tournament suspends for one match; in a friendly it does not', () => {
    const red = play(cup(), a({ kind: 'tournament' }), facts(1, 0, { reds: ['kaan'] }));
    expect([red.out['kaan'], red.why['kaan']]).toEqual([1, 'red']);
    expect(barred(red, a({ kind: 'tournament' })).has('kaan')).toBe(true);
    expect(play(red, a({ kind: 'tournament' }), facts(1, 0)).out['kaan']).toBeUndefined();
    expect(play(start(), a(), facts(1, 0, { reds: ['kaan'] })).out['kaan']).toBeUndefined();
  });

  it('puts an injured man out for the number of matches that is said', () => {
    const hurt = play(start(), a(), facts(1, 0, { injured: [{ id: 'kaan', rounds: 2 }] }));
    expect([hurt.out['kaan'], hurt.why['kaan']]).toEqual([2, 'hurt']);
    expect(play(hurt, a(), facts(1, 0)).out['kaan']).toBe(1);
  });

  it('sends eleven men even when so many are out that somebody with a bandage has to play', () => {
    const s = start();
    for (const p of s.players.slice(1, 8)) s.out[storyId(p)] = 2;
    const lineup = lineupFor(s, a()), team = ourTeam(s, a(), lineup);
    expect(lineup).toHaveLength(11);
    expect(new Set(team.formation.slots.map((slot) => slot.playerId)).size).toBe(11);
    expect(team.formation.slots.every((slot) => team.players.some((p) => p.id === slot.playerId))).toBe(true);
  });
});

describe('low marks', () => {
  it('under 40 keep the best outfield man in detention for one match, and not at 40', () => {
    const best = (s: StoryState): string => storyId([...s.players].filter((p) => p.positionGroup !== 'GK' && storyId(p) !== 'hero').sort((x, y) => y.overall - x.overall || (x.id < y.id ? -1 : 1))[0]);
    const low = start(), fine = start();
    low.marks = 39; fine.marks = 40;
    expect(detention(low)).toBe(best(low));
    expect(detention(fine)).toBeNull();
    const s = cup((x) => { x.marks = 39; });
    expect([s.out[best(s)], s.why[best(s)]]).toEqual([1, 'detention']);
  });
});

describe('a promise', () => {
  const owe = (id: string, have = 0): StoryState => { const s = cup(), spec = PROMISES.find((p) => p.id === id)!; s.promises = [{ id, to: spec.to, year: 1, part: 'autumn', need: spec.need, have, until: { year: 1, part: spec.until === 'year' ? 'summer' : 'autumn' }, state: 'open' }]; return s; };
  it('to let a man start twice is kept at the second start and not before, and brings 14 trust', () => {
    const match = a({ kind: 'tournament' }), one = play(owe('kaan-starts'), match, facts(1, 0, { started: ['kaan'], played: ['kaan'] }));
    expect(one.promises[0]).toMatchObject({ state: 'open', have: 1 });
    const two = play(one, match, facts(1, 0, { started: ['kaan'], played: ['kaan'] }));
    expect(two.promises[0].state).toBe('kept');
    expect(two.trust['kaan']).toBe(64);
    // Coming on is not starting, and a friendly is not a tournament.
    expect(play(owe('kaan-starts'), match, facts(1, 0, { started: ['hero'], played: ['hero', 'kaan'] })).promises[0].have).toBe(0);
    expect(play(owe('kaan-starts'), a(), facts(1, 0, { started: ['kaan'], played: ['kaan'] })).promises[0].have).toBe(0);
  });

  it('that runs out costs 16 trust', () => {
    let s = owe('kaan-starts');
    for (let round = 0; round < 3; round++) s = act(world, until(s, 'match'), { do: 'played', facts: facts(0, 1) });
    s = until(s, 'prize');
    expect(s.promises[0].state).toBe('broken');
    expect(s.trust['kaan']).toBe(34);
  });
});

describe('a gamble', () => {
  it('comes off as often as the odds say', () => {
    const scene = SCENES.find((x) => x.choices?.some((c) => c.risk))!, index = scene.choices!.findIndex((c) => c.risk), odds = scene.choices![index].risk!.odds;
    let good = 0;
    for (let step = 0; step < 1000; step++) { const s = start(); s.step = step; s.waiting = [{ is: 'scene', scene: scene.id, cast: ['ole', 'arne', 'emil'] }]; const item = act(world, s, { do: 'choose', index }).waiting[0]; if (item.is === 'scene' && item.luck) good++; }
    expect(Math.abs(good / 10 - odds)).toBeLessThan(5);
  });
  it('is never an even one, so that a turned-round rule would show', () => { for (const scene of SCENES) for (const c of scene.choices ?? []) if (c.risk) expect(Math.abs(c.risk.odds - 50), scene.id).toBeGreaterThanOrEqual(5); });
});

describe('a find', () => {
  const having = (...finds: string[]): StoryState => { const s = start(); s.finds = finds; return s; };
  it('weathercock: asks for the weather before an outdoor tournament, and it stays for all its matches', () => {
    const s = cup((x) => { x.finds = ['weathercock']; });
    const asked = act(world, { ...s, waiting: [{ is: 'sky', offer: ['clear', 'rain', 'storm'] }] }, { do: 'sky', weather: 'storm' });
    expect(asked.sky).toBe('storm');
    expect(waitingMatch(asked).weather).toBe('storm');
    const fresh = having('weathercock');
    fresh.term = { at: 'z', done: ['z'], stops: [{ id: 'z', layer: 0, kind: 'rest', place: 'park', to: [] }] };
    const open = until(act(world, { ...fresh, waiting: [{ is: 'standings' }] }, { do: 'next' }), 'sky');
    expect(waitingMatch(act(world, open, { do: 'sky', weather: 'rain' })).weather).toBe('rain');
    expect(act(world, open, { do: 'sky', weather: 'snow' })).toBe(open);
  });

  it('coin: offers every special rule of this part of the year, and the chosen one counts', () => {
    const s = having('coin');
    s.term = { at: 'z', done: ['z'], stops: [{ id: 'z', layer: 0, kind: 'rest', place: 'park', to: [] }] };
    const asked = until(act(world, { ...s, waiting: [{ is: 'standings' }] }, { do: 'next' }), 'rule'), item = asked.waiting[0];
    expect(item.is === 'rule' ? [...item.offer].sort() : []).toEqual(['fair', 'no-draws', 'short-break', 'three-goals']);
    expect(act(world, asked, { do: 'rule', rule: 'no-draws' }).tournament!.rule).toBe('no-draws');
    expect(act(world, asked, { do: 'rule', rule: 'pick' })).toBe(asked);
  });

  it('whistle: one lost tournament match a year can be played again, a won one and a given-away one cannot', () => {
    const s = cup((x) => { x.finds = ['whistle']; }), match = waitingMatch(s), lost = act(world, until(s, 'match'), { do: 'played', facts: facts(0, 2, { ending: { hero: 31 } }) });
    expect(lost.waiting[0].is).toBe('again');
    expect(lost.records).toHaveLength(0);
    const again = act(world, lost, { do: 'again', yes: true });
    expect(waitingMatch(again).id).toBe(`${match.id}-again`);
    expect(Math.round(byId(again.players, 'hero')!.fitness)).toBe(31);
    expect(kickoff(world, again, waitingMatch(again), lineupFor(again, waitingMatch(again))).seed).not.toBe(kickoff(world, s, match, lineupFor(s, match)).seed);
    const twice = act(world, again, { do: 'played', facts: facts(0, 1) });
    expect(twice.waiting[0].is).toBe('report');
    expect(twice.records).toHaveLength(1);
    // Once a year: the next defeat stands.
    expect(act(world, until(act(world, twice, { do: 'next' }), 'match'), { do: 'played', facts: facts(0, 1) }).waiting[0].is).toBe('report');
    expect(act(world, lost, { do: 'again', yes: false }).records[0]).toMatchObject({ goals: 0, against: 2 });
    expect(act(world, until(s, 'match'), { do: 'played', facts: facts(2, 0) }).waiting[0].is).toBe('report');
    expect(act(world, until(s, 'match'), { do: 'played', facts: facts(0, 3, { forfeit: true }) }).waiting[0].is).toBe('report');
  });

  it('skeleton: nobody sits in detention, whatever the marks say', () => {
    const s = cup((x) => { x.marks = 10; x.finds = ['skeleton']; });
    expect(s.out).toEqual({});
  });

  it('compass: a second line trains along', () => {
    const plain = act(world, go(start(), 'training'), { do: 'drill', group: 'DEF' }), two = act(world, go(having('compass'), 'training'), { do: 'drill', group: 'DEF' });
    const passing = (s: StoryState): number => s.players.filter((p) => p.positionGroup === 'MID').reduce((sum, p) => sum + p.attributes.passing, 0);
    expect(passing(two) - passing(plain)).toBeGreaterThanOrEqual(3);
  });

  it('map: every stop of the next row is open, without it only those the line leads to', () => {
    const s = start(), ids = (x: StoryState): string[] => waysOf(x).map((stop) => stop.id);
    s.term!.at = s.term!.stops[0].id;
    expect(ids(s)).toHaveLength(2);
    expect(ids({ ...s, finds: ['map'] })).toEqual(s.term!.stops.filter((stop) => stop.layer === 1).map((stop) => stop.id));
    const other = s.term!.stops.find((stop) => stop.layer === 1 && !ids(s).includes(stop.id))!;
    expect(act(world, s, { do: 'go', stop: other.id })).toBe(s);
    expect(act(world, { ...s, finds: ['map'] }, { do: 'go', stop: other.id }).term!.at).toBe(other.id);
  });

  it('magnet: four to choose from, and one even after a defeat in the cage', () => {
    const offer = (s: StoryState): number => { const item = s.waiting.find((w) => w.is === 'finds'); return item?.is === 'finds' ? item.offer.length : 0; };
    expect([offer(go(start(), 'lost')), offer(go(having('magnet'), 'lost'))]).toEqual([3, 4]);
    const cage = a({ kind: 'cage', small: true, knockout: true });
    expect([offer(play(start(), cage, facts(0, 1))), offer(play(having('magnet'), cage, facts(0, 1))), offer(play(start(), cage, facts(1, 0)))]).toEqual([0, 4, 3]);
  });

  it('timetable: twice the strength between two matches; glucose: 10 before each; broom: no suspension, one match less for the injured', () => {
    const after = (...finds: string[]): number => { const s = cup((x) => { x.finds = finds; for (const p of x.players) p.fitness = 20; }); return mean(act(world, until(s, 'match'), { do: 'played', facts: facts(1, 0, { played: [], started: [] }) }), 'fitness'); };
    const plain = after(), short = start().tournament!.rule === 'short-break' ? 12 : 24;
    expect(after('timetable') - plain).toBe(short);
    const before = (...finds: string[]): number => mean(until(cup((x) => { x.finds = finds; for (const p of x.players) p.fitness = 20; }), 'match'), 'fitness');
    expect(before('sugar') - before()).toBe(10);
    const swept = play(cup((x) => { x.finds = ['broom']; }), a({ kind: 'tournament' }), facts(1, 0, { reds: ['kaan'], injured: [{ id: 'momo', rounds: 2 }] }));
    expect([swept.out['kaan'], swept.out['momo']]).toEqual([undefined, 1]);
  });

  it('mat, dictionary, radio, toolbox, chalk, fuse do what they say', () => {
    const mat = go(having('mat'), 'rest');
    expect([mean(mat, 'fitness'), mat.idle]).toEqual([60 + 2 + 22 + 8, 0]);
    const book = go(having('dictionary'), 'study');
    expect([book.marks, mean(book, 'fitness')]).toEqual([60 - 5 + 14 + 4, 60 + 2 + 10]);
    const drop = (s: StoryState): number => { const item = s.waiting[0]; return item.is === 'report' ? item.changes.find((c) => c.what === 'mood')!.by! : NaN; }, cage = a({ kind: 'cage', small: true, knockout: true });
    expect([drop(play(start(), cage, facts(0, 1))), drop(play(having('radio'), cage, facts(0, 1)))]).toEqual([-9, -4]);
    expect(go(having('toolbox'), 'workshop').bricks).toBe(3);
    expect(nextStep(having('toolbox'), buildingOf('gym')!)!.price).toBe(5);
    expect([stylesOf(start()).length, stylesOf(having('chalk')).length]).toEqual([2, 6]);
    const s = having('fuse');
    expect(go(s, 'friendly', ONE).waiting[0]).toMatchObject({ is: 'match', match: { night: true } });
  });

  it('pairs: the one brings about what the other needs, whenever you want it', () => {
    const when = (id: string): (number | undefined)[] => bonuses(having(id)).flatMap((b) => b.effects).map((e) => e.when);
    expect(FINDS.filter((f) => f.with).map((f) => [f.id, f.with])).toEqual([['raincoats', 'weathercock'], ['lamp', 'fuse']]);
    expect([when('raincoats'), when('lamp')]).toEqual([[Cond.rain, Cond.rain], [Cond.night, Cond.night, Cond.night]]);
    for (const finds of [['lamp'], ['lamp', 'fuse']]) expect(waitingMatch(cup((s) => { s.finds = finds; })).night).toBe(finds.length === 2);
  });

  it('either reaches the match or bends a rule, and no two are the same', () => {
    for (const find of FINDS) expect(find.effects.length + Object.keys(find.rule ?? {}).length, find.id).toBeGreaterThan(0);
    expect(new Set(FINDS.map((f) => f.id)).size).toBe(FINDS.length);
  });
});

describe('a building', () => {
  const build = (s: StoryState, id: string): StoryState => act(world, { ...s, waiting: [{ is: 'build' }] }, { do: 'build', building: id });
  it('costs its bricks, can be built on once, and then no more', () => {
    for (const b of BUILDINGS) {
      const s = start(); s.bricks = b.price + b.more.price;
      const one = build(s, b.id), two = build(one, b.id);
      expect([one.bricks, two.bricks], b.id).toEqual([b.more.price, 0]);
      expect(two.built).toEqual([b.id, `${b.id}+`]);
      two.bricks = 99;
      const again = { ...two, waiting: [{ is: 'build' as const }] };
      expect(act(world, again, { do: 'build', building: b.id })).toBe(again);
      const poor = { ...s, bricks: b.price - 1, waiting: [{ is: 'build' as const }] };
      expect(act(world, poor, { do: 'build', building: b.id })).toBe(poor);
    }
  });

  it('does what stands on its card, on both steps', () => {
    const steps = (id: 'pitch' | 'gym' | 'library' | 'canteen' | 'lights' | 'stand'): number[] => [[], [id], [id, `${id}+`]].map((built) => builtFor({ built }, id));
    expect({ pitch: steps('pitch'), gym: steps('gym'), library: steps('library'), canteen: steps('canteen'), lights: steps('lights'), stand: steps('stand') }).toEqual({ pitch: [1, 1.25, 1.4], gym: [1, 1.2, 1.35], library: [1, 0.5, 0.25], canteen: [0, 6, 10], lights: [0, 6, 10], stand: [0, 2, 4] });
    expect(go({ ...start(), built: ['library'] }, 'event').marks).toBe(60 - 2);
    const won = play(cup((x) => { x.built = ['stand', 'stand+']; }), a({ kind: 'tournament' }), facts(1, 0)).waiting[0];
    expect(won.is === 'report' && won.changes[0]).toMatchObject({ what: 'mood', by: 10 });
  });

  it('canteen, gym, pitch and floodlights reach the men', () => {
    const between = (...built: string[]): number => mean(act(world, until(cup((x) => { x.built = built; x.tournament!.rule = 'fair'; for (const p of x.players) p.fitness = 20; }), 'match'), { do: 'played', facts: facts(1, 0, { played: [], started: [] }) }), 'fitness');
    expect([between('canteen') - between(), between('canteen', 'canteen+') - between()]).toEqual([6, 10]);
    // Chance rounds what a man learns up or down, so it takes a few matches to see a fifth more.
    const learnt = (built: string[], step: (s: StoryState) => StoryState): number => { let sum = 0; for (let i = 0; i < 40; i++) { const s = start(); s.built = built; s.step = i * 7; const next = step(s); sum += next.players.reduce((all, p) => all + p.attributes.passing + p.attributes.shooting + p.attributes.defending, 0); } return sum; };
    const match = (s: StoryState): StoryState => play(s, a(), facts(1, 0, { played: s.players.map(storyId) })), training = (s: StoryState): StoryState => act(world, go(s, 'training'), { do: 'drill', group: 'MID' }), none = (s: StoryState): StoryState => s;
    for (const [id, by, step] of [['gym', 1.35, match], ['pitch', 1.4, training]] as const) { const base = learnt([], none), ratio = (learnt([id, `${id}+`], step) - base) / (learnt([], step) - base); expect(Math.abs(ratio - by), `${id} ${ratio}`).toBeLessThan(0.1); }
    const summer = (built: string[]): number => { const s = start(); s.part = 'summer'; s.built = built; return byId(act(world, { ...s, waiting: [{ is: 'yearEnd', up: false, served: false }] }, { do: 'next' }).players, 'hero')!.morale; };
    expect([summer(['lights']) - summer([]), summer(['lights', 'lights+']) - summer([])]).toEqual([6, 10]);
  });

  it('bricks that are left over buy a find for 3, again and again', () => {
    const s = start(); s.bricks = 2 * TRADE_PRICE;
    const one = build(s, 'trade');
    expect(one.bricks).toBe(TRADE_PRICE);
    expect(one.waiting[0].is).toBe('finds');
    expect(build({ ...one, waiting: [] }, 'trade').bricks).toBe(0);
  });
});

describe('the ladder', () => {
  const wish = (part: StoryState['part'], tier: 1 | 2 | 3 | 4, beatUs: string[] = [], houseRules: string[] = []) => ({ year: 2, part, tier, met: [], oldBoys: false, night: false, usedNames: [], beatUs, houseRules });
  it('autumn is played against schools we have left behind, without the rival, and those we owe something come first', () => {
    for (let seed = 0; seed < 40; seed++) for (const tier of [2, 3, 4] as const) {
      const owed = world.schools.filter((s) => s.tier === tier - 1 && s.id !== RIVAL_SCHOOL).slice(0, 2).map((s) => s.id), plan = drawCup(world, new Rng(seed), wish('autumn', tier, owed)), others = plan.teams.filter((id) => id !== US);
      expect(others.every((id) => schoolOf(world, id).tier === tier - 1)).toBe(true);
      expect(others).not.toContain(RIVAL_SCHOOL);
      for (const id of owed) expect(others).toContain(id);
      expect(plan.edge).toBe(-4);
    }
    expect(drawCup(world, new Rng(1), wish('autumn', 1)).edge).toBe(autumnEdge(1, 2));
  });

  it('summer is a mountain: everybody 3 stronger, the rival, and one school of the step above', () => {
    for (let seed = 0; seed < 40; seed++) for (const tier of [1, 2, 3, 4] as const) {
      const plan = drawCup(world, new Rng(seed), wish('summer', tier)), others = plan.teams.filter((id) => id !== US);
      expect(plan.edge).toBe(SUMMER_EDGE);
      expect(others).toContain(RIVAL_SCHOOL);
      expect(others.filter((id) => id !== RIVAL_SCHOOL && schoolOf(world, id).tier === tier + 1)).toHaveLength(tier < 4 ? 1 : 0);
      expect(new Set(plan.teams).size).toBe(8);
    }
  });

  it('remembers the first meeting, and a debt that is paid is paid once', () => {
    const s = start(); s.year = 2;
    s.records = [{ year: 1, part: 'autumn', schoolId: ONE, kind: 'tournament', goals: 0, against: 4, won: false, drawn: false }, { year: 2, part: 'autumn', schoolId: ONE, kind: 'tournament', goals: 3, against: 1, won: true, drawn: false }];
    expect(firstMeeting(s, ONE)).toMatchObject({ goals: 0, against: 4 });
    expect(beatUsFirst(s)).toEqual([ONE]);
    expect(factNames(s, facts(3, 1), a()).has('revenge')).toBe(true);
    s.records.push({ ...s.records[1] });
    expect(factNames(s, facts(3, 1), a()).has('revenge')).toBe(false);
  });

  it('the endless years stop getting harder after two', () => {
    const extra = (year: number): number => harder({ ...start(), year }, ONE);
    expect([5, 6, 7, 8, 9, 30].map(extra)).toEqual([0, 1, 2, 2, 2, 2]);
    expect(TIER_STRENGTH[4]).toBe(70);
  });
});

describe('house rules', () => {
  it('two hold for a year, and none of them two years running', () => {
    let s = start(), before: string[] = [];
    const bot = { rng: new Rng(4), skill: 0, careful: true };
    for (let year = 6; year <= 12; year++) { s = playUntil(world, s, bot, year); expect(s.rules).toHaveLength(2); expect(s.rules.filter((id) => before.includes(id))).toEqual([]); for (const id of s.rules) expect(HOUSE_RULES.some((rule) => rule.id === id)).toBe(true); before = s.rules; }
  });

  it('each does what it says', () => {
    const under = (rule: string): StoryState => ({ ...start(), rules: [rule] });
    expect(harder(under('tough'), ONE)).toBe(2);
    expect(go(under('strict'), 'event').marks).toBe(60 - 7);
    expect(findsMax(under('poor'))).toBe(3);
    const lost = play({ ...cup(), rules: ['grim'] }, a({ kind: 'tournament' }), facts(0, 1)).waiting[0];
    expect(lost.is === 'report' && lost.changes[0]).toMatchObject({ what: 'mood', by: -10 });
    expect(cup((x) => { x.rules = ['fee']; x.bricks = 2; }).bricks).toBe(1);
    expect(mean(cup((x) => { x.rules = ['fee']; }), 'morale')).toBe(56 - 6);
    expect(drawCup(world, new Rng(1), { year: 7, part: 'autumn', tier: 4, met: [], oldBoys: false, night: false, usedNames: [], beatUs: [], houseRules: ['cramped'] }).small).toBe(true);
    const owed = world.schools.filter((x) => x.tier === 1 && x.id !== RIVAL_SCHOOL).slice(0, 3).map((x) => x.id);
    for (const id of owed) expect(drawCup(world, new Rng(1), { year: 7, part: 'summer', tier: 4, met: [], oldBoys: false, night: false, usedNames: [], beatUs: owed, houseRules: ['old-scores'] }).teams).toContain(id);
    const rest = (rules: string[]): number => mean(act(world, until(cup((x) => { x.rules = rules; x.tournament!.rule = 'fair'; for (const p of x.players) p.fitness = 20; }), 'match'), { do: 'played', facts: facts(1, 0, { played: [], started: [] }) }), 'fitness');
    expect(rest([]) - rest(['hurry'])).toBe(12);
    const far = { ...world.schools[0], km: 90 }, trip = (rules: string[]): number => { const s = start(); s.rules = rules; for (let step = 0; step < 30; step++) { s.step = step; const next = act({ ...world, schools: [far, ...world.schools.slice(1)] }, at(structuredClone(s), 'friendly', far.id), { do: 'go', stop: 'x' }), item = next.waiting[0]; if (item.is === 'match' && !item.match.home) return mean(next, 'fitness'); } return NaN; };
    expect([trip([]), trip(['far'])]).toEqual([62 - 3, 62 - 6]);
  });
});

describe('the special rules of a tournament', () => {
  const plan = (rule: StoryState['tournament'] extends infer T ? NonNullable<T> extends { rule: infer R } ? R : never : never) => { const p = drawCup(world, new Rng(3), { year: 2, part: 'autumn', tier: 1, met: [], oldBoys: false, night: false, usedNames: [], beatUs: [], houseRules: [] }); p.rule = rule; return p; };
  const points = (rule: Parameters<typeof plan>[0], ours: Parameters<typeof closeRound>[1]): number => { const p = plan(rule); closeRound(p, ours, () => 50, 1); return table(p).find((row) => row.id === US)!.points; };
  it('give and take the points they name', () => {
    expect([points('three-goals', { goals: 3, against: 0, reds: 0 }), points('three-goals', { goals: 2, against: 0, reds: 0 }), points('three-goals', { goals: 3, against: 4, reds: 0 })]).toEqual([4, 3, 1]);
    expect([points('fair', { goals: 1, against: 0, reds: 1 }), points('fair', { goals: 1, against: 1, reds: 0 })]).toEqual([2, 1]);
    expect([points('no-draws', { goals: 1, against: 1, pens: 'won', reds: 0 }), points('no-draws', { goals: 1, against: 1, pens: 'lost', reds: 0 })]).toEqual([2, 1]);
  });
  it('two out of three bars a man after his second start, never the keeper', () => {
    const s = cup(); s.tournament!.rule = 'two-of-three'; s.cupStarts = { kaan: 2, piet: 2, momo: 1 };
    expect([...barred(s, a({ kind: 'tournament' }))]).toEqual(['kaan']);
    expect([...barred(s, a())]).toEqual([]);
  });
  it('every part of the year has at least two to choose from', () => { for (const part of PARTS) expect(new Set(MODES[part].rules).size).toBeGreaterThanOrEqual(2); });
});

describe('summer', () => {
  const stranger = (s: StoryState, id: string, since: number, age = 30): void => { const p = structuredClone(byId(s.players, 'jupp')!); p.id = id; p.age = age; s.players.push(p); s.trust[id] = 50; s.about[id] = { job: ['x', 'x'], reason: ['x', 'x'], since }; };
  it('takes the man who came along the way and has been here longest, never a written one in the first five years', () => {
    const s = start(); s.part = 'summer'; s.year = 2;
    expect(leaver(s)).toBeNull();
    stranger(s, 'late', 6); expect(leaver(s)).toBeNull();
    stranger(s, 'early', 2); stranger(s, 'middle', 4);
    expect(storyId(leaver(s)!)).toBe('early');
  });
  it('takes the oldest from the sixth year on, but never the hero and never the last keeper', () => {
    const s = start(); s.part = 'summer'; s.year = 6; s.players = s.players.filter((p) => storyId(p) !== 'onno'); stranger(s, 'young', 20, 19);
    byId(s.players, 'hero')!.age = 70; byId(s.players, 'piet')!.age = 69;
    const oldest = [...s.players].filter((p) => !['hero', 'piet'].includes(storyId(p))).sort((x, y) => y.age - x.age)[0];
    expect(leaver(s)!.id).toBe(oldest.id);
  });
  it('he says goodbye, is gone afterwards, and what he leaves arrives in autumn', () => {
    const s = start(); s.part = 'summer'; s.year = 2; s.tier = 1; s.stage = 'holidays'; stranger(s, 'early', 2); s.onlyFootball = false;
    let now = act(world, { ...s, waiting: [{ is: 'standings' }] }, { do: 'next' }), bye: string | null = null;
    for (let guard = 0; guard < 20 && now.year === 2; guard++) {
      const first = now.waiting[0];
      if (first.is === 'scene') { const scene = SCENES.find((x) => x.id === first.scene)!; if (scene.moment === 'farewell') { bye = scene.id; expect(first.cast).toEqual(['early']); } now = act(world, now, scene.choices && first.picked === undefined ? { do: 'choose', index: 0 } : { do: 'next' }); }
      else now = act(world, now, { do: 'next' });
    }
    expect(bye).not.toBeNull();
    expect(byId(now.players, 'early')).toBeUndefined();
    expect(now.gone.some((g) => g.id === 'early' && g.why === 'graduated')).toBe(true);
    const gifted = start(); gifted.part = 'summer'; gifted.flags['next-marks'] = 1; gifted.flags['next-find'] = 1;
    const next = act(world, { ...gifted, waiting: [{ is: 'yearEnd', up: false, served: false }] }, { do: 'next' });
    expect(next.marks).toBe(75);
    expect(next.waiting.some((w) => w.is === 'finds')).toBe(true);
  });
  it('a man the rival bought plays for him, and never comes back as a guest', () => {
    const s = start(), kaan = byId(s.players, 'kaan')!;
    s.players = s.players.filter((p) => p !== kaan); s.gone = [{ id: 'kaan', player: kaan, year: 2, why: 'poached' }];
    const match = a({ schoolId: RIVAL_SCHOOL }), kick = kickoff(world, s, match, lineupFor(s, match));
    expect(kick.away.players.some((p) => p.id === 'story-kaan')).toBe(true);
    expect(kick.away.formation.slots.some((slot) => slot.playerId === 'story-kaan')).toBe(true);
    expect(kickoff(world, s, a(), lineupFor(s, a())).away.players.some((p) => p.id === 'story-kaan')).toBe(false);
  });
});

describe('a scene that has to be told', () => {
  it('is never lost: what could come for the last time has come, or stands in line', () => {
    const left = new Map<string, number>(), dropped = new Map<string, number>();
    let lines = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const owed = new Set<string>(), bot = { rng: new Rng(seed), skill: seed % 3 === 0 ? -10 : 0, careful: seed % 2 === 0 };
      let part = '', stage = '';
      const s = playUntil(world, startStory(world, { word: WORD, firstName: 'A', lastName: 'B', archetype: 'finisher', onlyFootball: false, run: seed, now: 'x' }), bot, 6, (now) => {
        for (const w of now.waiting) if (w.is === 'due') { owed.add(w.scene); lines++; }
        const moments = [...(`${now.year}${now.part}` !== part ? (['partStart', ...(now.part === 'autumn' ? (['yearStart'] as const) : [])] as const) : []), ...(now.stage === 'cup' && stage === 'term' ? (['beforeCup'] as const) : [])];
        part = `${now.year}${now.part}`; stage = now.stage;
        for (const moment of moments) for (const scene of playable(now, moment)) if (scene.must && lastChance(now, scene) && !now.waiting.some((w) => w.is === 'due' && w.scene === scene.id)) left.set(scene.id, (left.get(scene.id) ?? 0) + 1);
      });
      for (const id of owed) if (s.seen[id] === undefined) { const scene = SCENES.find((x) => x.id === id)!; if (holds(s, { ...scene.when, facts: undefined, notFacts: undefined, year: undefined, part: undefined })) dropped.set(id, (dropped.get(id) ?? 0) + 1); }
    }
    expect([...left], 'left behind').toEqual([]);
    expect([...dropped], 'dropped on the way').toEqual([]);
    expect(lines, 'scenes that had to stand in line').toBeGreaterThan(10);
  }, 60000);
});

describe('an ending', () => {
  const after = (change: (s: StoryState) => void): string => { const s = start(); s.year = 5; s.part = 'summer'; for (const id of Object.keys(s.trust)) s.trust[id] = 40; s.records = [{ year: 3, part: 'autumn', schoolId: ONE, kind: 'tournament', goals: 1, against: 0, won: true, drawn: false }]; change(s); return endingOf(s); };
  const last = (tier: 1 | 2 | 3 | 4, place: number) => (s: StoryState): void => { s.trophies = [{ year: 5, part: 'summer', tier, place, cup: ['x', 'x'] }]; };
  const trusted = (s: StoryState): void => { for (const id of Object.keys(s.trust)) s.trust[id] = 80; };
  it('never says that a cup was lost which was won, and has one for those who never won', () => {
    expect(after(last(4, 1))).toBe('line-stays');
    for (const tier of [1, 2, 3] as const) { expect(after(last(tier, 1))).toBe('size-smaller'); expect(after((s) => { last(tier, 1)(s); trusted(s); })).toBe('size-smaller'); }
    expect(after((s) => { last(3, 2)(s); trusted(s); })).toBe('lost-and-stayed');
    expect(after((s) => { last(3, 5)(s); trusted(s); })).toBe('long-way');
    expect(after(last(3, 5))).toBe('last-tram');
    expect(after((s) => { last(4, 1)(s); s.flags['sold'] = 1; })).toBe('changed-trains');
    expect(after((s) => { last(2, 8)(s); trusted(s); s.records[0].won = false; })).toBe('always-there');
    // A friendly that was won does not turn five years of defeats into something else.
    expect(after((s) => { last(2, 8)(s); s.records[0].kind = 'friendly'; })).toBe('always-there');
  });
});

describe('a name that falls', () => {
  it('belongs to a man who is still here, in the years when everybody can leave', () => {
    const s = start(); s.year = 7;
    const scene = SCENES.find((x) => x.id === 'm-big-win-c')!, soup = SCENES.find((x) => x.id === 'ev-brothers-roof')!;
    expect(speakersHere(s, scene)).toBe(true);
    expect(speakersHere(s, soup)).toBe(true);
    s.players = s.players.filter((p) => storyId(p) !== 'gustl');
    expect(speakersHere(s, soup)).toBe(false);
  });
});

describe('five-a-side', () => {
  it('leaves no side with a plan that loses before it starts', () => {
    const s = start(), m = { id: 'x', kind: 'friendly' as const, schoolId: ONE, small: true, home: true, weather: 'clear' as const, night: false, derby: false, knockout: false, strength: 55 };
    for (const style of STYLES) {
      s.style = style;
      const k = kickoff(world, s, m, lineupFor(s, m)), full = theirTeam({ ...schoolOf(world, ONE), style }, 55, false), five = theirTeam({ ...schoolOf(world, ONE), style }, 55, true);
      for (const t of [k.home.tactics, five.tactics]) expect([t.buildUp, t.defensiveLine, t.pressing, t.passing], style).toEqual(['balanced', 'medium', 'medium', 'short']);
      expect(full.tactics.buildUp, style).toBe({ ...defaultTactics(), ...STYLE_PLAN[style].tactics }.buildUp);
    }
  });
});

describe('the autumn cup', () => {
  it('is for sides we have outgrown, every year', () => {
    expect([1, 2, 3, 4].map((tier) => autumnEdge(tier as 1, 2))).toEqual([-8, -4, -4, -4]);
    expect(autumnEdge(4, 6)).toBe(-6);
  });
});

describe('the same occasion', () => {
  it('is not told in another version during the same tournament', () => {
    let s = start(); const shown: { id: string; step: number }[] = [];
    for (let i = 0; i < 12; i++) {
      s = startStory(world, { word: 'KRAN KREIDE 7', firstName: 'Jonte', lastName: 'Brandt', archetype: 'finisher', onlyFootball: false, run: i + 1, now: 'x' });
      const known = new Set<string>();
      playUntil(world, s, { rng: new Rng(i + 1), skill: 4, careful: true }, 3, (now) => { for (const [id, step] of Object.entries(now.seen)) { const key = `${i}|${id}|${step}`; if (!known.has(key)) { known.add(key); shown.push({ id: `${i}|${id}`, step }); } } });
    }
    const clean = shown.filter((x) => /\|m-clean(-[bc])?$/.test(x.id)).sort((a, b) => a.id.localeCompare(b.id));
    expect(clean.length).toBeGreaterThan(8);
    const close = clean.filter((a) => clean.some((b) => b !== a && b.id.split('|')[0] === a.id.split('|')[0] && b.id !== a.id && Math.abs(b.step - a.step) < 15));
    expect(close).toEqual([]);
  }, 60_000);
});

describe('what a match was', () => {
  const after = (results: string): Set<string> => {
    const s = start();
    s.records = [...results].map((r) => ({ year: 1, part: 'autumn', schoolId: ONE, kind: 'friendly', goals: r === 'w' ? 1 : 0, against: r === 'l' ? 1 : 0, won: r === 'w', drawn: r === 'd' }));
    return factNames(s, results.endsWith('w') ? facts(1, 0) : facts(0, 1), a()) as Set<string>;
  };
  it('calls it three in a row at the third, and never at the fourth or sixth', () => {
    expect(['ll', 'lll', 'wlll', 'dlll', 'llll', 'llllll'].map((r) => after(r).has('threeLost'))).toEqual([false, true, true, true, false, false]);
    expect(['www', 'lwww', 'wwww', 'wlw'].map((r) => after(r).has('threeWon'))).toEqual([true, true, false, false]);
  });

  it('knows whose own goal it was: theirs counts for us without a scorer, ours is the one we have to explain', () => {
    const s = start(), m = a(), k = kickoff(world, s, m, lineupFor(s, m)), ours = k.ourId === k.home.id ? 'home' : 'away', theirs = ours === 'home' ? 'away' : 'home';
    const goal = (side: string): object => ({ minute: 20, type: 'goal', side, playerId: null, ownGoal: true, messageKey: 'x' });
    const of = (events: object[], home: number, away: number): MatchFacts => factsOf({ events, homeScore: home, awayScore: away, shots: [] } as never, k, true);
    const gift = of([goal(ours)], ours === 'home' ? 1 : 0, ours === 'home' ? 0 : 1), shame = of([goal(theirs)], ours === 'home' ? 0 : 1, ours === 'home' ? 1 : 0);
    expect([gift.goals, gift.scorers.length, gift.ownGoals]).toEqual([1, 0, 0]);
    expect([shame.against, shame.ownGoals]).toEqual([1, 1]);
  });
});
