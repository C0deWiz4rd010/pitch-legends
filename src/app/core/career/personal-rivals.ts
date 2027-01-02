import { RIVAL_BEATEN, RIVAL_ENDS, RIVAL_TEXT } from '../../data/personal-rivals';
import type { MatchResult, Side } from '../../models/match.model';
import type { Team } from '../../models/team.model';
import { clamp } from '../util';
import { hash32 } from '../visual-identity';

/** What a man of another club has to do to us before we remember his name. */
export type RivalCause = 'brace' | 'late' | 'wall' | 'spell';
export interface PersonalRival {
  playerId: string; name: string; clubId: string;
  cause: RivalCause; n: number;
  /** The man of ours it happened to. */
  oursId: string; ours: string;
  /** 0 to 100. It cools from week to week; at nothing he is an opponent like any other. */
  heat: number;
  since: { season: number; week: number };
  /** Meetings since then. */
  met: number; beaten: number;
}
export interface RivalNews { playerId: string; text: [de: string, en: string] }

export const RIVALS_MAX = 5;
export const RIVAL_COOL = 2;
const START: Record<RivalCause, number> = { brace: 46, late: 54, wall: 48, spell: 34 };

interface When { season: number; week: number }

/** Reads one played match of our club and says who is a rival now. Nothing is changed in place and no chance of the match is used. */
export function rivalsAfter(before: readonly PersonalRival[], result: MatchResult, own: Team, opponent: Team, when: When): { rivals: PersonalRival[]; news: RivalNews[] } {
  const side: Side = result.homeTeamId === own.id ? 'home' : 'away', mine = side === 'home' ? result.homeScore : result.awayScore, theirs = side === 'home' ? result.awayScore : result.homeScore, news: RivalNews[] = [];
  const won = mine > theirs || (mine === theirs && result.shootout?.winner === side), rivals = before.map((rival) => ({ ...rival }));
  const deeds = deedsOf(result, side, opponent), there = new Set(opponent.players.filter((p) => result.ratings[p.id] !== undefined || deeds.some((deed) => deed.playerId === p.id)).map((p) => p.id));

  for (const rival of rivals) {
    if (rival.clubId !== opponent.id || !there.has(rival.playerId)) continue;
    rival.met++;
    if (won && !deeds.some((deed) => deed.playerId === rival.playerId)) {
      rival.beaten++;
      rival.heat = clamp(rival.heat - 14, 0, 100);
      news.push({ playerId: rival.playerId, text: fill(pick(RIVAL_BEATEN, `${rival.playerId}|${result.fixtureId ?? result.id}`), rival) });
    }
  }
  for (const deed of deeds) {
    const man = opponent.players.find((p) => p.id === deed.playerId);
    if (!man) continue;
    const old = rivals.find((rival) => rival.playerId === man.id), ours = victimOf(result, own, deed.cause), name = `${man.firstName} ${man.lastName}`;
    if (!ours) continue;
    if (old) Object.assign(old, { cause: deed.cause, n: deed.n, oursId: ours.id, ours: ours.lastName, clubId: opponent.id, heat: clamp(old.heat + START[deed.cause] * 0.6, 0, 100) });
    else rivals.push({ playerId: man.id, name, clubId: opponent.id, cause: deed.cause, n: deed.n, oursId: ours.id, ours: ours.lastName, heat: START[deed.cause], since: { ...when }, met: 1, beaten: 0 });
    news.push({ playerId: man.id, text: fill(pick(RIVAL_TEXT[deed.cause].news, `${man.id}|${result.fixtureId ?? result.id}`), rivals.find((rival) => rival.playerId === man.id)!) });
  }
  return { rivals: rivals.filter((rival) => rival.heat > 0).sort((a, b) => b.heat - a.heat).slice(0, RIVALS_MAX), news };
}

/** At the end of a week: everything cools, and a rival who has moved is followed, welcomed or let go. */
export function rivalsNextWeek(before: readonly PersonalRival[], teams: readonly Team[], ownId: string): { rivals: PersonalRival[]; news: RivalNews[] } {
  const rivals: PersonalRival[] = [], news: RivalNews[] = [], own = teams.find((team) => team.id === ownId);
  for (const old of before) {
    const club = teams.find((team) => team.players.some((p) => p.id === old.playerId)), rival = { ...old, heat: clamp(old.heat - RIVAL_COOL, 0, 100) };
    // Our man may have been sold in the meantime; then the captain takes the matter over.
    if (own && !own.players.some((p) => p.id === rival.oursId)) { const next = own.players.find((p) => p.id === own.tactics.captainId) ?? own.players[0]; if (next) Object.assign(rival, { oursId: next.id, ours: next.lastName }); }
    if (!club) { news.push({ playerId: old.playerId, text: fill(RIVAL_ENDS.left, rival) }); continue; }
    if (club.id === ownId) { if (rival.oursId !== rival.playerId) news.push({ playerId: old.playerId, text: fill(RIVAL_ENDS.joined, rival) }); continue; }
    rival.clubId = club.id;
    if (rival.heat > 0) rivals.push(rival);
  }
  return { rivals, news };
}

/** Whom to look out for in the next match, for the lower third before kick-off. */
export function rivalBefore(rivals: readonly PersonalRival[], opponent: Team, fixtureId: string): { rival: PersonalRival; text: [de: string, en: string] } | null {
  const rival = rivals.filter((r) => r.clubId === opponent.id && opponent.players.some((p) => p.id === r.playerId)).sort((a, b) => b.heat - a.heat)[0];
  return rival ? { rival, text: fill(pick(RIVAL_TEXT[rival.cause].before, `${rival.playerId}|${fixtureId}`), rival) } : null;
}

interface Deed { playerId: string; cause: RivalCause; n: number }

/** At most one deed for each man, and the one that hurts most. */
function deedsOf(result: MatchResult, side: Side, opponent: Team): Deed[] {
  const goals = result.events.filter((event) => event.type === 'goal' && event.side !== side && !event.ownGoal && event.playerId), deeds: Deed[] = [], mine = side === 'home' ? result.homeScore : result.awayScore, theirs = side === 'home' ? result.awayScore : result.homeScore;
  const last = goals.at(-1);
  if (last && last.minute >= 85 && theirs - mine === 1) deeds.push({ playerId: last.playerId!, cause: 'late', n: Math.round(last.minute) });
  const count = new Map<string, number>();
  for (const goal of goals) count.set(goal.playerId!, (count.get(goal.playerId!) ?? 0) + 1);
  for (const [playerId, n] of count) if (n >= 2) deeds.push({ playerId, cause: 'brace', n });
  const keeper = opponent.players.find((p) => p.positionGroup === 'GK' && result.events.some((event) => event.type === 'save' && event.playerId === p.id)), saves = keeper ? result.events.filter((event) => event.type === 'save' && event.playerId === keeper.id).length : 0;
  if (keeper && saves >= 6 && mine <= 1) deeds.push({ playerId: keeper.id, cause: 'wall', n: saves });
  const best = result.manOfTheMatchId;
  if (best && theirs >= mine && opponent.players.some((p) => p.id === best) && (result.ratings[best] ?? 0) >= 8.5) deeds.push({ playerId: best, cause: 'spell', n: 1 });
  return deeds.filter((deed, i) => deeds.findIndex((other) => other.playerId === deed.playerId) === i);
}

/** The keeper for goals, the man with the most shots for a wall, the hardest working defender for a player who was everywhere. */
function victimOf(result: MatchResult, own: Team, cause: RivalCause): Team['players'][number] | undefined {
  const played = own.players.filter((p) => result.ratings[p.id] !== undefined), all = played.length ? played : own.players;
  const shots = (id: string): number => (result.shots ?? []).filter((shot) => shot.playerId === id).length;
  if (cause === 'wall') return [...all].sort((a, b) => shots(b.id) - shots(a.id) || Number(b.positionGroup === 'ATT') - Number(a.positionGroup === 'ATT') || b.overall - a.overall)[0];
  return all.find((p) => p.positionGroup === (cause === 'spell' ? 'DEF' : 'GK')) ?? all[0];
}

const pick = <T>(list: readonly T[], key: string): T => list[hash32(`rival|${key}`) % list.length];
const fill = (pair: readonly [string, string], rival: PersonalRival): [string, string] => pair.map((text) => text.replace('{name}', rival.name).replace('{ours}', rival.ours).replace('{n}', String(rival.n))) as [string, string];
