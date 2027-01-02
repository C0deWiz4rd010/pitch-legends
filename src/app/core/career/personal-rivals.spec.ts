import type { MatchResult } from '../../models/match.model';
import type { GameState } from '../../models/game.model';
import type { Team } from '../../models/team.model';
import { RIVAL_ENDS, RIVAL_HABITS, RIVAL_TEXT, RIVAL_TITLES } from '../../data/personal-rivals';
import { ARC_TEXT, FEUD_BOTH_GONE } from '../../data/career-arcs';
import { createNewGame } from '../../data/generators';
import { ensureRivalries, missingRivalries } from './club-rivals';
import { retiringPlayers } from './lifecycle';
import { PeopleLog, emptyPeopleLog, sayOnce } from './people-log';
import { ARCS, ARCS_PER_SEASON, ARC_MEMORY, CareerArc, answerArc, arcQuestion, arcsAfterMatch, arcsNextWeek, offerArc } from './story-arcs';
import { PersonalRival, RIVALS_MAX, RIVALS_PER_SEASON, rivalBefore, rivalsAfter, rivalsNextWeek } from './personal-rivals';

const game = (seed = 77, startTier: 1 | 2 = 1): GameState => { const state = createNewGame({ managerName: 'Test', clubName: 'Testverein', seed, startTier }); ensureRivalries(state); return state; };
const LAST_TIME = /etztes Mal|etzten Mal|ast time/;

function setting() {
  const state = game(), own = state.teams.find((t) => t.id === state.clubId)!, them = state.teams.find((t) => t.id !== own.id)!, [striker, second] = them.players.filter((p) => (p.positionGroup === 'ATT' || p.positionGroup === 'MID') && them.formation.slots.some((slot) => slot.playerId === p.id)), keeper = them.players.find((p) => p.positionGroup === 'GK')!;
  let count = 0;
  const result = (over: Partial<MatchResult>): MatchResult => ({ id: `m${++count}`, week: 1, homeTeamId: own.id, awayTeamId: them.id, homeScore: 0, awayScore: 0, events: [], ratings: Object.fromEntries([...own.players, ...them.players].map((p) => [p.id, 6])), manOfTheMatchId: null, contributions: {}, ...over }) as unknown as MatchResult;
  const goal = (minute: number, playerId = striker.id) => ({ minute, type: 'goal', side: 'away', playerId }) as never;
  const brace = (id = striker.id) => result({ awayScore: 2, events: [goal(10, id), goal(30, id)] }), hattrick = (id = striker.id) => result({ awayScore: 3, events: [goal(10, id), goal(30, id), goal(50, id)] });
  return { state, own, them, striker, second, keeper, result, goal, brace, hattrick };
}
const noBlanks = (texts: readonly string[]): void => { for (const text of texts) { expect(text).not.toMatch(/\{|undefined|  /); expect(text.trim().length).toBeGreaterThan(3); } };
const before = (rival: PersonalRival, them: Team, own: Team): string[] => rivalBefore([rival], them, own)!.text;

describe('a rival for every club', () => {
  it('meets his club in the league, and the own club never goes without', () => {
    for (let seed = 1; seed <= 40; seed++) for (const tier of [1, 2] as const) {
      const state = game(seed * 101, tier), divisions = [state.league, ...state.otherLeagues].map((league) => league.teamIds);
      for (const team of state.teams) {
        expect(team.rivalTeamIds.length).toBeGreaterThan(0);
        expect(team.rivalTeamIds).not.toContain(team.id);
        expect(new Set(team.rivalTeamIds).size).toBe(team.rivalTeamIds.length);
        for (const id of team.rivalTeamIds) expect(state.teams.find((other) => other.id === id)!.rivalTeamIds).toContain(team.id);
      }
      expect(state.teams[0].rivalTeamIds.some((id) => state.league.teamIds.includes(id))).toBe(true);
      // Only the old world plans of the map may have joined two divisions, and never what was added.
      const fresh = missingRivalries({ ...state.world, rivalries: [] }, divisions, state.clubId);
      expect(fresh.every((rivalry) => divisions.some((ids) => ids.includes(rivalry.teamAId) && ids.includes(rivalry.teamBId)))).toBe(true);
      expect(missingRivalries(state.world, divisions, state.clubId)).toEqual([]);
    }
  });

  it('leaves the old rivalries alone and finds the own club a new one in a new division', () => {
    const state = game(), before = structuredClone(state.world.rivalries), other = state.otherLeagues[0].teamIds;
    const moved = missingRivalries(state.world, [[...state.league.teamIds.slice(1)], [state.clubId, ...other.slice(1)]], state.clubId);
    expect(state.world.rivalries).toEqual(before);
    expect(moved).toHaveLength(1);
    expect([moved[0].teamAId, moved[0].teamBId]).toContain(state.clubId);
    expect(other.some((id) => [moved[0].teamAId, moved[0].teamBId].includes(id))).toBe(true);
  });
});

describe('what has been said', () => {
  it('comes back only after everything else of its kind', () => {
    const log: PeopleLog = emptyPeopleLog(1), lines = RIVAL_TEXT.brace.news, heard = Array.from({ length: lines.length * 2 }, (_, i) => sayOnce(log, 'brace', lines, `k${i}`)!);
    expect(new Set(heard.slice(0, lines.length)).size).toBe(lines.length);
    for (let i = lines.length; i < heard.length; i++) expect(heard.slice(i - lines.length + 1, i)).not.toContain(heard[i]);
    expect(log.said).toHaveLength(lines.length);
  });

  it('has enough lines in both languages, also without our man, and never claims a last time for ever', () => {
    for (const { news, fresh, since } of Object.values(RIVAL_TEXT)) {
      // More than a season can bring of one kind, so nothing is heard twice in it.
      expect(news.length).toBeGreaterThanOrEqual(6);
      for (const list of [news, fresh, since]) expect(list.filter((line) => !line[0].includes('{ours}')).length).toBeGreaterThanOrEqual(2);
      for (const line of since.flat()) expect(line).not.toMatch(LAST_TIME);
    }
    for (const habit of RIVAL_HABITS) for (const line of habit.later.flat()) expect(line).not.toMatch(LAST_TIME);
    const all = [...Object.values(RIVAL_TEXT).flatMap(({ news, fresh, since }) => [...news, ...fresh, ...since]), ...RIVAL_HABITS.flatMap(({ first, later }) => [first, ...later]), ...Object.values(RIVAL_ENDS).flat(), ...Object.values(RIVAL_TITLES), FEUD_BOTH_GONE, ...Object.values(ARC_TEXT).flatMap((text) => [...Object.values(text.on).flat(), ...Object.values(text.later).flat(), ...text.ask])];
    for (const side of [0, 1] as const) expect(new Set(all.map((pair) => pair[side])).size).toBe(all.length);
    // Both languages speak of the same people and numbers.
    const words = (text: string): string[] => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort();
    for (const pair of all) expect(words(pair[1])).toEqual(words(pair[0]));
  });
});

describe('personal rivals', () => {
  it('need more than one brace: a second deed, a derby, a cup exit or a hat-trick', () => {
    const { own, them, striker, keeper, result, goal, brace, hattrick } = setting(), when = { season: 1, week: 4 };
    expect(rivalsAfter([], result({}), own, them, when)).toMatchObject({ rivals: [], news: [] });
    expect(rivalsAfter([], result({ awayScore: 1, events: [goal(20)] }), own, them, when).rivals).toEqual([]);
    const once = rivalsAfter([], brace(), own, them, when);
    expect(once.news).toEqual([]);
    expect(once.rivals[0]).toMatchObject({ playerId: striker.id, rival: false });
    expect(rivalBefore(once.rivals, them, own)).toBeNull();
    const twice = rivalsAfter(once.rivals, result({ awayScore: 1, events: [goal(88)] }), own, them, { season: 1, week: 15 }, once.log);
    expect(twice.rivals[0]).toMatchObject({ rival: true, cause: 'late', n: 88, met: 2, since: { season: 1, week: 15 } });
    expect(twice.news).toHaveLength(1);
    expect(twice.news[0].text[0]).toContain('In Woche 4 war er es auch schon.');
    expect(rivalsAfter(once.rivals, brace(), own, them, { season: 2, week: 2 }, once.log).news[0].text[1]).toContain('last season');
    for (const turn of [rivalsAfter([], brace(), own, them, when, undefined, { derby: true }), rivalsAfter([], brace(), own, them, when, undefined, { knockedOut: true }), rivalsAfter([], hattrick(), own, them, when)]) {
      expect(turn.rivals[0].rival).toBe(true);
      expect(RIVAL_HABITS.some(({ id, first }) => id === turn.rivals[0].habit && turn.news[0].text[0].endsWith(first[0]))).toBe(true);
      noBlanks([...turn.news[0].title, ...turn.news[0].text, ...before(turn.rivals[0], them, own)]);
    }
    const wall = rivalsAfter([], result({ events: Array.from({ length: 9 }, (_, i) => ({ minute: i * 10, type: 'save', side: 'away', playerId: keeper.id }) as never) }), own, them, when);
    expect(wall.rivals[0]).toMatchObject({ playerId: keeper.id, cause: 'wall', n: 9, rival: true });
    expect(own.players.some((p) => p.id === wall.rivals[0].oursId)).toBe(true);
  });

  it('are nobody whom we beat, and nobody whose late goal was answered', () => {
    const { own, them, goal, result, hattrick } = setting(), when = { season: 1, week: 4 }, equal = { minute: 90, type: 'goal', side: 'home', playerId: own.players[9].id } as never;
    expect(rivalsAfter([], { ...hattrick(), homeScore: 4 }, own, them, when).rivals).toEqual([]);
    // 0:2 in minute 88, 1:2 in minute 90: "after that came nothing" would be a lie.
    expect(rivalsAfter([], result({ homeScore: 1, awayScore: 2, events: [goal(20, them.players[0].id), goal(88), equal] }), own, them, when).rivals).toEqual([]);
  });

  it('come one at a time and a few in a season', () => {
    const { state, own, them, striker, second, goal, result } = setting(), two = result({ awayScore: 6, events: [1, 2, 3].flatMap((i) => [goal(i, striker.id), goal(i + 40, second.id)]) });
    const first = rivalsAfter([], two, own, them, { season: 1, week: 1 });
    expect(first.news).toHaveLength(1);
    expect(first.rivals.filter((one) => one.rival)).toHaveLength(1);
    expect(first.rivals).toHaveLength(2);
    let list: PersonalRival[] = [], log: PeopleLog | undefined;
    const news: string[] = [];
    for (const [i, team] of state.teams.filter((t) => t !== own).slice(0, 9).entries()) {
      const man = team.players.find((p) => p.positionGroup === 'ATT')!, turn = rivalsAfter(list, { ...result({ awayScore: 3, events: [goal(10, man.id), goal(20, man.id), goal(30, man.id)], ratings: { [man.id]: 7 } }), awayTeamId: team.id }, own, team, { season: 1, week: i + 1 }, log);
      ({ rivals: list, log } = turn);
      news.push(...turn.news.map((one) => one.text[0]));
    }
    expect(news).toHaveLength(RIVALS_PER_SEASON);
    expect(list.filter((one) => one.rival)).toHaveLength(RIVALS_PER_SEASON);
    expect(new Set(list.filter((one) => one.rival).map((one) => one.habit)).size).toBe(RIVALS_PER_SEASON);
    const many = Array.from({ length: 9 }, (_, i): PersonalRival => ({ ...list[0], playerId: `x${i}`, clubId: 'elsewhere', heat: 10 + i }));
    expect(rivalsAfter(many, result({}), own, them, { season: 2, week: 1 }).rivals).toHaveLength(RIVALS_MAX);
  });

  it('are remembered for the last time only if it was the last time', () => {
    const { own, them, second, result, goal, hattrick } = setting(), first = rivalsAfter([], hattrick(), own, them, { season: 1, week: 1 });
    expect(first.rivals[0].fresh).toBe(true);
    for (const line of before(first.rivals[0], them, own)) expect(line).toMatch(LAST_TIME);
    // He scored nothing in the second meeting, or was not even there.
    for (const between of [result({ awayScore: 1, events: [goal(20, second.id)] }), result({ awayScore: 1, events: [goal(20, second.id)], ratings: {} })]) {
      let turn = rivalsAfter(first.rivals, between, own, them, { season: 1, week: 12 }, first.log);
      // From now on his habit and the old deed take turns, and nothing is said twice in a row of meetings.
      const heard = new Set<string>();
      for (let meeting = 0; meeting < 4; meeting++) {
        const rival = turn.rivals.find((one) => one.rival)!, [line] = before(rival, them, own), habits = RIVAL_HABITS.find(({ id }) => id === rival.habit)!.later.map(([de]) => de);
        expect(rival.fresh).toBe(false);
        expect(line).not.toMatch(LAST_TIME);
        expect(habits.includes(line)).toBe(meeting % 2 === 0);
        heard.add(line);
        turn = rivalsAfter(turn.rivals, result({}), own, them, { season: 2, week: meeting }, turn.log);
      }
      expect(heard.size).toBe(4);
    }
  });

  it('say nothing of a last time once he has moved to another club', () => {
    const { state, own, them, striker, hattrick } = setting(), first = rivalsAfter([], hattrick(), own, them, { season: 1, week: 1 }), third = state.teams.find((t) => t !== own && t !== them)!;
    expect(before(first.rivals[0], them, own)[0]).toMatch(LAST_TIME);
    expect(rivalsNextWeek(first.rivals, state.teams, own.id, 1).rivals[0]).toMatchObject({ fresh: true, next: first.rivals[0].next });
    them.players = them.players.filter((p) => p !== striker);
    third.players.push(striker);
    third.formation.slots.find((slot) => slot.position !== 'GK')!.playerId = striker.id;
    const moved = rivalsNextWeek(first.rivals, state.teams, own.id, 1).rivals[0];
    expect(moved).toMatchObject({ clubId: third.id, fresh: false });
    expect(moved.next).toBeUndefined();
    for (const line of before(moved, third, own)) expect(line).not.toMatch(LAST_TIME);
  });

  it('are announced only when they are in the eleven of the opponent', () => {
    const { own, them, striker, hattrick } = setting(), { rivals } = rivalsAfter([], hattrick(), own, them, { season: 1, week: 1 }), slot = them.formation.slots.find((one) => one.playerId === striker.id)!;
    expect(rivalBefore(rivals, them, own)?.rival.playerId).toBe(striker.id);
    slot.playerId = them.players.find((p) => !them.formation.slots.some((one) => one.playerId === p.id))!.id;
    expect(rivalBefore(rivals, them, own)).toBeNull();
  });

  it('never put a keeper under the lines of a spell', () => {
    const { own, them, keeper, second, result } = setting(), when = { season: 1, week: 4 }, best = (id: string) => result({ awayScore: 1, manOfTheMatchId: id, ratings: { [id]: 9 }, events: [{ minute: 5, type: 'goal', side: 'away', playerId: 'nobody' }] as never });
    expect(rivalsAfter([], best(keeper.id), own, them, when, undefined, { derby: true })).toMatchObject({ rivals: [], news: [] });
    expect(rivalsAfter([], best(second.id), own, them, when, undefined, { derby: true }).rivals[0]).toMatchObject({ playerId: second.id, cause: 'spell' });
  });

  it('never say that it happened to somebody else once our man has gone', () => {
    const { state, own, them, hattrick } = setting(), { rivals } = rivalsAfter([], hattrick(), own, them, { season: 1, week: 1 }), { oursId, ours } = rivals[0];
    own.players = own.players.filter((p) => p.id !== oursId);
    const next = rivalsNextWeek(rivals, state.teams, own.id, 1).rivals[0];
    expect(next).toMatchObject({ oursId, ours });
    for (const text of Object.values(RIVAL_TEXT).flatMap((one) => [...one.fresh, ...one.since])) expect(before({ ...next, ours: 'XXX', next: { text, habit: false } }, them, own).join()).not.toContain('XXX');
  });

  it('cool down, can be beaten until we are even, follow a transfer and let go of who is gone', () => {
    const { state, own, them, striker, result, hattrick } = setting(), first = rivalsAfter([], hattrick(), own, them, { season: 1, week: 4 }), frozen = structuredClone(first);
    const beaten = rivalsAfter(first.rivals, result({ homeScore: 2 }), own, them, { season: 1, week: 9 }, first.log);
    expect(first).toEqual(frozen);
    expect(beaten.rivals[0]).toMatchObject({ met: 2, beaten: 1 });
    expect(beaten.rivals[0].heat).toBeLessThan(first.rivals[0].heat);
    const even = rivalsAfter(beaten.rivals, result({ homeScore: 1 }), own, them, { season: 2, week: 9 }, beaten.log);
    expect(even.rivals).toEqual([]);
    expect(even.news[0].title).toEqual([...RIVAL_TITLES.quits]);
    let list = first.rivals;
    for (let week = 0; week < 22; week++) list = rivalsNextWeek(list, state.teams, own.id, 1).rivals;
    expect(list).toHaveLength(1);
    for (let week = 0; week < 60; week++) list = rivalsNextWeek(list, state.teams, own.id, 2).rivals;
    expect(list).toEqual([]);
    const third = state.teams.find((t) => t !== own && t !== them)!;
    them.players = them.players.filter((p) => p !== striker);
    const left = rivalsNextWeek(first.rivals, state.teams, own.id, 1);
    expect(left).toMatchObject({ rivals: [], news: [{ title: [...RIVAL_TITLES.left] }] });
    third.players.push(striker);
    expect(rivalsNextWeek(first.rivals, state.teams, own.id, 1)).toMatchObject({ rivals: [{ clubId: third.id }], news: [] });
    third.players.pop();
    own.players.push(striker);
    const joined = rivalsNextWeek(first.rivals, state.teams, own.id, 1);
    expect(joined).toMatchObject({ rivals: [], news: [{ title: [...RIVAL_TITLES.joined] }] });
    noBlanks([...beaten.news, ...even.news, ...left.news, ...joined.news].flatMap((n) => [...n.title, ...n.text]));
  });
});

describe('stories of the career', () => {
  const offer = (arcs: readonly CareerArc[], own: Team, over: Partial<Parameters<typeof offerArc>[2]> = {}) => offerArc(arcs, own, { season: 1, week: 5, seed: 1, weeksLeft: 20, retiring: new Set<string>(), ...over });

  it('start, keep promises in mind and always end', () => {
    const { own, result } = setting(), seen = new Set<string>(), ends = new Set<string>();
    own.players[3].age = 19;
    const retiring = new Set([own.players[9].id]);
    for (let seed = 1; seed <= 200; seed++) {
      let arcs: CareerArc[] = [], log: PeopleLog | undefined;
      for (let week = 1; week <= 90; week++) {
        const season = week <= 45 ? 1 : 2, in_ = ((week - 1) % 45) + 1, next = offer(arcs, own, { season, week: in_, seed, weeksLeft: 45 - in_, retiring });
        if (next) { arcs = [...arcs, next]; seen.add(next.id); const q = arcQuestion(next); noBlanks(Object.values(q).flat()); if (seed % 5) arcs = answerArc(arcs, seed % 3 !== 0).arcs; }
        ({ arcs, log } = JSON.parse(JSON.stringify({ arcs, log })) as { arcs: CareerArc[]; log?: PeopleLog });
        const turn = arcsAfterMatch(arcs, result({ participation: Object.fromEntries(own.players.map((p, i) => [p.id, { started: (i + week + seed) % 4 !== 0 && seed % 2 === 0, position: 'CM', minutes: 90, interceptions: 0 }])) }), own, { season, week: in_ }, log);
        // In some careers everybody is sold half way through.
        const squad = seed % 7 === 0 && week > 20 ? { ...own, players: [] } : own, after = arcsNextWeek(turn.arcs, squad, { season, week: in_ }, turn.log);
        noBlanks([...turn.news, ...after.news].flatMap((n) => [...n.title, ...n.text]));
        for (const effect of [...turn.effects, ...after.effects]) expect(Math.abs(effect.morale)).toBeLessThanOrEqual(18);
        ({ arcs, log } = after);
      }
      for (const arc of arcs) { ends.add(arc.stage); if (arc.season === 1) expect(['kept', 'broken', 'gone', 'refused']).toContain(arc.stage); }
      expect(arcs.filter((arc) => arc.season === 1).length).toBeLessThanOrEqual(ARCS_PER_SEASON);
    }
    expect([...seen].sort()).toEqual([...ARCS].sort());
    for (const stage of ['kept', 'broken', 'gone', 'refused']) expect(ends).toContain(stage);
  });

  it('let only a man say goodbye who really stops, and then he does', () => {
    const state = game(), own = state.teams.find((t) => t.id === state.clubId)!, man = own.players[9];
    for (const p of own.players) p.age = 27;
    own.players[8].age = 36;
    for (let seed = 1; seed < 200; seed++) expect(offer([], own, { seed })?.id).not.toBe('farewell');
    const arc = Array.from({ length: 200 }, (_, seed) => offer([], own, { seed, retiring: new Set([man.id]) })).find((one) => one?.id === 'farewell')!;
    expect(arc.playerId).toBe(man.id);
    expect(retiringPlayers(state).some(({ player }) => player === man)).toBe(false);
    // He became better than ever, but he has said it.
    state.arcs = [arc];
    expect(retiringPlayers(state).some(({ player }) => player === man)).toBe(true);
  });

  it('speak of the man who stopped only after he has stopped', () => {
    const { own } = setting(), man = own.players[9], arc = (stage: CareerArc['stage']): CareerArc => ({ id: 'farewell', stage, playerId: man.id, name: 'Haken', age: 35, need: 5, have: 5, within: 10, played: 9, season: 1, week: 3, rested: 0 }), without = { ...own, players: own.players.filter((p) => p !== man) };
    const told = (start: CareerArc, season: number, team: Team): string[] => { let arcs = [start]; const news: string[] = []; for (let week = 4; week < 4 + ARC_MEMORY * 2; week++) { const turn = arcsNextWeek(arcs, team, { season, week }); arcs = turn.arcs; news.push(...turn.news.map((n) => n.text[0])); } return news; };
    for (const stage of ['kept', 'broken'] as const) {
      expect(told(arc(stage), 1, own)).toEqual([]);
      // Sold to somebody else he still plays there.
      expect(told(arc(stage), 1, without)).toEqual([]);
      expect(told(arc(stage), 2, without)).toHaveLength(1);
    }
    expect(told(arc('refused'), 1, own)).toHaveLength(1);
    expect(told(arc('refused'), 2, without)).toEqual([]);
    for (const text of [...ARC_TEXT.farewell.on.kept, ...ARC_TEXT.farewell.on.broken].flat()) expect(text).not.toMatch(/Post|by post|Reihe drei|row three/);
  });

  it('do not hold an injury against anybody, and take a silence for a no', () => {
    const { own, result } = setting(), man = own.players[9], arc: CareerArc = { id: 'note', stage: 'promised', playerId: man.id, name: 'X', age: 20, need: 3, have: 0, within: 8, played: 5, season: 1, week: 3, rested: 0 }, bench = result({ participation: {} });
    expect(arcsAfterMatch([arc], bench, own, { season: 1, week: 9 }).arcs[0].stage).toBe('broken');
    man.injuryWeeks = 4;
    const hurt = arcsAfterMatch([arc], bench, own, { season: 1, week: 9 }).arcs;
    expect(hurt[0]).toMatchObject({ stage: 'promised', played: 5, out: 1 });
    const summer = arcsNextWeek(hurt, own, { season: 2, week: 1 });
    expect(summer).toMatchObject({ arcs: [{ stage: 'refused' }], effects: [], news: [] });
    const silent = arcsNextWeek([{ ...arc, stage: 'asked' }], own, { season: 1, week: 5 });
    expect(silent.arcs[0].stage).toBe('refused');
    expect(silent.news).toHaveLength(1);
    expect(silent.effects[0].morale).toBeLessThan(0);
  });
});
