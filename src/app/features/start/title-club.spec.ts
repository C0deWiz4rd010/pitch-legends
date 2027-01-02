import { createNewGame } from '../../data/generators';
import { menInTunnel, nextMatch } from './title-club';

const de = (german: string) => german;

describe('the men on the title', () => {
  const game = createNewGame({ managerName: 'Mara', clubName: 'Verne City', primary: '#38e07b', secondary: '#04240f', difficulty: 'normal', locale: 'de', seed: 4 }), team = game.teams.find((one) => one.id === game.clubId)!;

  it('calls five different players who can play', () => {
    const men = menInTunnel(team, de);
    expect(Object.keys(men).sort()).toEqual(['captain', 'joker', 'keeper', 'newcomer', 'veteran']);
    expect(new Set(Object.values(men).map((man) => man.id)).size).toBe(5);
    expect(team.players.find((player) => player.id === men.keeper!.id)!.positionGroup).toBe('GK');
  });

  it('leaves the injured in the dressing room', () => {
    const before = menInTunnel(team, de), hurt = { ...team, players: team.players.map((player) => (player.id === before.captain!.id || player.id === before.veteran!.id ? { ...player, injuryWeeks: 2 } : player)) };
    const after = Object.values(menInTunnel(hurt, de)).map((man) => man.id);
    expect(after).not.toContain(before.captain!.id);
    expect(after).not.toContain(before.veteran!.id);
  });

  it('does without a man rather than inventing one', () => {
    expect(menInTunnel({ ...team, players: [] }, de)).toEqual({});
  });

  it('names opponent, place and matchday, and the first match once it has been played', () => {
    const fixtures = game.league.fixtures, next = fixtures.find((one) => one.homeTeamId === team.id || one.awayTeamId === team.id)!, find = (id: string) => game.teams.find((one) => one.id === id);
    const ticket = nextMatch(next, team, find, fixtures, de)!;
    expect(ticket.home).toBe(next.homeTeamId === team.id);
    expect(ticket.lines[0]).toContain(ticket.opponent.name);
    expect(ticket.lines[1]).toBe(`Spieltag ${next.week}`);
    const back = { ...next, id: 'back', week: 30, homeTeamId: next.awayTeamId, awayTeamId: next.homeTeamId };
    expect(nextMatch(back, team, find, [{ ...next, played: true, homeScore: 2, awayScore: 1 }], de)!.lines[1]).toBe('Hinspiel 2:1');
    expect(nextMatch(null, team, find, fixtures, de)).toBeNull();
  });
});
