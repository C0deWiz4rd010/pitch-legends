import { TestBed } from '@angular/core/testing';
import { quickSimulate } from './core/career/quick-sim';
import { callFoul } from './core/football/rules/fouls';
import { xpToNextForLevel } from './core/progression';
import { ANTICIPATION_DRILL, ANTICIPATION_TARGET, anticipationUnlocked, chooseCentreBackPath, isCentreBackPosition } from './core/rpg/centre-back-development';
import { Cond } from './core/rpg/conditions';
import { centreBackMatchReport } from './core/rpg/match-development';
import { buildStatBlock, resolveHook } from './core/rpg/stat-block';
import { ArcadeMatch } from './core/services/arcade-match';
import { GameStateService } from './core/services/game-state.service';
import { MatchEngineService } from './core/services/match-engine.service';
import { SaveService } from './core/services/save.service';
import { SeasonService } from './core/services/season.service';
import { TrainingService } from './core/services/training.service';
import { createNewGame } from './data/generators';
import { MatchConfig, MatchResult } from './models/match.model';
import { Player } from './models/player.model';
import { Team } from './models/team.model';

function career() {
  return createNewGame({ managerName: 'Anticipation', clubName: 'Reference FC', seed: 101010 });
}

function matchSetup() {
  const [home, away] = career().teams;
  const config: MatchConfig = {
    mode: 'instant', controllerMode: 'auto', seed: 202, fixtureId: 'anticipation', controlledTeamId: home.id,
    halfMinutes: 3, difficulty: 'normal', assist: 'balanced', playerLockId: null, weather: 'clear', inputDevice: 'ai',
    camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true },
  };
  return { home, away, config, match: new ArcadeMatch(home, away, config) };
}

function cumulativeXp(player: Player): number {
  return player.xp + Array.from({ length: player.level - 1 }, (_, index) => xpToNextForLevel(index + 1))
    .reduce((total, xp) => total + xp, 0);
}

describe('Centre-back development', () => {
  it('attributes interceptions to actual participants in a complete match', () => {
    const { home, away, match } = matchSetup();
    const result = match.result();
    expect(result.homeStats.interceptions + result.awayStats.interceptions).toBeGreaterThan(0);
    for (const [team, teamInterceptions] of [[home, result.homeStats.interceptions], [away, result.awayStats.interceptions]] as const) {
      const appearances = team.players.flatMap((player) => result.participation?.[player.id] ?? []);
      expect(appearances.filter((appearance) => appearance.started)).toHaveLength(11);
      expect(appearances.every((appearance) => appearance.minutes > 0)).toBe(true);
      expect(appearances.reduce((total, appearance) => total + appearance.interceptions, 0)).toBe(teamInterceptions);
      expect(appearances.length).toBeLessThan(team.players.length);
    }
  });

  it('preserves the outgoing, incoming and unused appearances across a JSON checkpoint', () => {
    const { home, away, config, match } = matchSetup();
    const starterActor = match.actors.find((actor) => actor.side === 'home' && isCentreBackPosition(actor.slotPosition ?? ''))!;
    const starter = starterActor.player;
    const [incoming, unused] = match.bench();
    match.elapsed = 120;
    match.recordInterception(starterActor);
    expect(match.makeSub(starter.id, incoming.id)).toBe(true);
    match.elapsed = 160;
    match.recordInterception(starterActor);
    const checkpoint = JSON.parse(JSON.stringify(match.checkpoint()));
    const resumed = new ArcadeMatch(home, away, config);
    expect(resumed.restore(checkpoint)).toBe(true);

    for (const current of [match, resumed]) {
      current.elapsed = 368;
      current.finish();
    }
    const participation = resumed.result().participation!;
    expect(participation).toEqual(match.result().participation);
    expect(participation[starter.id]).toMatchObject({ started: true, minutes: 30, interceptions: 1 });
    expect(participation[incoming.id]).toMatchObject({ started: false, minutes: 62, interceptions: 1 });
    expect(participation[unused.id]).toBeUndefined();

    delete checkpoint.appearances;
    const legacy = new ArcadeMatch(home, away, config);
    expect(legacy.restore(checkpoint)).toBe(true);
    legacy.finish();
    expect(legacy.result().participation).toBeUndefined();
  });

  it('stops the appearance at a sending-off and keeps the player off the bench', () => {
    const { match } = matchSetup();
    const defender = match.actors.find((actor) => actor.side === 'home' && isCentreBackPosition(actor.slotPosition ?? ''))!;
    const victim = match.actors.find((actor) => actor.side === 'away')!;
    defender.card = 'yellow';
    match.elapsed = 144;
    callFoul(match, defender, victim, true, 9);
    expect(defender.active).toBe(false);
    expect(match.bench()).not.toContainEqual(defender.player);
    match.elapsed = 368;
    match.finish();
    expect(match.result().participation?.[defender.player.id].minutes).toBe(36);
  });

  it('uses the chosen effect only after the milestone and in the right position and situation', () => {
    const player = career().teams[0].players.find((entry) => isCentreBackPosition(entry.position))!;
    player.traitIds = [];
    player.talentRanks = {};
    player.dna = undefined;
    chooseCentreBackPath(player, 'stopper');
    expect(resolveHook(buildStatBlock(player), 'tackleWin', 1, Cond.outOfPossession)).toBe(1);
    player.centreBackDevelopment!.trained = true;
    player.centreBackDevelopment!.interceptions = ANTICIPATION_TARGET;
    const stopper = buildStatBlock(player, { slotPosition: 'LCB' });
    expect(resolveHook(stopper, 'tackleWin', 1, Cond.outOfPossession)).toBe(1.05);
    expect(resolveHook(stopper, 'tackleWin', 1, Cond.outOfPossession | Cond.inOppHalf)).toBe(1);
    expect(resolveHook(buildStatBlock(player, { slotPosition: 'LB' }), 'tackleWin', 1, Cond.outOfPossession)).toBe(1);
    chooseCentreBackPath(player, 'bpd');
    expect(player.centreBackDevelopment!.path).toBe('stopper');

    player.centreBackDevelopment = { path: 'bpd', trained: true, interceptions: ANTICIPATION_TARGET };
    const builder = buildStatBlock(player);
    expect(resolveHook(builder, 'passError', 1, Cond.underPressure)).toBe(0.94);
    expect(resolveHook(builder, 'passError', 1, 0)).toBe(1);
  });

  it('previews, trains, books substitute XP exactly once and reloads the committed project', async () => {
    const quick = (home: Team, away: Team, week: number, _seed?: number, fixtureId = '', knockout = false) =>
      quickSimulate(home, away, { fixtureId, week, season: 1, knockout });
    TestBed.configureTestingModule({ providers: [{ provide: MatchEngineService, useValue: {
      simulate: quick, simulateAsync: async (...args: Parameters<typeof quick>) => quick(...args),
    } }] });
    const gs = TestBed.inject(GameStateService);
    const season = TestBed.inject(SeasonService);
    const training = TestBed.inject(TrainingService);
    const saves = TestBed.inject(SaveService);
    const game = career();
    game.settings.autoSave = false;
    const own = game.teams.find((team) => team.id === game.clubId)!;
    const player = own.players.find((candidate) => isCentreBackPosition(candidate.position))!;
    const unused = own.players.find((candidate) => candidate.id !== player.id && isCentreBackPosition(candidate.position))!;
    chooseCentreBackPath(player, 'bpd');
    chooseCentreBackPath(unused, 'stopper');
    player.personalGoal = { type: 'appearances', target: 99, progress: 0, rewardXp: 220, completed: false };
    player.centreBackDevelopment!.interceptions = ANTICIPATION_TARGET - 1;
    const plan = { id: 'test-training', slot: 0, scope: 'individual', intensity: 'normal', drillId: ANTICIPATION_DRILL, targetIds: [player.id] } as const;
    const session = { ...plan, targetIds: [...plan.targetIds] };
    const forecast = training.preview(game, [session]).sessions[0].players[0];
    expect(forecast.fitnessDelta).toBeLessThan(0);
    expect(training.executePlan(game, [session]).sessions[0].players[0].fitnessDelta).toBe(forecast.fitnessDelta);
    gs.importState(game);
    const trained = gs.squad().find((candidate) => candidate.id === player.id)!;
    const xpBefore = cumulativeXp(trained);
    expect(trained.centreBackDevelopment!.trained).toBe(true);

    const result: MatchResult = season.simulatePlayerMatch()!;
    result.ratings[player.id] = 7;
    result.participation = { [player.id]: { started: false, position: 'RCB', minutes: 18, interceptions: 2 } };
    const preview = centreBackMatchReport(trained, result, (result.homeScore - result.awayScore) * (result.homeTeamId === own.id ? 1 : -1))!;
    expect(preview).toMatchObject({ status: 'substitute', gained: 1, newlyUnlocked: true, xp: { minutes: 8, role: 24 } });
    expect(centreBackMatchReport(unused, result, 0)).toMatchObject({ status: 'unused', gained: 0 });
    expect(centreBackMatchReport(trained, { ...result, participation: undefined }, 0)).toMatchObject({ status: 'untracked', gained: 0 });
    expect((await Promise.all([season.commitWeek(result), season.commitWeek(result)])).sort()).toEqual([false, true]);
    const after = gs.squad().find((candidate) => candidate.id === player.id)!;
    expect(cumulativeXp(after) - xpBefore).toBe(preview.xp!.total);
    expect(anticipationUnlocked(after.centreBackDevelopment)).toBe(true);
    expect(gs.game()!.results[0].centreBackDevelopment).toContainEqual(preview);
    expect((await gs.saveNow()).ok).toBe(true);
    const loaded = saves.load();
    expect(loaded.status).toBe('ok');
    if (loaded.status !== 'ok') throw new Error('Expected a valid save');
    expect(loaded.state.results[0].centreBackDevelopment).toContainEqual(preview);
    expect(loaded.state.teams.find((team) => team.id === own.id)?.players.find((candidate) => candidate.id === player.id)?.centreBackDevelopment)
      .toEqual(after.centreBackDevelopment);
  });
});
