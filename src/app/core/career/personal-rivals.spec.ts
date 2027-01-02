import type { MatchResult } from '../../models/match.model';
import type { GameState } from '../../models/game.model';
import { createNewGame } from '../../data/generators';
import { missingRivalries } from './club-rivals';
import { ARC_MEMORY, ARCS, CareerArc, answerArc, arcQuestion, arcsAfterMatch, arcsNextWeek, offerArc } from './story-arcs';
import { PersonalRival, RIVALS_MAX, rivalBefore, rivalsAfter, rivalsNextWeek } from './personal-rivals';

const game = (): GameState => createNewGame({ managerName: 'Test', clubName: 'Testverein', shortName: 'TST', primaryColor: '#123456', secondaryColor: '#f0f0f0', seed: 77 } as never);

function setting() {
  const state = game(), own = state.teams.find((t) => t.id === state.clubId)!, them = state.teams.find((t) => t.id !== own.id)!, striker = them.players.find((p) => p.positionGroup === 'ATT')!, keeper = them.players.find((p) => p.positionGroup === 'GK')!;
  const result = (over: Partial<MatchResult>): MatchResult => ({ id: 'm', week: 1, homeTeamId: own.id, awayTeamId: them.id, homeScore: 0, awayScore: 0, events: [], ratings: Object.fromEntries([...own.players.slice(0, 11), ...them.players.slice(0, 11), striker, keeper].map((p) => [p.id, 6])), manOfTheMatchId: null, contributions: {}, ...over }) as unknown as MatchResult;
  const goal = (minute: number, playerId = striker.id) => ({ minute, type: 'goal', side: 'away', playerId }) as never;
  return { state, own, them, striker, keeper, result, goal };
}
const noBlanks = (texts: readonly string[]): void => { for (const text of texts) { expect(text).not.toMatch(/\{|undefined|  /); expect(text.length).toBeGreaterThan(8); } };

describe('people of the career', () => {
  it('finds a rival for every club and leaves the old ones alone', () => {
    for (const seed of [1, 2, 3, 77, 1234]) {
      const world = (createNewGame({ managerName: 'T', clubName: 'T', shortName: 'TST', primaryColor: '#123456', secondaryColor: '#f0f0f0', seed } as never)).world, before = structuredClone(world.rivalries), fresh = missingRivalries(world);
      expect(world.rivalries).toEqual(before);
      const all = [...world.rivalries, ...fresh], known = new Set(all.flatMap((r) => [r.teamAId, r.teamBId]));
      expect(world.cities.filter((city) => !known.has(city.teamId))).toEqual([]);
      expect(all.every((r) => r.teamAId !== r.teamBId)).toBe(true);
      expect(new Set(all.map((r) => [r.teamAId, r.teamBId].sort().join())).size).toBe(all.length);
      expect(missingRivalries(world)).toEqual(fresh);
      expect(missingRivalries({ ...world, rivalries: all })).toEqual([]);
    }
  });

  it('remembers who really hurt us, and nobody else', () => {
    const { own, them, striker, keeper, result, goal } = setting(), when = { season: 1, week: 4 };
    expect(rivalsAfter([], result({}), own, them, when)).toEqual({ rivals: [], news: [] });
    expect(rivalsAfter([], result({ awayScore: 1, events: [goal(20)] }), own, them, when).rivals).toEqual([]);
    expect(rivalsAfter([], result({ awayScore: 1, events: [goal(88)] }), own, them, when).rivals[0]).toMatchObject({ playerId: striker.id, cause: 'late', n: 88 });
    expect(rivalsAfter([], result({ awayScore: 2, events: [goal(10), goal(30)] }), own, them, when).rivals[0]).toMatchObject({ cause: 'brace', n: 2 });
    const wall = rivalsAfter([], result({ events: Array.from({ length: 7 }, (_, i) => ({ minute: i * 10, type: 'save', side: 'away', playerId: keeper.id }) as never) }), own, them, when);
    expect(wall.rivals[0]).toMatchObject({ playerId: keeper.id, cause: 'wall', n: 7 });
    expect(own.players.some((p) => p.id === wall.rivals[0].oursId)).toBe(true);
    noBlanks(wall.news.flatMap((n) => n.text));
    noBlanks([...rivalBefore(wall.rivals, them, 'f')!.text]);
    expect(rivalBefore(wall.rivals, own, 'f')).toBeNull();
  });

  it('cools down, can be beaten, follows a transfer and lets go of who is gone', () => {
    const { state, own, them, striker, result, goal } = setting(), first = rivalsAfter([], result({ awayScore: 1, events: [goal(88)] }), own, them, { season: 1, week: 4 }).rivals, frozen = structuredClone(first);
    const beaten = rivalsAfter(first, result({ homeScore: 2 }), own, them, { season: 1, week: 9 });
    expect(first).toEqual(frozen);
    expect(beaten.rivals[0].heat).toBeLessThan(first[0].heat);
    expect(beaten.rivals[0]).toMatchObject({ met: 2, beaten: 1 });
    noBlanks(beaten.news.flatMap((n) => n.text));
    let list = first;
    for (let week = 0; week < 40; week++) list = rivalsNextWeek(list, state.teams, own.id).rivals;
    expect(list).toEqual([]);
    them.players = them.players.filter((p) => p !== striker);
    expect(rivalsNextWeek(first, state.teams, own.id).rivals).toEqual([]);
    noBlanks(rivalsNextWeek(first, state.teams, own.id).news.flatMap((n) => n.text));
    own.players.push(striker);
    const joined = rivalsNextWeek(first, state.teams, own.id);
    expect(joined.rivals).toEqual([]);
    expect(joined.news).toHaveLength(1);
    const many: PersonalRival[] = Array.from({ length: 9 }, (_, i) => ({ ...first[0], playerId: `x${i}`, heat: 10 + i }));
    expect(rivalsAfter(many, result({}), own, them, { season: 1, week: 5 }).rivals).toHaveLength(RIVALS_MAX);
  });

  it('starts every story, keeps its promises in mind and always ends it', () => {
    const { own, result } = setting(), seen = new Set<string>(), ends = new Set<string>();
    own.players[3].age = 19; own.players[9].age = 35;
    for (let seed = 1; seed <= 240; seed++) {
      let arcs: CareerArc[] = [];
      for (let week = 1; week <= 90; week++) {
        const season = week <= 45 ? 1 : 2, in_ = ((week - 1) % 45) + 1, offer = offerArc(arcs, own, {}, { season, week: in_, seed, weeksLeft: 45 - in_ });
        if (offer) { arcs = [...arcs, offer]; seen.add(offer.id); const q = arcQuestion(offer); noBlanks([...q.title, ...q.ask, ...q.yes, ...q.no]); if (seed % 5) arcs = answerArc(arcs, seed % 3 !== 0).arcs; }
        arcs = JSON.parse(JSON.stringify(arcs)) as CareerArc[];
        const turn = arcsAfterMatch(arcs, result({ participation: Object.fromEntries(own.players.map((p, i) => [p.id, { started: (i + week + seed) % 4 !== 0 && seed % 2 === 0, position: 'CM', minutes: 90, interceptions: 0 }])) }));
        // In some careers everybody is sold half way through.
        const squad = seed % 7 === 0 && week > 20 ? { ...own, players: [] } : own, next = arcsNextWeek(turn.arcs, squad, { season, week: in_ });
        noBlanks([...turn.news, ...next.news].flatMap((n) => n.text));
        for (const effect of turn.effects) expect(Math.abs(effect.morale)).toBeLessThanOrEqual(18);
        arcs = next.arcs;
      }
      for (const arc of arcs) { ends.add(arc.stage); if (arc.season === 1) expect(['kept', 'broken', 'gone', 'refused']).toContain(arc.stage); }
      expect(arcs.filter((arc) => arc.season === 1).length).toBeLessThanOrEqual(ARCS.length);
    }
    expect([...seen].sort()).toEqual([...ARCS].sort());
    for (const stage of ['kept', 'broken', 'gone', 'refused']) expect(ends).toContain(stage);
    expect(ARC_MEMORY).toBeGreaterThan(0);
  });
});
