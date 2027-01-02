import { HOME_SCHOOL, RIVAL_KEEPERS, RIVAL_SCHOOL } from '../../data/story-mode/written-schools';
import type { SchoolStyle } from '../../data/story-mode/school-words';
import { createFormation } from '../../data/formations';
import { generateTeam } from '../../data/generators';
import { PHILOSOPHY_TACTICS } from '../../data/philosophies';
import type { MatchResult } from '../../models/match.model';
import type { PositionGroup } from '../../models/enums';
import type { Player } from '../../models/player.model';
import type { MatchFacts, StoryMatch, StoryState } from '../../models/story-mode.model';
import { Tactics, defaultTactics } from '../../models/tactics.model';
import type { Team } from '../../models/team.model';
import { smallSidedFormation, smallSidedTeam } from '../football/small-sided';
import { computeOverall } from '../ratings';
import type { EffectSpec } from '../rpg/effects';
import { School, SchoolWorld, schoolOf } from '../schoolworld/world';
import { Rng, clamp } from '../util';
import { hash32 } from '../visual-identity';
import { FIRST_NAMES } from '../../data/story-mode/first-names';
import { dress } from './dress';
import { ownFinds } from './rules';
import { bringTo, storyId } from './squad';

/** How each way of playing looks in the tactics of the game. */
export const STYLE_PLAN: Record<SchoolStyle, { formation: string; tactics: Partial<Tactics> }> = {
  balanced: { formation: '4-4-2', tactics: {} }, possession: { formation: '4-3-3', tactics: PHILOSOPHY_TACTICS.possession }, gegenpress: { formation: '4-2-3-1', tactics: PHILOSOPHY_TACTICS.gegenpress },
  counter: { formation: '4-4-2', tactics: PHILOSOPHY_TACTICS.counter }, 'low-block': { formation: '5-3-2', tactics: PHILOSOPHY_TACTICS['low-block'] }, wing: { formation: '4-3-3', tactics: { width: 'wide', passing: 'mixed', buildUp: 'balanced', tempo: 'fast', counterAttack: false } },
};
/**
 * What is left of a way of playing when five play against five. There, building up from the back hands over two goals a
 * match and a full press lets nobody breathe: measured over equal teams, the style alone decided between 14 and 86 %.
 */
export function smallTactics(t: Tactics): Tactics {
  return { ...t, buildUp: 'balanced', defensiveLine: 'medium', passing: 'short', tempo: 'fast', width: 'balanced', offsideTrap: false, pressing: 'medium', mentality: t.mentality === 'ultra-defensive' ? 'defensive' : t.mentality };
}
export const STYLES: readonly SchoolStyle[] = ['balanced', 'possession', 'gegenpress', 'counter', 'low-block', 'wing'];

const captainSpot: Record<SchoolStyle, PositionGroup> = { balanced: 'MID', possession: 'MID', gegenpress: 'MID', counter: 'ATT', 'low-block': 'DEF', wing: 'ATT' };

/** The same men every year, as strong as their school is then. */
export function theirTeam(school: School, strength: number, small: boolean, year = 1, borrowed: readonly Player[] = []): Team {
  const plan = STYLE_PLAN[school.style], rng = new Rng(hash32(`squad|${school.id}|${school.captain.lastName}`));
  const team = generateTeam(rng, { name: school.call.de, short: school.short, primary: school.primary, secondary: school.secondary }, strength, false, undefined, { id: `story-${school.id}`, cityId: 'story', managerId: `story-${school.id}`, worldSeed: hash32(`${school.id}|${school.captain.lastName}|names`) });
  dress(team);
  team.formation = createFormation(plan.formation);
  team.tactics = { ...defaultTactics(), ...plan.tactics };
  const names = rng.shuffle(FIRST_NAMES);
  for (const [i, player] of team.players.entries()) {
    player.firstName = names[i];
    player.age = Math.max(18, player.age);
    player.fitness = 100;
    player.morale = 65;
    if (player.positionGroup !== 'GK') for (const [key, by] of Object.entries(school.bias)) player.attributes[key as keyof typeof player.attributes] = clamp(player.attributes[key as keyof typeof player.attributes] + by, 20, 99);
    player.overall = computeOverall(player.attributes, player.positionGroup);
  }
  const captain = stand(team, captainSpot[school.style], school.captain, 6);
  if (school.id === RIVAL_SCHOOL) stand(team, 'GK', year > 5 ? RIVAL_KEEPERS.after : RIVAL_KEEPERS.voigt, 10);
  for (const man of borrowed) {
    const at = team.players.filter((p) => p !== captain && p.positionGroup === man.positionGroup).sort((a, b) => Number(b.position === man.position) - Number(a.position === man.position) || b.overall - a.overall)[0], copy = structuredClone(man);
    Object.assign(copy, { fitness: 100, morale: 65, kitNumber: at.kitNumber });
    bringTo(copy, Math.max(copy.overall, at.overall));
    team.players[team.players.indexOf(at)] = copy;
  }
  place(team, team.players);
  team.tactics.captainId = captain.id;
  if (!small) return team;
  const five = smallSidedTeam(team);
  five.tactics = smallTactics(five.tactics);
  return five;
}

/** Our men whom the rival has bought play for him from then on. */
export const poached = (state: Pick<StoryState, 'gone'>, schoolId: string): Player[] => (schoolId === RIVAL_SCHOOL ? state.gone.filter((g) => g.why === 'poached').map((g) => g.player) : []);

/** Puts a known man on the best place of his line, and makes him a little better than the rest. */
function stand(team: Team, group: PositionGroup, name: { firstName: string; lastName: string }, better: number): Player {
  const keys = { GK: ['goalkeeping', 'physical'], DEF: ['defending', 'physical'], MID: ['passing', 'stamina'], ATT: ['shooting', 'pace'] } as const;
  const man = team.players.filter((p) => p.positionGroup === group).sort((a, b) => b.overall - a.overall)[0];
  Object.assign(man, { firstName: name.firstName, lastName: name.lastName });
  for (const key of keys[group]) man.attributes[key] = clamp(man.attributes[key] + better, 20, 99);
  man.overall = computeOverall(man.attributes, man.positionGroup);
  return man;
}

function place(team: Team, players: readonly Player[]): void {
  const used = new Set<string>();
  const score = (p: Player, slot: Team['formation']['slots'][number]): number => p.overall + (p.position === slot.position ? 12 : p.altPositions.includes(slot.position) ? 9 : 0) - (groupFar(p, slot.position) ? 30 : 0);
  for (const slot of [...team.formation.slots].sort((a, b) => Number(b.position === 'GK') - Number(a.position === 'GK'))) {
    const best = players.filter((p) => !used.has(p.id)).sort((a, b) => score(b, slot) - score(a, slot))[0];
    slot.playerId = best?.id ?? null;
    if (best) used.add(best.id);
  }
}
const SIDE: Record<string, string> = { GK: 'GK', RB: 'DEF', RCB: 'DEF', CB: 'DEF', LCB: 'DEF', LB: 'DEF', RWB: 'DEF', LWB: 'DEF', CDM: 'MID', CM: 'MID', CAM: 'MID', RM: 'MID', LM: 'MID' };
const groupFar = (p: Player, position: string): boolean => p.positionGroup !== (SIDE[position] ?? 'ATT');

/** Our side for one match: the line-up of the day, with everything the year has put into their pockets. */
export function ourTeam(state: StoryState, match: StoryMatch, lineup: readonly string[]): Team {
  const rng = new Rng(hash32('story-home')), team = generateTeam(rng, { name: HOME_SCHOOL.call.de, short: HOME_SCHOOL.short, primary: HOME_SCHOOL.primary, secondary: HOME_SCHOOL.secondary }, 50, true, undefined, { id: 'story-home', cityId: 'story', managerId: 'story-home', worldSeed: 1 });
  dress(team);
  const fit = state.players.filter((p) => !(state.out[storyId(p)] > 0)), starters = lineup.map((id) => state.players.find((p) => storyId(p) === id)).filter((p): p is Player => !!p);
  const bench = fit.filter((p) => !starters.includes(p)).sort((a, b) => b.overall - a.overall).slice(0, match.small ? 3 : 7);
  const extra = bonuses(state);
  team.players = [...starters, ...bench].map((player) => {
    const copy = structuredClone(player), id = storyId(player), effects = [...extra.filter((e) => e.who === 'all' || e.who === copy.positionGroup || (e.who === 'hero' && id === 'hero')).flatMap((e) => e.effects)];
    copy.morale = clamp(Math.round(copy.morale + ((state.trust[id] ?? 50) - 50) * 0.24), 5, 100);
    copy.fitness = Math.round(copy.fitness);
    copy.injuryWeeks = 0;
    if (effects.length) copy.training = { mastery: {}, load: [0, 0, 0, 0], weekLoad: 0, buffs: [{ drillId: 'story', effects, season: 1, week: 1 }] } as NonNullable<Player['training']>;
    return copy;
  });
  team.formation = match.small ? smallSidedFormation() : createFormation(STYLE_PLAN[state.style].formation);
  team.formation.slots.forEach((slot, i) => { slot.playerId = starters[i]?.id ?? null; });
  const leader = ['hinnerk', 'hero'].map((id) => starters.find((p) => storyId(p) === id)).find((p) => p) ?? starters[0], hero = starters.find((p) => storyId(p) === 'hero');
  team.tactics = { ...defaultTactics(), ...STYLE_PLAN[state.style].tactics, captainId: leader?.id ?? null, penaltyTakerId: hero?.id ?? null, freeKickTakerId: null, cornerTakerId: null };
  if (match.small) team.tactics = smallTactics(team.tactics);
  const pairs = Object.entries(state.links).sort((a, b) => b[1] - a[1]), partners: NonNullable<Team['partners']> = {}, key = (id: string): string | undefined => starters.find((p) => storyId(p) === id)?.id;
  for (const [pair, strength] of pairs) {
    const [a, b] = pair.split('|').map(key);
    if (strength >= 0.25 && a && b && !partners[a] && !partners[b]) { partners[a] = { partnerId: b, strength: Math.min(1, strength) }; partners[b] = { partnerId: a, strength: Math.min(1, strength) }; }
  }
  team.partners = partners;
  return team;
}

/** Everything that works on the team besides the men themselves. */
export function bonuses(state: StoryState): { who: string; effects: readonly EffectSpec[] }[] {
  const finds = ownFinds(state), out: { who: string; effects: readonly EffectSpec[] }[] = [];
  for (const find of finds) {
    if (find.effects.length) out.push({ who: find.who, effects: find.effects });
    if (find.pair && state.finds.includes(find.with!)) out.push({ who: find.who, effects: find.pair.effects });
  }
  for (const tonic of state.tonic) out.push({ who: tonic.group, effects: [{ hook: tonic.attribute, op: 'add', value: tonic.by }] });
  return out;
}

export interface StoryKickoff {
  home: Team;
  away: Team;
  ourId: string;
  /** Ids of all our men in this match. */
  ours: readonly string[];
  side: 'home' | 'away';
  seed: number;
}

export function kickoff(world: SchoolWorld, state: StoryState, match: StoryMatch, lineup: readonly string[]): StoryKickoff {
  const school = schoolOf(world, match.schoolId), us = ourTeam(state, match, lineup), them = theirTeam(school, match.strength, match.small, state.year, poached(state, school.id)), home = match.home ? us : them;
  home.visuals.stadium.atmosphere = match.night ? 'night' : 'day';
  home.facilities.stadium = Math.min(5, state.tier + (match.kind === 'final' ? 1 : 0));
  if (match.derby) { us.rivalTeamIds = [them.id]; them.rivalTeamIds = [us.id]; }
  return { home, away: match.home ? them : us, ourId: us.id, ours: us.players.map((p) => p.id), side: match.home ? 'home' : 'away', seed: seedOf(state, match) };
}

export const seedOf = (state: Pick<StoryState, 'word' | 'run'>, match: Pick<StoryMatch, 'id'>): number => hash32(`${state.word}|${state.run}|${match.id}`);

/** Reads from the result of a match what the story wants to know. */
export function factsOf(result: MatchResult, kick: Pick<StoryKickoff, 'side' | 'ours'>, simulated = false): MatchFacts {
  const ours = kick.side, mine = ours === 'home' ? result.homeScore : result.awayScore, theirs = ours === 'home' ? result.awayScore : result.homeScore;
  const ids = new Set(kick.ours), id = (player: string | null | undefined): string => (player ?? '').replace(/^story-/, ''), goals = result.events.filter((e) => e.type === 'goal');
  const own = goals.filter((e) => e.side === ours && !e.ownGoal), part = Object.entries(result.participation ?? {}).filter(([player]) => ids.has(player));
  const hero = 'story-hero', theirSaves = result.events.filter((e) => e.type === 'save' && e.side !== ours);
  const awarded = result.events.filter((e) => e.messageKey === 'match.penalty' && e.side !== ours), missed = awarded.filter((e) => !own.some((g) => g.minute >= e.minute && g.minute <= e.minute + 2)).length;
  const scorerId = (e: (typeof goals)[number]): string => id(e.playerId);
  return {
    goals: mine, against: theirs, ...(result.shootout ? { shootout: result.shootout.winner === ours ? ('won' as const) : ('lost' as const) } : {}), extraTime: !!result.extraTime,
    scorers: own.map((e) => ({ id: scorerId(e), minute: Math.round(e.minute), late: e.minute >= 85 })), assists: Object.entries(result.contributions ?? {}).filter(([player]) => ids.has(player)).flatMap(([player, c]) => Array.from({ length: c.assists }, () => id(player))),
    started: part.filter(([, p]) => p.started).map(([player]) => id(player)), played: part.filter(([, p]) => p.minutes > 0 || p.started).map(([player]) => id(player)),
    reds: result.events.filter((e) => e.type === 'red' && e.side === ours).map((e) => id(e.playerId)), theirReds: result.events.filter((e) => e.type === 'red' && e.side !== ours).length,
    missedPenalties: missed, ownGoals: goals.filter((e) => e.ownGoal && e.side !== ours).length, cleanSheet: theirs === 0,
    heroSaved: (result.shots ?? []).filter((shot) => shot.playerId === hero && !shot.goal && theirSaves.some((e) => Math.abs(e.minute - shot.minute) <= 1)).length,
    best: result.manOfTheMatchId && ids.has(result.manOfTheMatchId) ? id(result.manOfTheMatchId) : null, injured: result.events.filter((e) => e.type === 'injury' && e.side === ours).map((e) => ({ id: id(e.playerId), rounds: 2 })),
    ending: Object.fromEntries(Object.entries(result.endingFitness ?? {}).filter(([player]) => ids.has(player)).map(([player, value]) => [id(player), value])), ...(simulated ? { simulated } : {}),
  };
}
