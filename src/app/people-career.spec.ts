import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ensureRivalries } from './core/career/club-rivals';
import { rivalOf } from './core/career/people';
import { quickSimulate } from './core/career/quick-sim';
import { CareerArc } from './core/career/story-arcs';
import { GameStateService } from './core/services/game-state.service';
import { I18nService } from './core/services/i18n.service';
import { MatchEngineService } from './core/services/match-engine.service';
import { SaveService } from './core/services/save.service';
import { SeasonService } from './core/services/season.service';
import { crestSignature } from './core/visual-identity';
import { createNewGame } from './data/generators';
import { PeopleComponent } from './features/dashboard/people.component';
import { GameState } from './models/game.model';
import { MatchEvent, MatchResult } from './models/match.model';
import { Team } from './models/team.model';

const quick = (home: Team, away: Team, week: number, _seed?: number, fixtureId = '', knockout = false) => quickSimulate(home, away, { fixtureId: fixtureId || `${home.id}-${away.id}-${week}`, week, season: 1, knockout });

describe('rivals and stories in the running career', () => {
  let gs: GameStateService, season: SeasonService, saves: SaveService;
  const own = (): Team => gs.playerTeam()!, people = () => gs.game()!.news.filter((item) => item.bodyKey === '{text}');
  const start = (seed: number): void => { const game = createNewGame({ managerName: 'Otto Halbzeit', clubName: 'Prüfstand', seed }); game.settings.autoSave = false; ensureRivalries(game); gs.importState(game); };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [{ provide: MatchEngineService, useValue: { simulate: quick, simulateAsync: vi.fn(async (...args: Parameters<typeof quick>) => quick(...args)) } }] });
    gs = TestBed.inject(GameStateService); season = TestBed.inject(SeasonService); saves = TestBed.inject(SaveService);
  });

  /** The next match of the own club: their best striker scores as often as asked, and nobody else at all. */
  async function play(goals: number, wanted = 0): Promise<{ opponent: Team; man: string }> {
    // A cup tie needs a winner.
    const game = gs.game()!, fixture = gs.nextFixture()!, ours = fixture.competition === 'cup' && wanted === goals ? wanted + 1 : wanted, home = game.teams.find((team) => team.id === fixture.homeTeamId)!, away = game.teams.find((team) => team.id === fixture.awayTeamId)!, atHome = home.id === game.clubId, opponent = atHome ? away : home;
    const man = opponent.players.find((player) => player.positionGroup === 'ATT')!, base = quick(home, away, fixture.week, undefined, fixture.id, fixture.competition === 'cup');
    const events: MatchEvent[] = Array.from({ length: goals }, (_, i) => ({ minute: 20 + i * 10, type: 'goal', side: atHome ? 'away' : 'home', playerId: man.id }));
    const result: MatchResult = { ...base, homeScore: atHome ? ours : goals, awayScore: atHome ? goals : ours, events, shootout: undefined, manOfTheMatchId: null, ratings: { ...base.ratings, [man.id]: 7 } };
    expect(await season.commitWeek(result)).toBe(true);
    return { opponent, man: man.id };
  }

  // Two clubs of seed 904 were drawn with the same crest, and seed 27 has such a pair too.
  it('start with clubs that look the same after the first load as before it', () => {
    for (const seed of [904, 27]) for (const startTier of [1, 2] as const) {
      gs.newGame({ managerName: 'Otto Halbzeit', clubName: 'Prüfstand', seed, startTier });
      const before = gs.game()!, after = saves.parseImport(JSON.stringify(before));
      expect(after.teams.map((team) => team.visuals)).toEqual(before.teams.map((team) => team.visuals));
      expect(new Set(before.teams.map((team) => crestSignature(team.visuals.crest))).size).toBe(before.teams.length);
    }
  });

  it('remember a man over months, through saving and loading, and say "last time" only about the last time', async () => {
    start(4242);
    const first = await play(3);
    const rival = gs.game()!.personalRivals!.find((one) => one.playerId === first.man)!;
    expect(rival).toMatchObject({ rival: true, cause: 'brace', n: 3, fresh: true });
    expect(people()).toHaveLength(1);
    expect(TestBed.inject(I18nService).t(people()[0].bodyKey, people()[0].params)).toBe(people()[0].params!['textDe']);
    let meetings = 0;
    for (let i = 0; i < 40 && !gs.seasonOver(); i++) {
      const game = gs.game()!, fixture = gs.nextFixture()!, opponent = fixture.homeTeamId === game.clubId ? fixture.awayTeamId : fixture.homeTeamId, before = rivalOf(game, opponent);
      if (opponent === first.opponent.id) {
        expect(before?.rival.playerId).toBe(first.man);
        expect(/etztes Mal|etzten Mal/.test(before!.text[0])).toBe(meetings === 0);
        meetings++;
      } else expect(before).toBeNull();
      await play(0);
      const now = gs.game()!, loaded = saves.parseImport(JSON.stringify(now));
      expect(loaded).toEqual(JSON.parse(JSON.stringify(now)));
      gs.importState(loaded);
    }
    expect(meetings).toBeGreaterThan(0);
    expect(gs.game()!.personalRivals!.find((one) => one.playerId === first.man)).toMatchObject({ fresh: false, met: meetings + 1 });
  });

  it('tell nothing untrue over four seasons', async () => {
    start(303);
    let asked = 0;
    for (let year = 1; year <= 4; year++) {
      const heard: string[] = [], known = new Set(people().map((item) => item.id));
      for (let i = 0; i < 40 && !gs.seasonOver(); i++) {
        const open = gs.game()!.arcs?.find((arc) => arc.stage === 'asked');
        if (open) { asked++; const page = TestBed.createComponent(PeopleComponent); page.detectChanges(); (page.nativeElement as HTMLElement).querySelector<HTMLElement>(`[data-testid="people-${asked % 2 ? 'yes' : 'no'}"]`)!.click(); expect(gs.game()!.arcs!.some((arc) => arc.stage === 'asked')).toBe(false); page.destroy(); }
        await play(i % 5 === 0 ? 3 : i % 3 === 0 ? 2 : 0, i % 4);
        const game = gs.game()!, squad = own().players;
        for (const item of people().filter((one) => !known.has(one.id))) {
          known.add(item.id);
          const text = String(item.params!['textDe']);
          heard.push(text);
          for (const word of Object.values(item.params!)) expect(String(word)).not.toMatch(/\{|undefined|  /);
          // Row three, the empty hook, the town: only for a man who is no longer with us.
          const farewell = game.arcs!.find((arc) => arc.id === 'farewell' && item.params!['titleDe'] === 'Der letzte Haken' && text.includes(arc.name));
          if (farewell && /Reihe drei|wischt|in der Stadt|zu viel/.test(text)) expect(squad.some((player) => player.id === farewell.playerId)).toBe(false);
        }
      }
      expect(new Set(heard).size).toBe(heard.length);
      expect(own().rivalTeamIds.some((id) => gs.game()!.league.teamIds.includes(id))).toBe(true);
      season.startNextSeason();
      for (const arc of gs.game()!.arcs ?? []) if (arc.id === 'farewell' && arc.season === year) expect(gs.game()!.teams.some((team) => team.players.some((player) => player.id === arc.playerId))).toBe(false);
    }
    expect(asked).toBeGreaterThan(2);
  }, 60_000);

  it('stay behind when the manager goes to another club', async () => {
    start(99);
    await play(3);
    gs.mutate((draft) => {
      draft.arcs = [{ id: 'note', stage: 'promised', playerId: draft.teams[0].players[0].id, name: 'X', age: 20, need: 3, have: 0, within: 8, played: 0, season: 1, week: 1, rested: 0 } satisfies CareerArc];
      draft.board.confidence = 0;
      for (const league of [draft.league, ...draft.otherLeagues]) for (const fixture of league.fixtures) if (!fixture.played) Object.assign(fixture, { played: true, homeScore: fixture.awayTeamId === draft.clubId ? 3 : 0, awayScore: fixture.homeTeamId === draft.clubId ? 3 : 0 });
    });
    const before = gs.game()!.clubId;
    season.startNextSeason();
    expect(gs.game()!.clubId).not.toBe(before);
    expect(gs.game()!.personalRivals ?? []).toEqual([]);
    // A new man may have a question; the old promise is not his.
    expect((gs.game()!.arcs ?? []).some((arc) => arc.stage === 'promised')).toBe(false);
  });

  it('wait for a new career from its first day', () => {
    gs.newGame({ managerName: 'Neu', clubName: 'Neustadt', seed: 31, startTier: 2 });
    expect(gs.game()!.teams.every((team) => team.rivalTeamIds.length > 0)).toBe(true);
    expect(own().rivalTeamIds.some((id) => gs.game()!.league.teamIds.includes(id))).toBe(true);
  });

  it('come to an old save with its missing club rivals, and a second load changes nothing', () => {
    const old = createNewGame({ managerName: 'Alt', clubName: 'Altstadt', seed: 5 }) as GameState;
    old.world.rivalries = old.world.rivalries.slice(0, 2).map((rivalry) => ({ ...rivalry, heat: 77.7 }));
    for (const team of old.teams) team.rivalTeamIds = old.world.rivalries.flatMap((one) => (one.teamAId === team.id ? [one.teamBId] : one.teamBId === team.id ? [one.teamAId] : []));
    expect(old.teams.filter((team) => !team.rivalTeamIds.length).length).toBeGreaterThan(15);
    const loaded = saves.parseImport(JSON.stringify(old));
    expect(loaded.teams.every((team) => team.rivalTeamIds.length > 0)).toBe(true);
    expect(loaded.world.rivalries.slice(0, 2)).toEqual(old.world.rivalries);
    expect(loaded.personalRivals).toBeUndefined();
    expect(saves.parseImport(JSON.stringify(loaded))).toEqual(JSON.parse(JSON.stringify(loaded)));
    expect(saves.parseImport(JSON.stringify({ ...loaded, personalRivals: 'x', arcs: null })).arcs).toBeUndefined();
  });

  it('bring two computer clubs no extra gate money with a rivalry that was found later', async () => {
    const gates = async (rival: 'none' | 'found' | 'old'): Promise<number> => {
      start(11);
      gs.mutate((draft) => {
        const game = draft.league.fixtures.find((one) => one.week === draft.league.currentWeek && ![one.homeTeamId, one.awayTeamId].includes(draft.clubId))!;
        for (const team of draft.teams) team.rivalTeamIds = [];
        draft.world.rivalries = rival === 'none' ? [] : [{ teamAId: game.homeTeamId, teamBId: game.awayTeamId, reason: 'derby', intensity: 3, heat: 100, ...(rival === 'found' ? { found: true as const } : {}) }];
      });
      await play(0);
      return gs.game()!.teams.filter((team) => team.id !== gs.game()!.clubId).reduce((sum, team) => sum + team.finance!.totals.gate, 0);
    };
    const none = await gates('none');
    expect(await gates('found')).toBe(none);
    expect(await gates('old')).toBeGreaterThan(none);
  });

  it('ask on the overview, tell what it costs, and count', async () => {
    start(7);
    const man = own().players[5];
    gs.mutate((draft) => { draft.arcs = [{ id: 'note', stage: 'asked', playerId: man.id, name: man.lastName, age: 20, need: 3, have: 0, within: 8, played: 0, season: 1, week: 1, rested: 0 }]; });
    const page = TestBed.createComponent(PeopleComponent), host = page.nativeElement as HTMLElement;
    page.detectChanges();
    expect(host.querySelector('[data-testid="people-question"]')!.textContent).toContain(man.lastName);
    expect(host.querySelector('dialog')!.textContent).toContain('3 der nächsten 8 Spiele');
    const morale = man.morale;
    host.querySelector<HTMLElement>('[data-testid="people-yes"]')!.click();
    page.detectChanges();
    expect(own().players[5].morale).toBe(Math.min(100, morale + 6));
    expect(host.querySelector('[data-testid="people-question"]')).toBeNull();
    expect(host.querySelector('[data-testid="people-promise"]')!.textContent).toContain('0 von 3');
    TestBed.inject(I18nService).setLocale('en');
    page.detectChanges();
    expect(host.querySelector('[data-testid="people-promise"]')!.textContent).toContain('0 of 3 starts, 8 matches to go');
  });
});
