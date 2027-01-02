import { TRADE_PRICE, buildingOf, findOf } from '../../data/story-mode/finds';
import { LESSONS, lessonOf } from '../../data/story-mode/lessons';
import { NEWCOMER_JOBS, personSpec } from '../../data/story-mode/people';
import { promiseOf } from '../../data/story-mode/promises';
import { SCENES, sceneOf } from '../../data/story-mode/scenes';
import { RIVAL_SCHOOL } from '../../data/story-mode/written-schools';
import { CupRule, HOUSE_RULES } from '../../data/story-mode/year-words';
import type { AttributeKey, PositionGroup } from '../../models/enums';
import type { Player, PlayerArchetype } from '../../models/player.model';
import { Change, MatchFacts, STORY_VERSION, StoryMatch, StoryState, Waiting } from '../../models/story-mode.model';
import { computeOverall } from '../ratings';
import { choose } from '../schoolworld/choose';
import { tidyWord } from '../schoolworld/seed-word';
import { Stop, makeTerm, stopOf, termOver, waysFrom } from '../schoolworld/term-path';
import { School, SchoolWorld, Tier, neighbours, schoolOf } from '../schoolworld/world';
import { Rng, clamp } from '../util';
import { hash32 } from '../visual-identity';
import { beatUsFirst, castOf, factNames, holds, isOut, lost, speakersHere, won } from './cast';
import { STYLE_PLAN } from './match';
import { report } from './paper';
import { BREAK, GIFT_MARKS, DRIFT, DRILLS, ENDLESS_MAX, LESSON, MARKS_LINE, MATCH_MOOD, NEXT_LINE, RULES_A_YEAR, SQUAD_MAX, STOPS, atNight, builtFor, canBuild, findPool, findsMax, nextStep, ruleOf, stylesOf } from './rules';
import type { Effect, Moment, Scene, Who } from './scene';
import { SMALL_SLOTS, byId, fillLineup, firstSquad, fullSlots, isWritten, newcomer, playerOf, storyId } from './squad';
import { MODES, PARTS, PART_STEP, POINTS_TO_RISE, SMALL_EDGE, TIER_STRENGTH, US, YEAR_POINTS, closeRound, drawCup, ownFixture, pickOpponent, strengthOf } from './year';

export type Action =
  | { do: 'next' } | { do: 'choose'; index: number } | { do: 'go'; stop: string } | { do: 'drill'; group: PositionGroup } | { do: 'take'; find: string | null } | { do: 'drop'; find: string } | { do: 'build'; building: string | null }
  | { do: 'welcome'; yes: boolean } | { do: 'lesson'; lesson: string } | { do: 'opponent'; school: string } | { do: 'played'; facts: MatchFacts } | { do: 'lineup'; small: boolean; ids: (string | null)[] } | { do: 'style'; style: StoryState['style'] }
  | { do: 'onlyFootball'; on: boolean } | { do: 'goOn' } | { do: 'kickoff' } | { do: 'forfeit' } | { do: 'sky'; weather: StoryMatch['weather'] } | { do: 'rule'; rule: CupRule } | { do: 'again'; yes: boolean };

export interface NewStory { word: string; firstName: string; lastName: string; archetype: PlayerArchetype; onlyFootball: boolean; run: number; now: string; look?: Player['appearanceOverride'] }

/** A fresh stream for one decision: the same story gives the same answer, two decisions never share one. */
const stream = (s: StoryState, salt: string): Rng => new Rng(hash32(`${s.word}|${s.run}|${s.step}|${salt}`));

export function startStory(world: SchoolWorld, wish: NewStory): StoryState {
  const players = firstSquad(world.seed), hero = byId(players, 'hero')!;
  Object.assign(hero, { firstName: wish.firstName.trim().slice(0, 18) || hero.firstName, lastName: wish.lastName.trim().slice(0, 18) || hero.lastName, archetype: wish.archetype });
  if (wish.look) hero.appearanceOverride = wish.look;
  if (wish.archetype !== 'finisher') {
    const [up, down]: [AttributeKey, AttributeKey] = wish.archetype === 'speedster' ? ['pace', 'shooting'] : ['dribbling', 'shooting'];
    hero.attributes[up] += 8; hero.attributes[down] -= 5; hero.overall = computeOverall(hero.attributes, hero.positionGroup);
  }
  const s: StoryState = {
    version: STORY_VERSION, word: tidyWord(wish.word), run: wish.run, startedAt: wish.now, hero: { firstName: hero.firstName, lastName: hero.lastName }, onlyFootball: wish.onlyFootball, year: 1, part: 'autumn', tier: 1, yearsOnTier: 0, points: 0, players, about: {},
    trust: Object.fromEntries(players.filter((p) => storyId(p) !== 'hero').map((p) => [storyId(p), 50])), links: {}, marks: 60, bricks: 0, built: [], finds: [], tonic: [], rival: { respect: 10, friction: 20, scored: 0, saved: 0, won: 0, lost: 0 }, flags: {}, promises: [], stage: 'term', term: null,
    tournament: null, cupStarts: {}, lastWinner: RIVAL_SCHOOL, waiting: [], lineups: { full: [], small: [] }, style: 'balanced', styles: ['balanced', 'counter'], out: {}, why: {}, idle: 0, sky: null, gone: [], memory: {}, step: 0, seen: {}, known: [RIVAL_SCHOOL], beaten: {}, records: [], chronicle: [], trophies: [], ending: null, rules: [],
  };
  for (const player of players) player.morale = 60;
  openPart(world, s);
  settle(world, s);
  return s;
}

/** Where the way leads now: the two next stops, or the whole next row for whoever has the map. */
export function waysOf(s: StoryState): Stop[] {
  if (!s.term) return [];
  const ways = waysFrom(s.term), layer = ways[0]?.layer;
  return ways.length && ruleOf(s, 'ways') ? s.term.stops.filter((stop) => stop.layer === layer) : ways;
}

/** Nil to three, and nobody was there. */
const GIVEN_AWAY: MatchFacts = { goals: 0, against: 3, scorers: [], assists: [], started: [], played: [], reds: [], theirReds: 0, missedPenalties: 0, ownGoals: 0, cleanSheet: false, heroSaved: 0, best: null, injured: [], ending: {}, forfeit: true };
/** Kick-offs of one match when there is no state to go on from. */
export const KICKOFFS = 2;

/** One move of the player. Never changes the state it gets. */
export function act(world: SchoolWorld, before: StoryState, action: Action): StoryState {
  const s = structuredClone(before), first = s.waiting[0];
  s.step++;
  switch (action.do) {
    case 'next':
      if (!first) break;
      if (first.is === 'scene') { const scene = sceneOf(first.scene)!; if (scene.choices && first.picked === undefined) return before; s.waiting.shift(); }
      else if (first.is === 'report' || first.is === 'draw' || first.is === 'standings' || first.is === 'prize') s.waiting.shift();
      else if (first.is === 'yearEnd') { s.waiting.shift(); nextYear(world, s, first.up); }
      else return before;
      break;
    case 'choose': if (first?.is !== 'scene' || first.picked !== undefined || !pick(world, s, first, action.index)) return before; break;
    case 'go': if (s.waiting.length || s.stage !== 'term' || !s.term || !waysOf(s).some((stop) => stop.id === action.stop)) return before; go(world, s, action.stop); break;
    case 'drill': if (first?.is !== 'drill') return before; s.waiting.shift(); drill(s, action.group); break;
    case 'take': if (first?.is !== 'finds' || (action.find && !first.offer.includes(action.find))) return before; s.waiting.shift(); if (action.find) takeFind(s, action.find); break;
    case 'drop': if (first?.is !== 'drop' || (action.find !== first.find && !s.finds.includes(action.find))) return before; s.waiting.shift(); s.finds = [...s.finds, first.find].filter((id) => id !== action.find); break;
    case 'build': {
      if (first?.is !== 'build') return before;
      if (action.building === 'trade') { if (s.bricks < TRADE_PRICE || !findPool(s).length) return before; s.waiting.shift(); s.bricks -= TRADE_PRICE; offerFinds(s, stream(s, 'trade'), true); break; }
      const building = action.building ? buildingOf(action.building) : undefined, next = building ? nextStep(s, building) : null;
      if (action.building && (!next || next.price > s.bricks)) return before;
      s.waiting.shift();
      if (next) { s.bricks -= next.price; s.built.push(next.mark); note(s, [`Gebaut: ${next.name[0]}.`, `Built: ${next.name[1]}.`]); }
      break;
    }
    case 'welcome': if (first?.is !== 'newcomer') return before; s.waiting.shift(); if (action.yes) join(s, first.player, first.job, first.reason); break;
    case 'lesson': { const lesson = first?.is === 'lesson' && first.offer.includes(action.lesson) ? lessonOf(action.lesson) : undefined; if (!lesson) return before; s.waiting.shift(); s.flags[`lesson:${lesson.id}`] = 1; run(world, s, [...lesson.gives, { trust: lesson.from, by: 4 }], [], []); break; }
    case 'opponent': if (first?.is !== 'opponent' || !first.offer.includes(action.school)) return before; s.waiting.shift(); pickOpponent(s.tournament!, action.school); break;
    case 'played': if (first?.is !== 'match') return before; s.waiting.shift(); if (mayRepeat(s, first.match, action.facts)) s.waiting.unshift({ is: 'again', match: first.match, facts: action.facts }); else afterMatch(world, s, first.match, action.facts); break;
    case 'again': {
      if (first?.is !== 'again') return before;
      s.waiting.shift();
      if (!action.yes) { afterMatch(world, s, first.match, first.facts); break; }
      // The legs were on the pitch all the same.
      s.flags['whistled'] = s.year;
      for (const p of s.players) if (first.facts.played.includes(storyId(p))) p.fitness = clamp(first.facts.ending[storyId(p)] ?? p.fitness, 10, 100);
      s.waiting.unshift({ is: 'match', match: { ...first.match, id: `${first.match.id}-again` } });
      break;
    }
    case 'sky': if (first?.is !== 'sky' || !first.offer.includes(action.weather)) return before; s.waiting.shift(); s.sky = action.weather; break;
    case 'rule': if (first?.is !== 'rule' || !first.offer.includes(action.rule)) return before; s.waiting.shift(); s.tournament!.rule = action.rule; enterCup(world, s); break;
    case 'kickoff': if (first?.is !== 'match') return before; first.kicked = (first.kicked ?? 0) + 1; s.step--; return s;
    case 'forfeit': if (first?.is !== 'match' || !first.kicked) return before; s.waiting.shift(); afterMatch(world, s, first.match, GIVEN_AWAY); break;
    case 'lineup': if (first?.is === 'match' && first.kicked) return before; s.lineups[action.small ? 'small' : 'full'] = [...action.ids]; s.step--; return s;
    case 'style': if ((first?.is === 'match' && first.kicked) || !stylesOf(s).includes(action.style)) return before; if (STYLE_PLAN[action.style].formation !== STYLE_PLAN[s.style].formation) s.lineups.full = []; s.style = action.style; s.step--; return s;
    case 'onlyFootball': s.onlyFootball = action.on; s.step--; return s;
    case 'goOn': if (first?.is !== 'ending') return before; s.waiting.shift(); s.ending = first.ending; nextYear(world, s, s.flags['lastUp'] > 0); break;
  }
  settle(world, s);
  return s;
}

// --- The course of a year ---------------------------------------------------------------------------------------------------

function openPart(world: SchoolWorld, s: StoryState): void {
  const rng = stream(s, 'part'), index = PARTS.indexOf(s.part);
  s.stage = 'term';
  s.cupStarts = {};
  s.tonic = [];
  s.idle = 0;
  s.sky = null;
  if (!stylesOf(s).includes(s.style)) { s.style = 'balanced'; s.lineups.full = []; }
  if (index) s.marks = clamp(s.marks + 12, 0, 100);
  const met = s.records.filter((r) => r.year === s.year).map((r) => r.schoolId);
  s.tournament = drawCup(world, rng, { year: s.year, part: s.part, tier: s.tier, met, oldBoys: oldBoys(s).length > 0, night: atNight(s), usedNames: s.trophies.map((t) => t.cup[0]), beatUs: beatUsFirst(s), houseRules: s.rules });
  const near = world.schools.filter((school) => school.tier <= s.tier && school.tier >= s.tier - 1 && school.id !== RIVAL_SCHOOL), free = near.filter((school) => !s.tournament!.teams.includes(school.id));
  s.term = makeTerm(rng, { newcomer: s.players.length < SQUAD_MAX && (s.part !== 'summer') && rng.bool(s.players.length < 15 ? 0.9 : 0.5), feud: rng.bool(0.7), schools: [...rng.shuffle(free), ...rng.shuffle(near.filter((school) => !free.includes(school)))].map((school) => school.id) });
  for (let guard = 0; s.players.length < 14 && guard < 6; guard++) { const man = newcomer(new Rng(hash32(`${s.word}|${s.run}|${s.year}|${s.part}|stopgap-${guard}`)), s.players, average(s.players) - 3, new Set(s.players.flatMap((p) => [p.firstName, p.lastName]))); join(s, man.player, [...man.job], [...man.reason]); }
  if (index === 0) queueMoment(world, s, 'yearStart');
  queueMoment(world, s, 'partStart');
}

/** Puts a story back on its feet whose save lacks something: what can be told goes on, otherwise this part of the year begins again. */
export function mend(world: SchoolWorld, s: StoryState): StoryState {
  const cup = s.tournament, whole = !!cup && Array.isArray(cup.teams) && Array.isArray(cup.fixtures) && cup.teams.every((id) => id === US || !!schoolOf(world, id));
  if (!whole || (s.stage === 'term' && !s.term) || (s.stage === 'cup' && cup.place === undefined && !ownFixture(cup))) { s.waiting = []; openPart(world, s); }
  settle(world, s);
  return s;
}

/** Runs on until the player has something to do. */
function settle(world: SchoolWorld, s: StoryState): void {
  for (let guard = 0; guard < 40; guard++) {
    const due = s.waiting[0];
    if (due?.is === 'due') {
      // What came before may have changed who is there.
      const scene = sceneOf(due.scene);
      s.waiting.shift();
      if (scene && speakersHere(s, scene) && due.cast.every((id) => byId(s.players, id)) && holds(s, { ...scene.when, facts: undefined, notFacts: undefined }, { school: due.school })) enter(world, s, scene, due.cast, due.school, true);
      continue;
    }
    if (due || (s.stage === 'term' && s.term && !termOver(s.term))) return;
    if (s.stage === 'term') openCup(world, s);
    else if (s.stage === 'cup') { if (s.tournament!.place === undefined) queueCupMatch(world, s); else closeCup(world, s); }
    else closePart(world, s);
  }
}

/** Men who left in peace and could come back for a day. */
const oldBoys = (s: StoryState): StoryState['gone'] => s.gone.filter((g) => g.why !== 'quarrel' && g.why !== 'poached' && !byId(s.players, g.id)).sort((a, b) => b.player.overall - a.player.overall);
const keepOut = (s: StoryState, id: string, rounds: number, why: StoryState['why'][string]): void => { if (rounds > (s.out[id] ?? 0)) { s.out[id] = rounds; s.why[id] = why; } };
const letIn = (s: StoryState, id: string): void => { delete s.out[id]; delete s.why[id]; };

/** Who has to stay behind when the marks are too low: the best man who is neither the keeper nor the hero. Known in advance. */
export function detention(s: StoryState): string | null {
  const man = s.players.filter((p) => p.positionGroup !== 'GK' && storyId(p) !== 'hero' && !isOut(s, storyId(p))).sort((a, b) => b.overall - a.overall || (a.id < b.id ? -1 : 1))[0];
  return s.marks < MARKS_LINE && man && !ruleOf(s, 'dieter') ? storyId(man) : null;
}

function openCup(world: SchoolWorld, s: StoryState): void {
  const cup = s.tournament!;
  s.stage = 'cup';
  for (const p of s.players) p.fitness = clamp(p.fitness + BREAK.arrive, 0, 100);
  const kept = detention(s);
  if (kept) keepOut(s, kept, 1, 'detention');
  else if (s.marks < MARKS_LINE && ruleOf(s, 'dieter')) note(s, ['Dieter hat nachgesessen. Es ist keinem aufgefallen.', 'Dieter sat the detention. Nobody noticed.']);
  if (s.rules.includes('fee')) { if (s.bricks) s.bricks--; else mood(s, -6); }
  queueMoment(world, s, 'beforeCup');
  if (ruleOf(s, 'coin')) { s.waiting.push({ is: 'rule', offer: [...new Set(MODES[cup.part].rules)].filter((rule) => rule !== 'old-boy' || oldBoys(s).length) }); return; }
  enterCup(world, s);
}

/** The special rule is fixed: guests, opponents and the weather follow from it. */
function enterCup(world: SchoolWorld, s: StoryState): void {
  const cup = s.tournament!;
  if (cup.rule === 'old-boy') { const old = oldBoys(s)[0]; if (old) { const guest = structuredClone(old.player); guest.fitness = 100; guest.morale = 75; s.players.push(guest); s.flags[`guest:${old.id}`] = 1; } }
  if (cup.rule === 'pick') {
    const others = cup.teams.filter((id) => id !== US);
    if (s.lastWinner === US) s.waiting.push({ is: 'opponent', offer: others });
    else pickOpponent(cup, others.includes(s.lastWinner ?? '') ? s.lastWinner! : [...others].sort((a, b) => cupStrength(world, s, b) - cupStrength(world, s, a))[0]);
  }
  if (ruleOf(s, 'sky') && s.part !== 'winter') s.waiting.push({ is: 'sky', offer: ['clear', 'rain', 'storm'] });
  s.waiting.push({ is: 'draw' });
}

/** Extra strength of the opponents: the house rules of later years, and a rival who has lost to us too often. */
export const harder = (s: StoryState, school: string): number => (s.rules.includes('tough') ? 2 : 0) + clamp(s.year - 5, 0, ENDLESS_MAX) + (school === RIVAL_SCHOOL ? clamp(s.rival.won - s.rival.lost, -1, 3) : 0);

/** What a school of the running tournament is worth on the day. */
export const cupStrength = (world: SchoolWorld, s: StoryState, id: string): number => strengthOf(schoolOf(world, id), s.tier, s.part, harder(s, id) + s.idle + s.tournament!.edge);

function weatherAt(world: SchoolWorld, s: StoryState, schoolId: string, rng: Rng, hall: boolean): StoryMatch['weather'] {
  if (hall) return 'clear';
  const lay = schoolId === US ? 'works' : schoolOf(world, schoolId).lay, wet = { autumn: 0.34, winter: 0.2, spring: 0.36, summer: 0.12 }[s.part] + (lay === 'coast' ? 0.12 : lay === 'hill' ? 0.06 : 0), luck = rng.next();
  if (luck >= wet) return s.part === 'winter' && rng.bool(0.5) ? 'snow' : 'clear';
  return lay === 'coast' && s.part === 'autumn' && rng.bool(0.4) ? 'storm' : 'rain';
}

function queueCupMatch(world: SchoolWorld, s: StoryState): void {
  const cup = s.tournament!, f = ownFixture(cup)!, other = f.a === US ? f.b : f.a, school = schoolOf(world, other), rng = stream(s, 'cup');
  const decider = cup.mode !== 'group' || cup.rule === 'no-draws';
  if (ruleOf(s, 'sugar')) tire(s, ruleOf(s, 'sugar'));
  s.waiting.push({ is: 'match', match: {
    id: `${s.year}-${s.part}-${cup.round}`, kind: f.for === 1 ? 'final' : 'tournament', schoolId: other, small: cup.small, home: f.a === US, weather: s.sky && s.part !== 'winter' ? s.sky : weatherAt(world, s, cup.host, rng, s.part === 'winter'), night: cup.night || atNight(s), derby: other === RIVAL_SCHOOL || neighbours(school), knockout: decider, strength: cupStrength(world, s, other) + (cup.small ? SMALL_EDGE : 0),
    round: f.for === 1 ? 'final' : f.for === 3 ? 'third' : f.for === 5 && cup.round === 2 ? 'fifth' : f.for === 7 ? 'seventh' : f.for === 5 ? 'lower' : cup.mode === 'group' ? `group${cup.round + 1}` : cup.mode === 'semis' || cup.round === 1 ? 'semi' : 'quarter',
  } });
}

function closeCup(world: SchoolWorld, s: StoryState): void {
  const cup = s.tournament!, place = cup.place!, points = YEAR_POINTS[cup.teams.length][place - 1] + (s.flags['bonus-points'] ?? 0), changes: Change[] = [{ what: 'points', by: points }], rng = stream(s, 'prize');
  delete s.flags['bonus-points'];
  s.points += points;
  s.trophies.push({ year: s.year, part: s.part, tier: s.tier, place, cup: [cup.name.de, cup.name.en] });
  s.flags['cups'] = s.trophies.filter((t) => t.place === 1).length;
  s.lastWinner = place === 1 ? US : winnerOf(s);
  if (place === 1) { count(s, 'trophy', null, changes); s.flags['trophy'] = 1; if (s.part === 'summer' && s.tier === 4) s.flags['crown'] = 1; }
  if (place === 1 || (place === 2 && cup.teams.length === 8)) {
    if (cup.prize === 'bricks') run(world, s, [{ bricks: 3 }], [], changes);
    else if (cup.prize === 'mood') run(world, s, [{ mood: 12 }], [], changes);
    else if (cup.prize === 'grow') for (const { id, key } of DRILLS) run(world, s, [{ grow: id, key: key[0], by: 2 }], [], changes);
    else offerFinds(s, rng);
  }
  for (const key of Object.keys(s.flags)) if (key.startsWith('guest:')) { s.players = s.players.filter((p) => storyId(p) !== key.slice(6)); delete s.flags[key]; }
  settlePromises(s, 'cup', changes);
  s.stage = 'holidays';
  s.waiting.push({ is: 'prize', place, points, changes });
  const facts = new Set([...(place === 1 ? (['trophy'] as const) : []), ...(place === 2 ? (['secondPlace'] as const) : []), ...(place === cup.teams.length ? (['lastPlace'] as const) : [])]);
  queueMoment(world, s, 'afterCup', { facts });
  const lessons = rng.shuffle(LESSONS.filter((l) => !s.flags[`lesson:${l.id}`] && byId(s.players, l.from) && (s.trust[l.from] ?? 50) >= 45)).sort((a, b) => Number((s.trust[b.from] ?? 50) >= 70) - Number((s.trust[a.from] ?? 50) >= 70)).slice(0, 3);
  if (lessons.length) s.waiting.push({ is: 'lesson', offer: lessons.map((l) => l.id) });
  if (canBuild(s) || (s.bricks >= 2 * TRADE_PRICE && findPool(s).length)) s.waiting.push({ is: 'build' });
  s.cupStarts = {};
}

function winnerOf(s: StoryState): string | null {
  const cup = s.tournament!, final = cup.fixtures.find((f) => f.for === 1);
  if (final?.score) return final.score[0] > final.score[1] || (final.score[0] === final.score[1] && final.pens === 'a') ? final.a : final.b;
  return cup.teams.find((id) => id !== US) ?? null;
}

function closePart(world: SchoolWorld, s: StoryState): void {
  const index = PARTS.indexOf(s.part);
  for (const p of s.players) { p.fitness = clamp(p.fitness + 22, 0, 100); p.morale += Math.round((DRIFT.calm - p.morale) * 0.3); }
  for (const id of Object.keys(s.out)) { s.out[id] = Math.max(0, s.out[id] - 2); if (!s.out[id]) letIn(s, id); }
  if (index < 3) { s.part = PARTS[index + 1]; openPart(world, s); return; }
  if (s.flags['yearClosing'] !== s.year) { s.flags['yearClosing'] = s.year; settlePromises(s, 'year', []); queueMoment(world, s, 'yearEnd'); queueFarewell(world, s); return; }
  const served = s.points < POINTS_TO_RISE && s.yearsOnTier >= 1, up = s.tier < 4 && (s.points >= POINTS_TO_RISE || served);
  s.flags['lastUp'] = up ? 1 : 0;
  if (s.year === 5) s.waiting.push({ is: 'ending', ending: endingOf(s) });
  else s.waiting.push({ is: 'yearEnd', up, served: up && served });
}

/** Who goes this summer: a man who came along the way and has been here three terms, and after the fifth year whoever is oldest. Nobody, when we need him. */
export function leaver(s: StoryState): Player | null {
  const now = (s.year - 1) * 4 + PARTS.indexOf(s.part), since = (p: Player): number => s.about[storyId(p)]?.since ?? -99;
  const free = s.players.filter((p) => storyId(p) !== 'hero' && (p.positionGroup !== 'GK' || s.players.filter((x) => x.positionGroup === 'GK').length > 1) && (isWritten(storyId(p)) ? s.year > 5 : now - since(p) >= 2));
  if (s.players.length < 14 || !free.length) return null;
  return [...free].sort((a, b) => (s.year > 5 ? b.age - a.age : 0) || since(a) - since(b) || (a.id < b.id ? -1 : 1))[0];
}

function queueFarewell(world: SchoolWorld, s: StoryState): void {
  const man = leaver(s), rng = stream(s, 'farewell');
  if (!man) return;
  const id = storyId(man), fits = playable(s, 'farewell').filter((scene) => castOf({ ...s, players: [man] }, scene, rng) && scene.lines.every(([who]) => who !== id)), scene = choose(rng, fits, s.memory, s.step, 400);
  if (scene) enter(world, s, scene, [id]);
}

/** Which ending five years have earned. What was won comes before what was felt, so that none of them says anything untrue. */
export function endingOf(s: StoryState): string {
  const kept = s.promises.filter((p) => p.state === 'kept').length, broken = s.promises.filter((p) => p.state === 'broken').length, last = s.trophies.at(-1);
  const trust = Object.values(s.trust), close = trust.reduce((sum, t) => sum + t, 0) / Math.max(1, trust.length) >= 58 && kept >= broken;
  if (s.flags['sold']) return 'changed-trains';
  if (last?.place === 1) return last.tier === 4 ? 'line-stays' : 'size-smaller';
  if (!s.records.some((r) => r.won && (r.kind === 'tournament' || r.kind === 'final'))) return 'always-there';
  if (last && last.tier >= 3 && last.place === 2 && close) return 'lost-and-stayed';
  return close ? 'long-way' : 'last-tram';
}

function nextYear(world: SchoolWorld, s: StoryState, up: boolean): void {
  if (up) { s.tier = (s.tier + 1) as Tier; s.yearsOnTier = 0; } else s.yearsOnTier++;
  s.year++;
  s.part = 'autumn';
  s.points = 0;
  s.finds = [];
  s.out = {};
  s.why = {};
  s.marks = 60 + (s.flags['next-marks'] ? GIFT_MARKS : 0);
  const gift = s.flags['next-find'];
  for (const id of ['trophy', 'yearClosing', 'next-marks', 'next-find']) delete s.flags[id];
  for (const p of s.players) { p.age++; p.fitness = 100; p.morale = clamp(Math.round(p.morale * 0.5 + 31) + builtFor(s, 'lights'), 20, 90); }
  if (s.year > 5) s.rules = stream(s, 'house').shuffle(HOUSE_RULES.map((rule) => rule.id).filter((id) => !s.rules.includes(id))).slice(0, RULES_A_YEAR);
  const nils = personSpec('nils')!;
  if (s.year >= 2 && !byId(s.players, 'nils') && !s.gone.some((g) => g.id === 'nils')) { s.players.push(playerOf(nils, world.seed, nils.start + (s.year - 2) * 4)); s.trust['nils'] = 40; }
  openPart(world, s);
  if (gift) offerFinds(s, stream(s, 'gift'));
}

// --- Stops ------------------------------------------------------------------------------------------------------------------

function go(world: SchoolWorld, s: StoryState, id: string): void {
  const term = s.term!, stop = stopOf(term, id), rng = stream(s, 'stop');
  term.at = id;
  term.done.push(id);
  for (const p of s.players) { p.fitness = clamp(p.fitness + DRIFT.strength, 0, 100); p.morale += Math.round((DRIFT.calm - p.morale) * DRIFT.calmer); }
  s.marks = clamp(s.marks + Math.round(DRIFT.marks * builtFor(s, 'library') * (s.rules.includes('strict') ? 1.34 : 1)), 0, 100);
  switch (stop.kind) {
    case 'training': tire(s, STOPS.training.strength); s.waiting.push({ is: 'drill' }); break;
    case 'rest': tire(s, STOPS.rest.strength + ruleOf(s, 'rest')); mood(s, STOPS.rest.mood); if (!ruleOf(s, 'rest')) s.idle++; count(s, 'rests', null, []); break;
    case 'study': s.marks = clamp(s.marks + STOPS.study.marks + ruleOf(s, 'learn'), 0, 100); mood(s, STOPS.study.mood); tire(s, ruleOf(s, 'nap')); count(s, 'studies', null, []); break;
    case 'lost': s.marks = clamp(s.marks + STOPS.lost.marks, 0, 100); offerFinds(s, rng); break;
    case 'workshop': tire(s, STOPS.workshop.strength); s.bricks += STOPS.workshop.bricks + ruleOf(s, 'bricks'); if (canBuild(s) || (s.bricks >= TRADE_PRICE && findPool(s).length)) s.waiting.push({ is: 'build' }); break;
    case 'newcomer': {
      const taken = new Set(s.players.flatMap((p) => [p.firstName, p.lastName])), middle = average(s.players), man = newcomer(rng, s.players, clamp(middle + rng.int(-3, 4), 42, 80), taken), jobs = new Set(Object.values(s.about).map((a) => a.job[0]));
      const job = jobs.has(man.job[0]) ? (NEWCOMER_JOBS.find((j) => !jobs.has(j[0])) ?? man.job) : man.job;
      s.marks = clamp(s.marks + STOPS.newcomer.marks, 0, 100);
      s.waiting.push({ is: 'newcomer', player: man.player, job: [...job], reason: [...man.reason] });
      break;
    }
    case 'friendly': case 'cage': queueTest(world, s, stop, rng); break;
    case 'event': queueMoment(world, s, 'event', {}, stop); break;
    case 'feud': queueMoment(world, s, 'feud'); break;
  }
}

/** Strength a school turns up with for a friendly or in the cage. */
export const testStrength = (s: StoryState, school: School, cage: boolean): number => TIER_STRENGTH[s.tier] + school.edge + Math.round(PARTS.indexOf(s.part) * PART_STEP) + harder(s, school.id) + (cage ? SMALL_EDGE : -1);

function queueTest(world: SchoolWorld, s: StoryState, stop: Stop, rng: Rng): void {
  const school = schoolOf(world, stop.school!), home = rng.bool(0.5) && !s.flags['site'], cage = stop.kind === 'cage';
  if (!home && !cage) tire(s, -Math.round(Math.min(8, school.km / 30) * (s.rules.includes('far') ? 2 : 1)));
  const strength = testStrength(s, school, cage);
  s.waiting.push({ is: 'match', match: { id: `${s.year}-${s.part}-${stop.id}`, kind: cage ? 'cage' : 'friendly', schoolId: school.id, small: cage, home: cage || home, weather: weatherAt(world, s, home ? US : school.id, rng, false), night: cage || atNight(s) || rng.bool(0.35), derby: neighbours(school), knockout: cage, strength } });
}

function drill(s: StoryState, group: PositionGroup): void {
  const plan = DRILLS.find((d) => d.id === group)!, more = builtFor(s, 'pitch'), rng = stream(s, 'drill'), second = ruleOf(s, 'lines') ? NEXT_LINE[group] : group;
  for (const p of s.players) {
    const mine = p.positionGroup === group || p.positionGroup === second;
    for (const key of p.positionGroup === second ? DRILLS.find((d) => d.id === second)!.key : plan.key) grow(p, key, (mine ? STOPS.training.grow : STOPS.training.others) * more, rng);
  }
}

/** Raises an attribute by chance for the part after the point, and less the closer a man is to his best. */
export function grow(p: Player, key: AttributeKey, by: number, rng: Rng): number {
  const room = clamp((p.potential - p.overall) / 10, 0.12, 1.15), want = by * room, step = Math.floor(want) + (rng.next() < want - Math.floor(want) ? 1 : 0);
  p.attributes[key] = clamp(p.attributes[key] + step, 20, 99);
  p.overall = computeOverall(p.attributes, p.positionGroup);
  return step;
}

const average = (players: readonly Player[]): number => Math.round([...players].sort((a, b) => b.overall - a.overall).slice(0, 11).reduce((sum, p) => sum + p.overall, 0) / Math.min(11, players.length));
export const teamStrength = average;
const mood = (s: StoryState, by: number): void => { for (const p of s.players) p.morale = clamp(p.morale + by, 5, 98); };
const tire = (s: StoryState, by: number): void => { for (const p of s.players) p.fitness = clamp(p.fitness + by, 10, 100); };

function offerFinds(s: StoryState, rng: Rng, now = false): void {
  const pool = findPool(s), offer: string[] = [], many = ruleOf(s, 'offers') ? 4 : 3;
  // A matching partner of something we already carry turns up a little more often: combinations should be findable.
  while (offer.length < many) { const find = choose(rng, pool.filter((f) => !offer.includes(f.id)).map((f) => ({ ...f, weight: (f.weight ?? 1) * (s.finds.some((id) => f.with === id || findOf(id)?.with === f.id) ? 2.2 : 1) })), s.memory, s.step, 40); if (!find) break; offer.push(find.id); s.memory[find.id] = s.step; }
  if (offer.length) { if (now) s.waiting.unshift({ is: 'finds', offer }); else s.waiting.push({ is: 'finds', offer }); }
}

function takeFind(s: StoryState, id: string): void {
  if (s.finds.length >= findsMax(s)) s.waiting.unshift({ is: 'drop', find: id });
  else s.finds.push(id);
}

function join(s: StoryState, player: Player, job: [string, string], reason: [string, string]): void {
  if (s.players.length >= SQUAD_MAX) { const last = s.players.filter((p) => !isWritten(storyId(p))).sort((a, b) => a.overall - b.overall)[0]; if (!last) return; s.players = s.players.filter((p) => p !== last); delete s.trust[storyId(last)]; }
  player.morale = 65;
  s.players.push(player);
  s.trust[storyId(player)] = 50;
  s.about[storyId(player)] = { job, reason, since: (s.year - 1) * 4 + PARTS.indexOf(s.part) };
  note(s, [`${player.firstName} ${player.lastName} ist jetzt einer von uns.`, `${player.firstName} ${player.lastName} is one of us now.`]);
}

// --- Matches ----------------------------------------------------------------------------------------------------------------

/** The whistle without its pea: a lost tournament match, once a year, and never one that was given away. */
const mayRepeat = (s: StoryState, match: StoryMatch, facts: MatchFacts): boolean => ruleOf(s, 'again') > 0 && lost(facts) && !facts.forfeit && (match.kind === 'tournament' || match.kind === 'final') && s.flags['whistled'] !== s.year && !match.id.endsWith('-again');

/** Who may not start: men who are out, and by the rule of two out of three. */
export function barred(s: StoryState, match: StoryMatch): Set<string> {
  const out = new Set(Object.keys(s.out).filter((id) => isOut(s, id)));
  if (match.kind !== 'friendly' && match.kind !== 'cage' && s.tournament?.rule === 'two-of-three') for (const [id, starts] of Object.entries(s.cupStarts)) if (starts >= 2 && byId(s.players, id)?.positionGroup !== 'GK') out.add(id);
  return out;
}

export function lineupFor(s: StoryState, match: StoryMatch): string[] {
  const slots = match.small ? SMALL_SLOTS : fullSlots(STYLE_PLAN[s.style].formation), chosen = match.small ? s.lineups.small : s.lineups.full, full = fillLineup(s.players, slots, chosen, barred(s, match));
  // Better a man with a bandage than ten on the pitch.
  return full.length === slots.length ? full : fillLineup(s.players, slots, full);
}

function afterMatch(world: SchoolWorld, s: StoryState, match: StoryMatch, facts: MatchFacts): void {
  const rng = stream(s, 'after'), changes: Change[] = [], win = won(facts), loss = lost(facts), rival = match.schoolId === RIVAL_SCHOOL, cup = match.kind === 'tournament' || match.kind === 'final';
  s.records.push({ year: s.year, part: s.part, schoolId: match.schoolId, kind: match.kind, goals: facts.goals, against: facts.against, won: win, drawn: !win && !loss });
  if (!s.known.includes(match.schoolId)) s.known.push(match.schoolId);
  if (win) s.beaten[match.schoolId] = s.year;
  const quiet = (s.rules.includes('grim') ? 2 : 1) * (ruleOf(s, 'morale') || 1);
  const swing = (win ? MATCH_MOOD.won + builtFor(s, 'stand') + (facts.goals - facts.against >= 3 ? MATCH_MOOD.big : 0) : loss ? (MATCH_MOOD.lost - (facts.against - facts.goals >= 3 ? MATCH_MOOD.big : 0)) * quiet : MATCH_MOOD.drawn) * (cup ? 1 : 0.6) + (match.kind === 'cage' && loss ? STOPS.cage.lostMood * quiet : 0);
  if (Math.round(swing)) { mood(s, Math.round(swing)); changes.push({ what: 'mood', by: Math.round(swing) }); }
  // Experience: nearly as much from a defeat as from a win.
  const lesson = facts.forfeit ? 0 : (match.small ? LESSON.small : LESSON.full) * builtFor(s, 'gym') * (win ? 1.08 : 1) * (cup ? 1 : 1.25);
  for (const p of s.players) {
    const id = storyId(p), on = facts.played.includes(id), plan = DRILLS.find((d) => d.id === p.positionGroup)!;
    const before = p.overall;
    for (const key of [...plan.key, rng.pick(['passing', 'dribbling', 'stamina', 'pace', 'defending'] as const)]) grow(p, key, on ? lesson : lesson * 0.35, rng);
    if (p.overall > before && on) changes.push({ what: 'grow', who: id, by: p.overall - before });
    if (on) p.fitness = clamp(facts.ending[id] ?? p.fitness - 24, 10, 100);
  }
  for (const id of Object.keys(s.out)) { s.out[id]--; if (s.out[id] <= 0) letIn(s, id); }
  for (const hurt of facts.injured) { const rounds = hurt.rounds - (ruleOf(s, 'sweep') ? 1 : 0); if (byId(s.players, hurt.id) && rounds > 0) { keepOut(s, hurt.id, rounds, 'hurt'); changes.push({ what: 'injury', who: hurt.id, by: rounds }); } }
  for (const red of facts.reds) if (byId(s.players, red) && cup && !ruleOf(s, 'sweep')) keepOut(s, red, 1, 'red');
  for (let i = 0; i < facts.started.length; i++) for (let k = i + 1; k < facts.started.length; k++) { const key = pair(facts.started[i], facts.started[k]); s.links[key] = Math.min(1, (s.links[key] ?? 0) + (match.small ? 0.045 : 0.03)); }
  if (rival) {
    const r = s.rival, scored = facts.scorers.filter((x) => x.id === 'hero').length;
    r.scored += scored; r.saved += facts.heroSaved; if (win) r.won++; else if (loss) r.lost++;
    const respect = facts.forfeit ? -4 : scored * 5 + (win ? 4 : 2) + (facts.reds.length ? 0 : 1), friction = facts.reds.length * 8 + facts.missedPenalties * 2 + (facts.heroSaved >= 4 ? 3 : 0);
    r.respect = clamp(r.respect + respect, 0, 100); r.friction = clamp(r.friction + friction, 0, 100);
    changes.push({ what: 'respect', by: respect }); if (friction) changes.push({ what: 'friction', by: friction });
  }
  for (const id of facts.played) count(s, 'plays', id, changes, cup);
  for (const id of facts.started) { if (cup) s.cupStarts[id] = (s.cupStarts[id] ?? 0) + 1; count(s, 'starts', id, changes, cup); }
  for (const scorer of facts.scorers) if (scorer.id === 'hero') count(s, 'scores', null, changes, cup);
  for (const id of facts.assists) count(s, 'assists', id, changes, cup);
  if (win && cup) count(s, 'wins', null, changes);
  if (facts.scorers.some((x) => x.id === 'gustl')) s.flags['gustl-scored'] = 1;
  s.tonic = [];
  if (cup) {
    closeRound(s.tournament!, { goals: facts.goals, against: facts.against, pens: facts.shootout, reds: facts.reds.length }, (id) => cupStrength(world, s, id), hash32(`${s.word}|${s.run}|${s.year}`));
    if (s.tournament!.place === undefined && !facts.forfeit) { const back = (BREAK.strength + builtFor(s, 'canteen')) * (s.tournament!.rule === 'short-break' || s.rules.includes('hurry') ? 0.5 : 1) * (ruleOf(s, 'pause') ? 2 : 1); for (const p of s.players) p.fitness = clamp(p.fitness + back, 0, 100); }
  } else if (!facts.forfeit) tire(s, 6);
  const text = report(world, s, match, facts, rng);
  s.chronicle.push({ year: s.year, part: s.part, school: match.schoolId, text });
  s.waiting.push({ is: 'report', facts, match, text, changes });
  if (!facts.forfeit) queueMoment(world, s, 'after', { facts: factNames(s, facts, match), school: match.schoolId });
  if (match.kind === 'cage' && (win || (ruleOf(s, 'offers') && !facts.forfeit))) offerFinds(s, rng);
  if (cup) s.waiting.push({ is: 'standings' });
}

const pair = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

// --- Promises ---------------------------------------------------------------------------------------------------------------

/** Counts something for the open promises. Outside of tournaments only promises for the whole year count. */
function count(s: StoryState, what: string, who: string | null, changes: Change[], inCup = true): void {
  for (const open of s.promises) {
    const spec = promiseOf(open.id)!;
    if (open.state !== 'open' || spec.counts !== what || (who !== null && who !== open.to) || (spec.until === 'cup' && !inCup)) continue;
    if (++open.have === open.need) settleOne(s, open, true, changes);
  }
}

function settleOne(s: StoryState, open: StoryState['promises'][number], kept: boolean, changes: Change[]): void {
  open.state = kept ? 'kept' : 'broken';
  s.flags[`${kept ? 'kept' : 'broke'}:${open.id}`] = 1;
  delete s.flags[`${kept ? 'broke' : 'kept'}:${open.id}`];
  s.flags[kept ? 'kept-any' : 'broke-any'] = (s.flags[kept ? 'kept-any' : 'broke-any'] ?? 0) + 1;
  s.trust[open.to] = clamp((s.trust[open.to] ?? 50) + (kept ? 14 : -16), 0, 100);
  changes.push({ what: 'promise', who: open.to, key: open.id, by: kept ? 1 : -1 });
  // He says what he thinks of it, after whatever is being shown at the moment.
  if (!byId(s.players, open.to)) return;
  const scene = `${kept ? 'kept' : 'broke'}:${open.id}`;
  s.seen[scene] = s.step;
  s.chronicle.push({ year: s.year, part: s.part, scene, cast: [] });
  s.waiting.push({ is: 'scene', scene, cast: [] });
}

function settlePromises(s: StoryState, at: 'cup' | 'year', changes: Change[]): void {
  for (const open of s.promises) if (open.state === 'open' && ((at === 'year' && open.until.year <= s.year) || (open.until.year === s.year && open.until.part === s.part && promiseOf(open.id)!.until === 'cup'))) settleOne(s, open, false, changes);
}

// --- Scenes -----------------------------------------------------------------------------------------------------------------

/** Whether a scene could not come any later: its year and its part of the year end now, or it is about the match just played. */
export function lastChance(s: StoryState, scene: Scene): boolean {
  const when = scene.when;
  if (when?.facts?.length) return true;
  const year = typeof when?.year === 'number' ? when.year : when?.year?.[1], parts = when?.part ? [when.part].flat() : PARTS, once = scene.moment === 'yearStart' || scene.moment === 'yearEnd';
  return year === s.year && (once || PARTS.indexOf(s.part) >= Math.max(...parts.map((part) => PARTS.indexOf(part as StoryState['part']))));
}

/** All scenes of a moment that could be played now. */
export function playable(s: StoryState, moment: Moment, around: Parameters<typeof holds>[2] = {}, stop?: Stop): Scene[] {
  return SCENES.filter((scene) => scene.moment === moment && !(scene.once && s.seen[scene.id] !== undefined) && (!stop || !scene.at || scene.at.includes(stop.place)) && holds(s, scene.when, around) && speakersHere(s, scene) && !s.waiting.some((w) => w.is === 'scene' && w.scene === scene.id));
}

/** Steps after which something may be said again after a match or a tournament. Before that, nobody says anything: better than the same twice. */
const RESTED = 160;

function queueMoment(world: SchoolWorld, s: StoryState, moment: Moment, around: Parameters<typeof holds>[2] = {}, stop?: Stop): void {
  const rng = stream(s, `scene-${moment}`), ready = playable(s, moment, around, stop), must = ready.filter((scene) => scene.must);
  // Small talk after a match is not wanted every time; what must be said always is.
  const quiet = moment === 'after' && !must.length && rng.bool(0.25);
  let told = 0;
  for (let guard = 0, pool = must.length ? must : quiet ? [] : moment === 'after' || moment === 'afterCup' ? ready.filter((scene) => s.step - (s.memory[scene.id] ?? -RESTED) >= RESTED) : ready; guard < 12 && pool.length; guard++) {
    const scene = choose(rng, pool, s.memory, s.step, 90), cast = scene && castOf(s, scene, rng);
    pool = pool.filter((other) => other !== scene);
    if (!scene || !cast) continue;
    if (!told++) enter(world, s, scene, cast, around.school);
    else { s.waiting.push({ is: 'due', scene: scene.id, cast, school: around.school }); }
    // What can still be told another day waits; what belongs to this day is told today.
    pool = must.length && told < 4 ? pool.filter((other) => lastChance(s, other)) : [];
  }
  if (told) return;
  if (moment === 'event') { const fallback = choose(rng, playable(s, 'event', around), s.memory, s.step, 90), cast = fallback && castOf(s, fallback, rng); if (fallback && cast) enter(world, s, fallback, cast, around.school); }
}

const occasion = (id: string): string => id.replace(/-[bcd]$/, '');
const versionsOf = (scene: Scene): string[] => SCENES.filter((other) => other !== scene && !other.must && occasion(other.id) === occasion(scene.id)).map((other) => other.id);

function enter(world: SchoolWorld, s: StoryState, scene: Scene, cast: string[], school?: string, front = false): void {
  s.seen[scene.id] = s.step;
  s.memory[scene.id] = s.step + ((scene.rest ?? 90) - 90);
  // Another version of the same occasion waits at least until this tournament is over.
  for (const id of versionsOf(scene)) s.memory[id] = Math.max(s.memory[id] ?? -Infinity, s.step - RESTED + 30);
  if (s.onlyFootball && !scene.choices) { s.chronicle.push({ year: s.year, part: s.part, scene: scene.id, cast, school }); run(world, s, scene.then ?? [], cast, []); return; }
  if (!scene.choices) s.chronicle.push({ year: s.year, part: s.part, scene: scene.id, cast, school });
  const item: Extract<Waiting, { is: 'scene' }> = { is: 'scene', scene: scene.id, cast, school };
  if (front) s.waiting.unshift(item); else s.waiting.push(item);
  if (!scene.choices && scene.then) { item.changes = []; run(world, s, scene.then, cast, item.changes); }
}

function pick(world: SchoolWorld, s: StoryState, item: Extract<Waiting, { is: 'scene' }>, index: number): boolean {
  const scene = sceneOf(item.scene)!, choice = scene.choices?.[index];
  if (!choice || !holds(s, choice.when, { school: item.school })) return false;
  const changes: Change[] = [], luck = choice.risk ? stream(s, 'risk').next() * 100 < choice.risk.odds : undefined;
  item.picked = index;
  if (luck !== undefined) item.luck = luck;
  run(world, s, [...(scene.then ?? []), ...(choice.then ?? []), ...(choice.risk ? (luck ? choice.risk.good : choice.risk.bad) : [])], item.cast, changes);
  item.changes = changes;
  s.chronicle.push({ year: s.year, part: s.part, scene: scene.id, cast: item.cast, school: item.school, picked: index, luck });
  if (!choice.lines?.length && !choice.risk && !changes.length) s.waiting.shift();
  return true;
}

const note = (s: StoryState, text: [string, string]): void => { s.chronicle.push({ year: s.year, part: s.part, text }); };
const whoIs = (who: Who | PositionGroup | 'all', cast: readonly string[]): string => (who === 'A' ? cast[0] : who === 'B' ? cast[1] : who === 'C' ? cast[2] : who);

/** Carries out the consequences of a scene. What changed is added to `changes`. */
export function run(world: SchoolWorld, s: StoryState, effects: readonly Effect[], cast: readonly string[], changes: Change[]): void {
  const rng = stream(s, `effect-${changes.length}`);
  for (const e of effects) {
    if ('mood' in e) { mood(s, e.mood); changes.push({ what: 'mood', by: e.mood }); }
    else if ('strength' in e) { tire(s, e.strength); changes.push({ what: 'strength', by: e.strength }); }
    else if ('marks' in e) { s.marks = clamp(s.marks + e.marks, 0, 100); changes.push({ what: 'marks', by: e.marks }); }
    else if ('bricks' in e) { s.bricks = Math.max(0, s.bricks + e.bricks); changes.push({ what: 'bricks', by: e.bricks }); }
    else if ('trust' in e) { const id = whoIs(e.trust, cast); if (byId(s.players, id)) { s.trust[id] = clamp((s.trust[id] ?? 50) + e.by, 0, 100); changes.push({ what: 'trust', who: id, by: e.by }); } }
    else if ('respect' in e) { s.rival.respect = clamp(s.rival.respect + e.respect, 0, 100); changes.push({ what: 'respect', by: e.respect }); }
    else if ('friction' in e) { s.rival.friction = clamp(s.rival.friction + e.friction, 0, 100); changes.push({ what: 'friction', by: e.friction }); }
    else if ('flag' in e) s.flags[e.flag] = e.to ?? 1;
    else if ('promise' in e) {
      const spec = promiseOf(e.promise)!;
      s.promises = s.promises.filter((p) => p.id !== e.promise || p.state !== 'open');
      s.promises.push({ id: e.promise, to: e.to, year: s.year, part: s.part, need: spec.need, have: 0, until: { year: s.year, part: spec.until === 'year' ? 'summer' : s.part }, state: 'open' });
      changes.push({ what: 'promise', who: e.to, key: e.promise, by: 0 });
    }
    else if ('grow' in e) {
      const who = whoIs(e.grow, cast);
      for (const p of s.players) if (who === 'all' || who === p.positionGroup || who === storyId(p)) { p.attributes[e.key] = clamp(p.attributes[e.key] + e.by, 20, 99); p.overall = computeOverall(p.attributes, p.positionGroup); }
      changes.push({ what: 'grow', who, key: e.key, by: e.by });
    }
    else if ('trait' in e) { const p = byId(s.players, whoIs(e.trait, cast)); if (p && !p.traitIds.includes(e.id)) { p.traitIds.push(e.id); changes.push({ what: 'trait', who: storyId(p), key: e.id }); } }
    else if ('tame' in e) { const p = byId(s.players, whoIs(e.tame, cast)), quirk = p?.dna?.quirks?.find((q) => !q.tamed); if (p && quirk) { quirk.tamed = true; changes.push({ what: 'tamed', who: storyId(p), key: quirk.id }); } }
    else if ('link' in e) { const [a, b] = e.link.map((w) => whoIs(w, cast)), key = pair(a, b); s.links[key] = clamp((s.links[key] ?? 0) + e.by, 0, 1); changes.push({ what: 'link', who: a, key: b, by: Math.round(e.by * 100) }); }
    else if ('find' in e) { if (e.find === 'offer') offerFinds(s, rng); else if (!s.finds.includes(e.find)) { takeFind(s, e.find); changes.push({ what: 'find', key: e.find }); } }
    else if ('plan' in e) { if (!s.styles.includes(e.plan)) { s.styles.push(e.plan); changes.push({ what: 'plan', key: e.plan }); } }
    else if ('leaves' in e) leave(s, whoIs(e.leaves, cast), e.why, changes);
    else if ('back' in e) { const gone = s.gone.find((g) => g.id === e.back); if (gone && !byId(s.players, e.back)) { const p = structuredClone(gone.player); p.fitness = 90; p.morale = 70; const lift = Math.max(0, average(s.players) - p.overall); for (const key of ['passing', 'stamina', 'pace', 'physical', 'shooting', 'defending'] as const) p.attributes[key] = clamp(p.attributes[key] + Math.round(lift * 0.7), 20, 99); p.overall = computeOverall(p.attributes, p.positionGroup); s.players.push(p); s.gone = s.gone.filter((g) => g !== gone); s.trust[e.back] = 66; changes.push({ what: 'joins', who: e.back }); } }
    else if ('out' in e) { const id = whoIs(e.out, cast); if (byId(s.players, id)) { keepOut(s, id, e.rounds, 'away'); changes.push({ what: 'injury', who: id, by: e.rounds }); } }
    else if ('nextYear' in e) { s.flags[`next-${e.nextYear}`] = 1; changes.push({ what: 'next', key: e.nextYear }); }
    else if ('points' in e) { s.points = Math.max(0, s.points + e.points); changes.push({ what: 'points', by: e.points }); }
    else if ('tonic' in e) { s.tonic.push({ id: 'scene', attribute: e.tonic, by: e.by, group: e.group }); changes.push({ what: 'grow', who: e.group, key: `${e.tonic}:next`, by: e.by }); }
    else if ('scene' in e) { const scene = sceneOf(e.scene)!; if (speakersHere(s, scene)) { const more = castOf(s, scene, rng); if (more) enter(world, s, scene, scene.cast?.length ? [...cast, ...more].slice(0, 3) : [...cast]); } }
  }
}

function leave(s: StoryState, id: string, why: StoryState['gone'][number]['why'], changes: Change[]): void {
  const player = byId(s.players, id);
  if (!player) return;
  s.players = s.players.filter((p) => p !== player);
  s.gone.push({ id, player, year: s.year, why });
  // The last of those who came along the way; the written ones are never forgotten.
  const strangers = s.gone.filter((g) => !isWritten(g.id));
  if (strangers.length > 8) s.gone = s.gone.filter((g) => g !== strangers[0]);
  for (const open of s.promises) if (open.state === 'open' && open.to === id) settleOne(s, open, false, changes);
  delete s.trust[id];
  letIn(s, id);
  for (const key of Object.keys(s.links)) if (key.split('|').includes(id)) delete s.links[key];
  changes.push({ what: 'leaves', who: id });
}
