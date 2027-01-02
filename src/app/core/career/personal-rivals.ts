import { RIVAL_ENDS, RIVAL_HABITS, RIVAL_SECOND, RIVAL_TEXT, RIVAL_TITLES } from '../../data/personal-rivals';
import type { MatchResult, Side } from '../../models/match.model';
import type { Team } from '../../models/team.model';
import { clamp } from '../util';
import { hash32 } from '../visual-identity';
import { Pair, PeopleLog, fillPair, logFor, sayOnce } from './people-log';

/** What a man of another club has to do to us before we remember his name. */
export type RivalCause = 'brace' | 'late' | 'wall' | 'spell';
export interface PersonalRival {
  playerId: string; name: string; clubId: string;
  /** His latest deed: what it was, the number that goes with it, and the man of ours it happened to. */
  cause: RivalCause; n: number; oursId: string; ours: string;
  /** What he has done to us so far, added up. From `MARKS_RIVAL` on he is a rival, before that we only keep an eye on him and say nothing. */
  marks: number; rival: boolean;
  /** The thing everybody remembers about him; only rivals have one. */
  habit?: string;
  /** The deed happened in the last meeting. Only then may anybody say "last time". */
  fresh: boolean;
  /** What will be said about him before the next meeting, and whether that is his habit; only for rivals. */
  next?: { text: Pair; habit: boolean };
  /** 0 to 100. It cools from week to week; at nothing he is an opponent like any other. */
  heat: number;
  since: { season: number; week: number };
  /** Meetings with his club since then, and how many of them we won although he played. */
  met: number; beaten: number;
}
export interface RivalNews { playerId: string; title: [de: string, en: string]; text: [de: string, en: string] }
export interface RivalTurn { rivals: PersonalRival[]; news: RivalNews[]; log: PeopleLog }
interface When { season: number; week: number }
/** What makes a deed weigh more: it was a derby, or it threw us out of the cup. */
export interface Stakes { derby?: boolean; knockedOut?: boolean }

export const RIVALS_MAX = 5;
export const RIVALS_PER_SEASON = 3;
export const WATCHED_MAX = 10;
export const MARKS_RIVAL = 2;
export const RIVAL_COOL = 1;
/** So many wins over him, and the matter is settled. */
export const RIVAL_QUITS = 2;
/** Long enough for the return match, or a good two seasons for a rival. */
const HEAT_WATCHED = 26, HEAT_RIVAL = 60, HEAT_AGAIN = 25, HEAT_BEATEN = 14;

/**
 * Reads one played match of our club and says who is a rival now. One deed alone makes no rival unless it was a big one or a derby. There is one
 * line about it at most, and one new rival. Nothing is changed in place and no chance of the match is used.
 */
export function rivalsAfter(before: readonly PersonalRival[], result: MatchResult, own: Team, opponent: Team, when: When, past?: PeopleLog, stakes: Stakes = {}): RivalTurn {
  const side: Side = result.homeTeamId === own.id ? 'home' : 'away', mine = side === 'home' ? result.homeScore : result.awayScore, theirs = side === 'home' ? result.awayScore : result.homeScore, log = logFor(past, when.season), news: RivalNews[] = [], key = result.fixtureId ?? result.id;
  const won = mine > theirs || (mine === theirs && result.shootout?.winner === side), rivals = before.map((rival) => ({ ...rival })), deeds = won ? [] : deedsOf(result, side, opponent, stakes), onPitch = (id: string): boolean => result.ratings[id] !== undefined;

  for (const rival of rivals) {
    if (rival.clubId !== opponent.id) continue;
    rival.fresh = false;
    rival.met++;
  }
  const done: PersonalRival[] = [];
  for (const deed of deeds) {
    const man = opponent.players.find((p) => p.id === deed.playerId), ours = victimOf(result, own, deed.cause);
    if (!man || !ours) continue;
    const deedNow = { cause: deed.cause, n: deed.n, oursId: ours.id, ours: ours.lastName, clubId: opponent.id, fresh: true };
    let one = rivals.find((rival) => rival.playerId === man.id);
    if (one) Object.assign(one, deedNow, { marks: one.marks + deed.marks, heat: clamp(one.heat + HEAT_AGAIN, 0, 100) });
    else rivals.push(one = { playerId: man.id, name: `${man.firstName} ${man.lastName}`, ...deedNow, marks: deed.marks, rival: false, heat: HEAT_WATCHED, since: { ...when }, met: 1, beaten: 0 });
    done.push(one);
  }
  // One of them at most gets a line: first whoever becomes a rival, then a rival who did it again, then one we have beaten.
  const weigh = (a: PersonalRival, b: PersonalRival): number => b.marks - a.marks || a.playerId.localeCompare(b.playerId), named = log.named < RIVALS_PER_SEASON && done.filter((one) => !one.rival && one.marks >= MARKS_RIVAL).sort(weigh)[0];
  const tell = (one: PersonalRival, title: Pair, list: string, lines: readonly Pair[], more: readonly Pair[] = []): void => {
    const line = sayOnce(log, list, lines, `${one.playerId}|${key}`, sayable(one, own));
    if (line) news.push(newsOf(one, title, [[line[0], ...more.map(([de]) => de)].join(' '), [line[1], ...more.map(([, en]) => en)].join(' ')]));
  };
  if (named) {
    const taken = new Set(rivals.map((rival) => rival.habit)), habit = RIVAL_HABITS.map(({ id }) => ({ id, last: log.said.lastIndexOf(`habit.${id}`), turn: hash32(`${named.playerId}|${id}`) })).filter(({ id }) => !taken.has(id)).sort((a, b) => a.last - b.last || a.turn - b.turn)[0].id;
    // Of the first time nobody has said a word so far.
    const second = named.met > 1 ? [fillPair(RIVAL_SECOND[named.since.season === when.season ? 'week' : 'season'], { w: named.since.week })] : [];
    Object.assign(named, { rival: true, habit, heat: Math.max(named.heat, HEAT_RIVAL), since: { ...when } });
    log.named++;
    log.said = [...log.said.filter((id) => id !== `habit.${habit}`), `habit.${habit}`];
    tell(named, named.met > 1 ? RIVAL_TITLES.again : RIVAL_TITLES.named, named.cause, RIVAL_TEXT[named.cause].news, [...second, habitOf(named)!.first]);
  } else {
    const again = done.filter((one) => one.rival).sort(weigh)[0];
    if (again) tell(again, RIVAL_TITLES.again, again.cause, RIVAL_TEXT[again.cause].news);
  }
  const over = new Set<string>();
  if (won) for (const rival of rivals.filter((one) => one.clubId === opponent.id && onPitch(one.playerId)).sort((a, b) => b.heat - a.heat)) {
    rival.beaten++;
    rival.heat = clamp(rival.heat - HEAT_BEATEN, 0, 100);
    if (rival.beaten >= RIVAL_QUITS) over.add(rival.playerId);
    const end = over.has(rival.playerId) ? 'quits' : 'beaten';
    if (rival.rival && !news.length) tell(rival, RIVAL_TITLES[end], end, RIVAL_ENDS[end]);
  }
  const left = kept(rivals.filter((rival) => !over.has(rival.playerId)));
  // The line for the next time is chosen now: about the deed if it is fresh, later his habit and the old deed take turns.
  for (const rival of left) if (rival.rival && rival.clubId === opponent.id) {
    const { fresh, since } = RIVAL_TEXT[rival.cause], habit = !rival.fresh && !rival.next?.habit ? habitOf(rival) : undefined;
    const text = habit ? sayOnce(log, `later.${habit.id}`, habit.later, key) : sayOnce(log, `${rival.cause}.${rival.fresh ? 'fresh' : 'since'}`, rival.fresh ? fresh : since, `${rival.playerId}|${key}`, sayable(rival, own));
    if (text) rival.next = { text, habit: !!habit };
  }
  return { rivals: left, news, log };
}

/** At the end of a week: everything cools, and a rival who has moved is followed, welcomed or let go. */
export function rivalsNextWeek(before: readonly PersonalRival[], teams: readonly Team[], ownId: string, season = 0, past?: PeopleLog): RivalTurn {
  const rivals: PersonalRival[] = [], news: RivalNews[] = [], log = logFor(past, season), own = teams.find((team) => team.id === ownId);
  for (const old of before) {
    const club = teams.find((team) => team.players.some((p) => p.id === old.playerId)), rival = { ...old, heat: clamp(old.heat - RIVAL_COOL, 0, 100) }, end = club ? club.id === ownId ? 'joined' as const : null : 'left' as const;
    if (!end) {
      // "Last time" was when he still played for the others, and the line chosen since says it.
      if (rival.clubId !== club!.id) { rival.fresh = false; delete rival.next; }
      rival.clubId = club!.id;
      rivals.push(rival);
      continue;
    }
    const line = old.rival && own && sayOnce(log, end, RIVAL_ENDS[end], old.playerId, sayable(rival, own));
    if (line) news.push(newsOf(rival, RIVAL_TITLES[end], line));
  }
  return { rivals: kept(rivals), news, log };
}

/** Whom to look out for in the next match, somebody of the opponent's eleven. It says "last time" only about the last meeting, and names a man of ours only while he is ours. */
export function rivalBefore(rivals: readonly PersonalRival[], opponent: Team, own: Team): { rival: PersonalRival; text: [de: string, en: string] } | null {
  const eleven = new Set(opponent.formation.slots.map((slot) => slot.playerId));
  const rival = rivals.filter((one) => one.rival && one.clubId === opponent.id && eleven.has(one.playerId) && opponent.players.some((p) => p.id === one.playerId && p.injuryWeeks <= 0)).sort((a, b) => b.heat - a.heat || a.playerId.localeCompare(b.playerId))[0];
  if (!rival) return null;
  const fits = sayable(rival, own), line = rival.next && fits(rival.next.text) ? rival.next.text : [...(habitOf(rival)?.later ?? []), ...RIVAL_TEXT[rival.cause].since].find(fits);
  return line ? { rival, text: fillPair(line, wordsOf(rival)) } : null;
}

const habitOf = (rival: PersonalRival) => RIVAL_HABITS.find(({ id }) => id === rival.habit);
const wordsOf = (rival: PersonalRival) => ({ name: rival.name, ours: rival.ours, n: rival.n });
/** A line about a man of ours is only true while he is here. */
const sayable = (rival: PersonalRival, own: Team) => (line: Pair): boolean => !line[0].includes('{ours}') || own.players.some((p) => p.id === rival.oursId);
const newsOf = (rival: PersonalRival, title: Pair, text: Pair): RivalNews => ({ playerId: rival.playerId, title: fillPair(title, wordsOf(rival)), text: fillPair(text, wordsOf(rival)) });
/** The hottest few; whoever has cooled down is forgotten without a word. */
function kept(all: readonly PersonalRival[]): PersonalRival[] {
  const warm = all.filter((one) => one.heat > 0).sort((a, b) => b.heat - a.heat || a.playerId.localeCompare(b.playerId));
  return [...warm.filter((one) => one.rival).slice(0, RIVALS_MAX), ...warm.filter((one) => !one.rival).slice(0, WATCHED_MAX)];
}

interface Deed { playerId: string; cause: RivalCause; n: number; marks: number }

/** At most one deed for each man, and the one that hurts most. Only for a match we did not win: whoever scores twice and loses is no nightmare. */
function deedsOf(result: MatchResult, side: Side, opponent: Team, stakes: Stakes): Deed[] {
  const all = result.events.filter((event) => event.type === 'goal'), goals = all.filter((event) => event.side !== side && !event.ownGoal && event.playerId), deeds: Deed[] = [], mine = side === 'home' ? result.homeScore : result.awayScore, theirs = side === 'home' ? result.awayScore : result.homeScore, more = Number(!!stakes.derby) + Number(!!stakes.knockedOut);
  const last = goals.at(-1), minute = Math.round(last?.minute ?? 0);
  // The winner and the last goal of all: after it nothing came.
  if (last && last === all.at(-1) && last.minute >= 85 && theirs - mine === 1) deeds.push({ playerId: last.playerId!, cause: 'late', n: minute, marks: minute >= 90 ? 2 : 1 });
  const count = new Map<string, number>();
  for (const goal of goals) count.set(goal.playerId!, (count.get(goal.playerId!) ?? 0) + 1);
  for (const [playerId, n] of count) if (n >= 2) deeds.push({ playerId, cause: 'brace', n, marks: n >= 3 ? 2 : 1 });
  const keeper = opponent.players.find((p) => p.positionGroup === 'GK' && result.events.some((event) => event.type === 'save' && event.playerId === p.id)), saves = keeper ? result.events.filter((event) => event.type === 'save' && event.playerId === keeper.id).length : 0;
  if (keeper && saves >= 6 && mine <= 1) deeds.push({ playerId: keeper.id, cause: 'wall', n: saves, marks: saves >= 9 ? 2 : 1 });
  const best = result.manOfTheMatchId;
  // The lines of a spell are about a man one has to shadow, not about a keeper.
  if (best && opponent.players.some((p) => p.id === best && p.positionGroup !== 'GK') && (result.ratings[best] ?? 0) >= 8.5) deeds.push({ playerId: best, cause: 'spell', n: 1, marks: 1 });
  return deeds.sort((a, b) => b.marks - a.marks).filter((deed, i) => deeds.findIndex((other) => other.playerId === deed.playerId) === i).map((deed) => ({ ...deed, marks: deed.marks + more }));
}

/** The keeper for goals, the man with the most shots for a wall, the hardest working defender for a player who was everywhere. */
function victimOf(result: MatchResult, own: Team, cause: RivalCause): Team['players'][number] | undefined {
  const played = own.players.filter((p) => result.ratings[p.id] !== undefined), all = played.length ? played : own.players;
  const shots = (id: string): number => (result.shots ?? []).filter((shot) => shot.playerId === id).length;
  if (cause === 'wall') return [...all].sort((a, b) => shots(b.id) - shots(a.id) || Number(b.positionGroup === 'ATT') - Number(a.positionGroup === 'ATT') || b.overall - a.overall)[0];
  return all.find((p) => p.positionGroup === (cause === 'spell' ? 'DEF' : 'GK')) ?? all[0];
}
