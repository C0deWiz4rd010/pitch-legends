import { hash32 } from '../../core/visual-identity';
import type { Fixture } from '../../models/league.model';
import type { Player } from '../../models/player.model';
import type { Team } from '../../models/team.model';
import type { ManId } from './stage/title-parts';

type Pick = (de: string, en: string) => string;
export interface Person { id: string; name: string; number: number; fact: string }

const games = (player: Player) => (player.career?.appearances ?? 0) + player.seasonStats.appearances;
const goals = (player: Player) => (player.career?.goals ?? 0) + player.seasonStats.goals;

/** Whoever can play on Saturday stands in the tunnel: captain, star, the oldest, the youngest and the keeper. Nobody stands there twice. */
export function menInTunnel(team: Team, pick: Pick): Partial<Record<ManId, Person>> {
  const fit = team.players.filter((player) => player.injuryWeeks <= 0), taken = new Set<string>(), men: Partial<Record<ManId, Person>> = {};
  const call = (id: ManId, player: Player | undefined, fact: (one: Player) => string) => {
    if (!player) return;
    taken.add(player.id);
    men[id] = { id: player.id, name: player.lastName || player.firstName, number: player.kitNumber, fact: fact(player) };
  };
  const field = () => fit.filter((player) => player.positionGroup !== 'GK' && !taken.has(player.id));
  const best = (list: Player[], worth: (one: Player) => number) => list.reduce<Player | undefined>((a, b) => (a && worth(a) >= worth(b) ? a : b), undefined);
  const scored = (player: Player) => goals(player) ? pick(`${goals(player)} ${goals(player) === 1 ? 'Tor' : 'Tore'}`, `${goals(player)} ${goals(player) === 1 ? 'goal' : 'goals'}`) : pick(`Stärke ${player.overall}`, `rated ${player.overall}`);
  call('captain', fit.find((player) => player.id === team.tactics.captainId) ?? best(field(), (one) => one.age + one.overall), (one) => pick(`Kapitän, Stärke ${one.overall}`, `Captain, rated ${one.overall}`));
  call('keeper', best(fit.filter((player) => player.positionGroup === 'GK' && !taken.has(player.id)), (one) => one.overall), (one) => one.seasonStats.cleanSheets ? pick(`${one.seasonStats.cleanSheets}-mal zu null`, `${one.seasonStats.cleanSheets} clean sheets`) : pick(`Torwart, Stärke ${one.overall}`, `Keeper, rated ${one.overall}`));
  call('joker', best(field(), (one) => one.overall + one.form), scored);
  call('veteran', best(field(), (one) => one.age), (one) => pick(`${one.age} Jahre, ${games(one)} Spiele`, `${one.age} years, ${games(one)} matches`));
  call('newcomer', best(field(), (one) => -one.age), (one) => pick(`Mit ${one.age} der Jüngste`, `The youngest at ${one.age}`));
  return men;
}

export interface NextMatch { opponent: Team; home: boolean; time: string; /** The day in two letters. */ short: string; lines: string[]; /** For a narrow ticket. */ brief: string; spoken: string }

/** What the ticket for the next match says; the kick-off belongs to the match and is the same on every page. */
export function nextMatch(fixture: Fixture | null, own: Team, teamById: (id: string) => Team | undefined, played: readonly Fixture[], pick: Pick): NextMatch | null {
  if (!fixture) return null;
  const home = fixture.homeTeamId === own.id, opponent = teamById(home ? fixture.awayTeamId : fixture.homeTeamId);
  if (!opponent) return null;
  const clock = ['15:30', '18:30', '20:30', '13:30'][hash32(fixture.id) % 4], time = `${pick('Samstag', 'Saturday')}, ${clock}`;
  const who = home ? pick(`Heim gegen ${opponent.name}`, `Home to ${opponent.name}`) : pick(`Auswärts bei ${opponent.name}`, `Away at ${opponent.name}`);
  const before = played.find((one) => one.played && one.week < fixture.week && one.homeTeamId === fixture.awayTeamId && one.awayTeamId === fixture.homeTeamId && one.homeScore !== null);
  const cup = fixture.competition === 'cup', more = cup ? pick('Pokalspiel', 'Cup tie') : before ? pick(`Hinspiel ${before.homeScore}:${before.awayScore}`, `First match ${before.homeScore}–${before.awayScore}`) : pick(`Spieltag ${fixture.week}`, `Matchday ${fixture.week}`);
  return { opponent, home, time, short: `${pick('Sa.', 'Sat')} ${clock}`, lines: [who, more], brief: home ? pick(`gegen ${opponent.name}`, `v ${opponent.name}`) : pick(`bei ${opponent.name}`, `at ${opponent.name}`), spoken: pick(`Nächstes Spiel: ${time}, ${who}, ${more}`, `Next match: ${time}, ${who}, ${more}`) };
}
