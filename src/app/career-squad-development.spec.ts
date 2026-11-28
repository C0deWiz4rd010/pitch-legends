import { TestBed } from '@angular/core/testing';
import { academyIntake } from './core/career/lifecycle';
import { tierOfTeam } from './core/career/finance';
import { quickSimulate } from './core/career/quick-sim';
import { CareerService } from './core/services/career.service';
import { GameStateService } from './core/services/game-state.service';
import { MatchEngineService } from './core/services/match-engine.service';
import { SeasonService } from './core/services/season.service';
import { Team } from './models/team.model';
import { roomView } from './core/career/dressing-room';
import { playingTimePromise, promiseAtClub, recordPlayingTime } from './core/career/playing-time';
import { deliverScoutReports } from './core/career/scouting';
import { scoutingView } from './core/career/scouting-view';
import {
  advanceInjury,
  applyInjury,
  createInjury,
  rehabForecast,
  relapseRisk,
  returnMinutes,
  setRehabPlan,
} from './core/injury-engine';
import { positionFamiliarity } from './core/ratings';
import { addPositionExperience, setYouthFocus } from './core/rpg/youth-development';
import { SaveService } from './core/services/save.service';
import { TrainingService } from './core/services/training.service';
import {
  listPlayerForTransfer,
  recommendedContract,
  renewPlayerContract,
  processTransferWeek,
  resolveIncomingOffer,
  returnSeasonLoans,
} from './core/transfer-engine';
import { createNewGame } from './data/generators';
import { TrainingSessionPlan } from './models/game.model';
import { emptyTeamMatchStats, MatchResult } from './models/match.model';
import { Player } from './models/player.model';

function career(seed = 303) {
  const game = createNewGame({ managerName: 'Coach', clubName: 'Development FC', seed });
  const club = game.teams.find((team) => team.id === game.clubId)!;
  return { game, club };
}

function result(player: Player, minutes: number, week = 1): MatchResult {
  return {
    id: `result-${week}`,
    fixtureId: `fixture-${week}`,
    week,
    homeTeamId: 'home',
    awayTeamId: 'away',
    homeTeamName: 'Home',
    awayTeamName: 'Away',
    homeScore: 1,
    awayScore: 0,
    events: [],
    keyframes: [],
    homeStats: emptyTeamMatchStats(),
    awayStats: emptyTeamMatchStats(),
    played: true,
    ratings: {},
    contributions: {},
    manOfTheMatchId: null,
    participation: {
      [player.id]: { started: minutes > 45, minutes, position: player.position, interceptions: 0 },
    },
  };
}

describe('Career squad development', () => {
  it('fills free training slots with a valid draft and protects tired players', () => {
    const { game, club } = career();
    const training = TestBed.inject(TrainingService);
    const tired = club.players[0];
    tired.fitness = 43;
    const draft: TrainingSessionPlan = {
      id: 'manual',
      slot: 1,
      drillId: 'finishing',
      scope: 'individual',
      intensity: 'light',
      targetIds: [club.players[1].id],
    };
    const proposed = training.template(game, 'development', [draft]);
    expect(proposed.plans).toHaveLength(2);
    expect(proposed.plans[0]).toMatchObject({
      drillId: 'recovery',
      targetIds: expect.arrayContaining([tired.id]),
    });
    expect(proposed.plans.every((plan) => plan.slot !== 1)).toBe(true);
    expect(training.template(game, 'development', [draft])).toEqual(proposed);
    expect(training.executePlan(game, [draft, ...proposed.plans]).ok).toBe(true);
    expect(training.template(game, 'development', []).plans).toEqual([]);
  });

  it('shows consistent rehab costs, risk and a gradual return to playing time', () => {
    const { club } = career();
    const player = club.players[0];
    const injury = {
      ...createInjury({ seed: 18, player, cause: 'contact', season: 1, week: 1 }),
      remainingWeeks: 4,
    };
    applyInjury(player, injury);
    expect(rehabForecast(injury, 'accelerated', 1).available).toBe(false);
    expect(setRehabPlan(player, 'conservative', 2).ok).toBe(true);
    expect(player.injuryWeeks).toBe(5);
    expect(setRehabPlan(player, 'standard', 2).ok).toBe(true);
    expect(player.injuryWeeks).toBe(4);
    expect(player.medical.activeInjury?.recurrenceRisk).toBeCloseTo(injury.recurrenceRisk);
    const forecast = rehabForecast(player.medical.activeInjury!, 'accelerated', 2);
    expect(setRehabPlan(player, 'accelerated', 2)).toEqual({ ok: true, cost: forecast.cost });
    expect(player.injuryWeeks).toBe(forecast.weeks);
    expect(returnMinutes(player, 1, 2)).toBe(0);
    for (let week = 2; week <= 4; week++) advanceInjury(player, 1, week, 2);
    expect(returnMinutes(player, 1, 5)).toBe(30);
    expect(relapseRisk(player, 1, 5, 0.8)).toBeGreaterThan(relapseRisk(player, 1, 5, 0.2));
    expect(relapseRisk(player, 1, 6, 0.8)).toBeLessThan(relapseRisk(player, 1, 5, 0.8));
    expect(relapseRisk(player, 1, 9, 1)).toBe(0);
    expect(returnMinutes(player, 1, 6)).toBe(45);
    expect(returnMinutes(player, 1, 7)).toBeNull();
  });

  it('applies mentorship and learns a new position through first-team development', () => {
    const { game, club } = career();
    const training = TestBed.inject(TrainingService);
    const [player, mentor] = club.players.filter((candidate) => candidate.positionGroup === 'DEF');
    player.age = 19;
    mentor.age = 30;
    const position = player.position === 'LB' ? 'RB' : 'LB';
    player.altPositions = [];
    expect(setYouthFocus(player, position, mentor.id, club.players)).toBe(true);
    expect(positionFamiliarity(player, position)).toBe(0.82);
    const plan: TrainingSessionPlan = {
      id: 'development',
      slot: 0,
      drillId: 'tackling',
      scope: 'individual',
      intensity: 'normal',
      targetIds: [player.id],
    };
    const outcome = training.executePlan(game, [plan]);
    expect(outcome.ok).toBe(true);
    const trained = club.players.find((candidate) => candidate.id === player.id)!;
    expect(trained.youthDevelopment?.points).toBe(10);
    expect(positionFamiliarity(trained, position)).toBeGreaterThan(0.82);
    expect(addPositionExperience(trained, 'ST', 18)).toBe(0);
    for (let match = 0; match < 5; match++) addPositionExperience(trained, position, 18);
    expect(positionFamiliarity(trained, position)).toBe(0.92);
    expect(trained.altPositions).toContain(position);
  });

  it('compares promised minutes only across eligible matches and persists the sample window', () => {
    const { game, club } = career();
    const player = club.players[0];
    player.contractPromise = playingTimePromise(club.id, 'starter');
    for (let match = 1; match <= 5; match++)
      recordPlayingTime(player, club.id, result(player, 0, match), 1);
    expect(roomView(game).find((entry) => entry.player.id === player.id)?.shortOfTime).toBe(false);
    player.injuryWeeks = 2;
    recordPlayingTime(player, club.id, result(player, 0, 6), 1);
    expect(player.contractPromise.samples).toHaveLength(5);
    player.injuryWeeks = 0;
    recordPlayingTime(player, club.id, result(player, 0, 7), 1);
    expect(roomView(game).find((entry) => entry.player.id === player.id)).toMatchObject({
      promised: true,
      eligibleMatches: 6,
      shortOfTime: true,
    });
    for (let match = 8; match <= 17; match++)
      recordPlayingTime(player, club.id, result(player, 90, match), 1);
    const imported = TestBed.inject(SaveService).parseImport(JSON.stringify(game));
    expect(roomView(imported).find((entry) => entry.player.id === player.id)).toMatchObject({
      played: 1,
      eligibleMatches: 10,
      shortOfTime: false,
    });
  });

  it('loans out a listed prospect, records borrower development and restores the parent promise', () => {
    const { game, club } = career(931);
    const player = club.players.find((candidate) => candidate.positionGroup !== 'GK')!;
    player.age = 19;
    player.contractPromise = playingTimePromise(club.id, 'prospect');
    player.contractPromise.samples.push(0.5);
    for (const team of game.teams) team.wageBudget = 200_000;
    expect(listPlayerForTransfer(game, player.id, 1_000_000, true).ok).toBe(true);
    processTransferWeek(game);
    const offer = game.transfers.negotiations.find(
      (candidate) => candidate.direction === 'incoming' && candidate.playerId === player.id,
    )!;
    expect(offer.kind).toBe('loan');
    expect(resolveIncomingOffer(game, offer.id, 'accept').ok).toBe(true);
    const loan = game.transfers.loans.find((deal) => deal.playerId === player.id)!;
    expect(promiseAtClub(player, loan.borrowerTeamId, loan)?.role).toBe(offer.contract?.squadRole);
    recordPlayingTime(player, loan.borrowerTeamId, result(player, 62), game.league.season, loan);
    expect(loan.development).toMatchObject({ minutes: 62, appearances: 1 });
    expect(player.contractPromise.samples).toEqual([0.5]);
    expect(loan.promise?.samples[0]).toBeCloseTo(62 / 90);
    const renewed = { ...recommendedContract(player), squadRole: 'prospect' as const };
    const before = player.contractWeeks;
    expect(renewPlayerContract(game, player.id, renewed).ok).toBe(true);
    expect(player.contractWeeks).toBe(before + renewed.weeks);
    expect(loan.promise?.samples[0]).toBeCloseTo(62 / 90);

    const loaded = TestBed.inject(SaveService).parseImport(JSON.stringify(game));
    loaded.league.season++;
    returnSeasonLoans(loaded);
    const returned = loaded.teams
      .find((team) => team.id === club.id)
      ?.players.find((candidate) => candidate.id === player.id);
    expect(returned?.contractPromise).toEqual(player.contractPromise);
    expect(loaded.transfers.loans.find((deal) => deal.id === loan.id)).toMatchObject({
      active: false,
      development: { minutes: 62 },
    });
  });

  it('carries an academy plan, rehab, a renewal and a loan through promotion and reload', async () => {
    const game = createNewGame({
      managerName: 'Coach',
      clubName: 'Promotion FC',
      seed: 871,
      startTier: 2,
    });
    const club = game.teams.find((team) => team.id === game.clubId)!;
    game.settings.autoSave = false;
    const simulate = (
      home: Team,
      away: Team,
      week: number,
      _seed?: number,
      fixtureId = '',
      knockout = false,
    ) => quickSimulate(home, away, { fixtureId, week, season: game.league.season, knockout });
    TestBed.configureTestingModule({
      providers: [
        {
          provide: MatchEngineService,
          useValue: {
            simulate,
            simulateAsync: async (...args: Parameters<typeof simulate>) => simulate(...args),
          },
        },
      ],
    });
    const gs = TestBed.inject(GameStateService);
    const season = TestBed.inject(SeasonService);
    const academy = TestBed.inject(CareerService);
    const saves = TestBed.inject(SaveService);
    const training = TestBed.inject(TrainingService);
    game.academy.prospects = academyIntake(game);
    const prospect = game.academy.prospects.find((player) => player.positionGroup !== 'GK')!;
    const loaned = club.players.find(
      (player) => player.id !== prospect.id && player.positionGroup === 'ATT',
    )!;
    const injured = club.players.find((player) => player.positionGroup === 'DEF')!;
    const borrower = game.teams.find(
      (team) =>
        team.id !== club.id && team.players.some((player) => player.positionGroup === 'ATT'),
    )!;
    borrower.wageBudget = 200_000;
    club.wageBudget = 200_000;
    loaned.age = 20;
    loaned.contractWeeks = 104;
    injured.contractWeeks = 104;
    const contract = { ...recommendedContract(injured), squadRole: 'rotation' as const };
    expect(renewPlayerContract(game, injured.id, contract).ok).toBe(true);
    const injury = {
      ...createInjury({ seed: 41, player: injured, cause: 'contact', season: 1, week: 1 }),
      remainingWeeks: 1,
    };
    applyInjury(injured, injury);
    expect(setRehabPlan(injured, 'conservative', 1).ok).toBe(true);

    expect(listPlayerForTransfer(game, loaned.id, 1_000_000, true).ok).toBe(true);
    for (const team of game.teams) team.wageBudget = Math.max(team.wageBudget, 200_000);
    processTransferWeek(game);
    const offer = game.transfers.negotiations.find(
      (item) => item.direction === 'incoming' && item.playerId === loaned.id,
    )!;
    expect(resolveIncomingOffer(game, offer.id, 'accept').ok).toBe(true);
    const loan = game.transfers.loans.find((item) => item.playerId === loaned.id)!;
    const loanClub = game.teams.find((team) => team.id === loan.borrowerTeamId)!;
    const forwardSlot =
      loanClub.formation.slots.find((slot) => slot.position === loaned.position) ??
      loanClub.formation.slots.find((slot) => slot.position === 'ST')!;
    for (const slot of loanClub.formation.slots)
      if (slot.playerId === loaned.id) slot.playerId = forwardSlot.playerId;
    forwardSlot.playerId = loaned.id;

    gs.importState(game);
    expect(academy.developYouth(prospect.id, prospect.position)).toBe(true);
    expect(academy.promoteProspect(prospect.id).ok).toBe(true);
    gs.mutate((draft) => {
      const plan = {
        id: 'prospect-training',
        slot: 0 as const,
        drillId: 'video',
        scope: 'individual' as const,
        intensity: 'light' as const,
        targetIds: [prospect.id],
      };
      expect(training.executePlan(draft, [plan]).ok).toBe(true);
    });

    while (!gs.seasonOver()) {
      const match = season.simulatePlayerMatch()!;
      const atHome = match.homeTeamId === club.id;
      expect(
        await season.commitWeek({ ...match, homeScore: atHome ? 2 : 0, awayScore: atHome ? 0 : 2 }),
      ).toBe(true);
    }
    const completed = saves.parseImport(JSON.stringify(gs.game()));
    expect(
      completed.teams
        .find((team) => team.id === club.id)
        ?.players.find((player) => player.id === injured.id)?.medical.history,
    ).not.toHaveLength(0);
    expect(
      completed.transfers.loans.find((item) => item.id === loan.id)?.development?.minutes,
    ).toBeGreaterThan(0);
    gs.importState(completed);
    season.startNextSeason();
    const continued = saves.parseImport(JSON.stringify(gs.game()));
    const freshClub = continued.teams.find((team) => team.id === club.id)!;
    expect(continued.league.season).toBe(2);
    expect(tierOfTeam(continued, club.id)).toBe(1);
    expect(freshClub.players.some((player) => player.id === loaned.id)).toBe(true);
    expect(
      freshClub.players.find((player) => player.id === prospect.id)?.youthDevelopment?.points,
    ).toBeGreaterThan(0);
    const renewed = freshClub.players.find((player) => player.id === injured.id);
    expect(renewed?.contractPromise?.role).toBe('rotation');
    expect(renewed?.salary).toBe(contract.salary);
  }, 30_000);

  it('projects the same ranges regardless of the scouting entry point', () => {
    const { game } = career();
    const player = game.teams.find((team) => team.id !== game.clubId)!.players[0];
    const unscouted = scoutingView(player, null, 0);
    expect(unscouted.potential).toBeNull();
    expect(unscouted.role).toBeNull();
    expect(unscouted.overall.low).toBeLessThan(unscouted.overall.high);
    deliverScoutReports(game, [player], 1, 1);
    const regional = scoutingView(player, game.transfers.reports[0], 0);
    expect(regional.overall).toEqual({ low: player.overall - 1, high: player.overall + 1 });
    expect(
      regional.keyAttributes.every(
        (attribute) => regional.attributes[attribute.key] === attribute.range,
      ),
    ).toBe(true);
    expect(regional.radar.defending).toBe(
      (regional.attributes.defending.low + regional.attributes.defending.high) / 2,
    );
    deliverScoutReports(game, [player], 1, 0);
    const exact = scoutingView(player, game.transfers.reports[0], 0);
    expect(exact.radar).toEqual(player.attributes);
    expect(exact.potential).toEqual({ low: player.potential, high: player.potential });
  });
});
