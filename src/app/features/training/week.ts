import { GameState } from '../../models/game.model';
import { Line } from '../dashboard/remarks';

export type Slot = 0 | 1 | 2;

/** What hangs on the line on one day: one of the three sessions, a match or nothing at all. */
export interface WeekDay {
  short: Line;
  long: Line;
  slot?: Slot;
  match?: { cup: boolean; home: boolean; otherId: string; played: boolean };
}

const DAYS: readonly [short: Line, long: Line, slot?: Slot][] = [
  [['Mo', 'Mon'], ['Montag', 'Monday'], 0], [['Di', 'Tue'], ['Dienstag', 'Tuesday'], 1], [['Mi', 'Wed'], ['Mittwoch', 'Wednesday']],
  [['Do', 'Thu'], ['Donnerstag', 'Thursday'], 2], [['Fr', 'Fri'], ['Freitag', 'Friday']], [['Sa', 'Sat'], ['Samstag', 'Saturday']], [['So', 'Sun'], ['Sonntag', 'Sunday']],
];

/** The week as the office knows it: cup in the middle, league on Saturday, and the sessions on the days in between. */
export function weekDays(game: GameState): WeekDay[] {
  const now = game.league.currentWeek, mine = (one: { homeTeamId: string; awayTeamId: string; week: number }) => one.week === now && [one.homeTeamId, one.awayTeamId].includes(game.clubId);
  const on: Record<number, { homeTeamId: string; awayTeamId: string; played: boolean } | undefined> = { 2: game.cup?.ties.find(mine), 5: game.league.fixtures.find(mine) };
  return DAYS.map(([short, long, slot], index) => {
    const one = on[index];
    return { short, long, slot, ...(one && { match: { cup: index === 2, home: one.homeTeamId === game.clubId, otherId: one.homeTeamId === game.clubId ? one.awayTeamId : one.homeTeamId, played: one.played } }) };
  });
}
