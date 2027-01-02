import type { GameState } from '../../models/game.model';
import type { MatchResult } from '../../models/match.model';
import type { Team } from '../../models/team.model';
import { clamp } from '../util';
import { retiringPlayers } from './lifecycle';
import type { Pair } from './people-log';
import { rivalBefore, rivalsAfter, rivalsNextWeek } from './personal-rivals';
import { ArcEffect, answerArc, arcsAfterMatch, arcsNextWeek, offerArc } from './story-arcs';

/** What the paper prints about the people of the career. */
export interface PeopleNews { title: Pair; text: Pair }

const ownTeam = (game: GameState): Team | undefined => game.teams.find((team) => team.id === game.clubId);

function feel(game: GameState, effects: readonly ArcEffect[]): void {
  const squad = ownTeam(game)?.players ?? [];
  for (const { playerId, morale } of effects) {
    const man = squad.find((player) => player.id === playerId);
    if (man) man.morale = clamp(man.morale + morale, 15, 100);
  }
}

/** One match of the managed club, league or cup, was played. Changes the career in place. */
export function peopleAfterMatch(game: GameState, result: MatchResult, own: Team, opponent: Team, competition: 'league' | 'cup'): PeopleNews[] {
  const when = { season: game.league.season, week: game.league.currentWeek }, home = result.homeTeamId === own.id, mine = home ? result.homeScore : result.awayScore, theirs = home ? result.awayScore : result.homeScore;
  const knockedOut = competition === 'cup' && (theirs > mine || (theirs === mine && result.shootout?.winner === (home ? 'away' : 'home')));
  const rivals = rivalsAfter(game.personalRivals ?? [], result, own, opponent, when, game.peopleLog, { derby: own.rivalTeamIds.includes(opponent.id), knockedOut });
  const story = arcsAfterMatch(game.arcs ?? [], result, own, when, rivals.log);
  game.personalRivals = rivals.rivals;
  game.arcs = story.arcs;
  game.peopleLog = story.log;
  feel(game, story.effects);
  return [...rivals.news, ...story.news];
}

/** A week has passed, or the summer: who has moved, who remembers, and who has something to ask. Changes the career in place. */
export function peopleNextWeek(game: GameState): PeopleNews[] {
  const own = ownTeam(game), when = { season: game.league.season, week: game.league.currentWeek };
  if (!own) return [];
  const rivals = rivalsNextWeek(game.personalRivals ?? [], game.teams, game.clubId, when.season, game.peopleLog), story = arcsNextWeek(game.arcs ?? [], own, when, rivals.log);
  const fresh = offerArc(story.arcs, own, { ...when, seed: game.world.seed, weeksLeft: game.league.totalWeeks - when.week, retiring: new Set(retiringPlayers(game).map(({ player }) => player.id)) });
  game.personalRivals = rivals.rivals;
  game.arcs = fresh ? [...story.arcs, fresh] : story.arcs;
  game.peopleLog = story.log;
  feel(game, story.effects);
  return [...rivals.news, ...story.news];
}

/** The answer to the open question of a player. */
export function answerPeople(game: GameState, yes: boolean): void {
  const answer = answerArc(game.arcs ?? [], yes);
  game.arcs = answer.arcs;
  feel(game, answer.effects);
}

/** Another club: its men know nothing of the old grudges and promises. What was said stays said. */
export function leavePeople(game: GameState): void {
  delete game.personalRivals;
  delete game.arcs;
}

/** The man to look out for in a match against this club. */
export function rivalOf(game: GameState, opponentId: string): ReturnType<typeof rivalBefore> {
  const own = ownTeam(game), opponent = game.teams.find((team) => team.id === opponentId);
  return own && opponent ? rivalBefore(game.personalRivals ?? [], opponent, own) : null;
}
