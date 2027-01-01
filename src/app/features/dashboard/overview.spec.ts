import { centreBackFocus } from '../../core/rpg/centre-back-development';
import { createNewGame } from '../../data/generators';
import { PersonalGoal } from '../../models/player.model';
import { ALL_DONE, Line, MOODS, Mood, ODDS, PAPERS, SEASON_DONE, SEATS, WEEK_OFF, moodLines, remark, starLine } from './remarks';
import { todosOf } from './todos';

const LISTS: (readonly Line[])[] = [...Object.values(SEATS), ...Object.values(MOODS), ALL_DONE, SEASON_DONE, WEEK_OFF, PAPERS, ...ODDS.map(([title, text]) => [title, text])];
const quiet: Mood = { first: false, board: 60, injured: 0, fitness: 85, morale: 65, spirit: 60, form: [] };
const fresh = () => createNewGame({ managerName: 'Test', clubName: 'Test FC', seed: 42 });

describe('The remarks in the office', () => {
  it('stand in both languages and never twice', () => {
    for (const side of [0, 1] as const) {
      const all = LISTS.flat().map((line) => line[side]);
      expect(all.every((line) => line.trim().length > 2)).toBe(true);
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it('say the same in the same week and nothing again before all others had their turn', () => {
    for (const lines of Object.values(MOODS)) {
      const weeks = lines.map((_, week) => remark(lines, 7, week + 3));
      expect(new Set(weeks).size).toBe(lines.length);
      expect(remark(lines, 7, 3)).toBe(weeks[0]);
    }
    // The states a season can stay in for long need enough of them.
    for (const [name, lines] of Object.entries(MOODS)) if (name !== 'first') expect(lines.length).toBeGreaterThanOrEqual(5);
  });

  it('talk about what bothers most', () => {
    expect(moodLines({ ...quiet, first: true, board: 10 })).toBe(MOODS.first);
    expect(moodLines({ ...quiet, board: 12, form: ['L', 'L', 'L'] })).toBe(MOODS.board);
    expect(moodLines({ ...quiet, injured: 4, fitness: 40 })).toBe(MOODS.injured);
    expect(moodLines({ ...quiet, form: ['W', 'L', 'L', 'L'] })).toBe(MOODS.losing);
    expect(moodLines({ ...quiet, fitness: 50 })).toBe(MOODS.tired);
    expect(moodLines({ ...quiet, spirit: 20 })).toBe(MOODS.gloomy);
    expect(moodLines({ ...quiet, board: 41 })).toBe(MOODS.wobble);
    expect(moodLines({ ...quiet, form: ['L', 'W', 'W', 'W'] })).toBe(MOODS.winning);
    expect(moodLines({ ...quiet, board: 80, morale: 75 })).toBe(MOODS.happy);
    expect(moodLines(quiet)).toBe(MOODS.plain);
  });

  it('count what the star still needs', () => {
    const goal = (patch: Partial<PersonalGoal>): PersonalGoal => ({ type: 'goals', target: 15, progress: 12, rewardXp: 1, completed: false, ...patch });
    expect(starLine(goal({}), 0, 0)).toEqual(['Noch 3 Tore, dann tanzt er.', '3 more goals, then he dances.']);
    expect(starLine(goal({ progress: 14 }), 0, 0)[0]).toBe('Noch 1 Tor, dann tanzt er.');
    expect(starLine(goal({ type: 'rating', target: 7.2, progress: 6.8 }), 0, 0)[0]).toContain('7,2');
    expect(starLine(goal({ completed: true, progress: 15 }), 0, 0)[0]).toContain('Ziel geschafft');
  });
});

describe('The list of things to do', () => {
  it('puts an injured man in the line-up first and leads to the right page', () => {
    const game = fresh(), club = game.teams.find((team) => team.id === game.clubId)!;
    const starter = club.players.find((player) => player.id === club.formation.slots[3].playerId)!;
    starter.injuryWeeks = 3;
    expect(todosOf(game)[0]).toMatchObject({ id: 'lineup', route: '/tactics', urgent: true });
    expect(todosOf(game).some((todo) => todo.id === 'injured')).toBe(false);
    // Once he is out of the eleven he is only missing.
    club.formation.slots[3].playerId = club.players.find((player) => !club.formation.slots.some((slot) => slot.playerId === player.id))!.id;
    const missing = todosOf(game).find((todo) => todo.id === 'injured')!;
    expect(missing).toMatchObject({ route: '/squad', player: starter.id });
    expect(missing.text[0]).toContain('noch 3 Wochen');
  });

  it('is empty when nothing is left to do', () => {
    const game = fresh(), club = game.teams.find((team) => team.id === game.clubId)!;
    for (const player of club.players) Object.assign(player, { injuryWeeks: 0, contractWeeks: 80, skillPoints: 0 });
    for (let prospect = centreBackFocus(club.players); prospect; prospect = centreBackFocus(club.players)) club.players = club.players.filter((player) => player !== prospect);
    if (game.trainingWeek) game.trainingWeek.slotsUsed = game.trainingWeek.maxSlots;
    if (game.manager) game.manager.skillPoints = 0;
    if (game.academy) game.academy.prospects = [];
    if (game.dressingRoom) game.dressingRoom.event = null;
    expect(todosOf(game)).toEqual([]);
  });

  it('knows the bare save of an old career', () => {
    const game = fresh();
    for (const key of ['press', 'dressingRoom', 'board', 'academy', 'transfers', 'trainingWeek', 'manager'] as const) delete (game as Partial<typeof game>)[key];
    expect(() => todosOf(game)).not.toThrow();
  });
});
