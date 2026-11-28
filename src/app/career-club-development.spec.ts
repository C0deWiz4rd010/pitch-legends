import { TestBed } from '@angular/core/testing';
import { clubPolicy, rotateAiLineup } from './core/career/ai-club';
import { clubSeasonReport, recordClubMovement, recordClubResult } from './core/career/club-season';
import { eligibleEvents } from './core/career/dressing-room';
import { operatingBudget } from './core/career/finance';
import { chooseManagerPath, managerAttribute } from './core/career/manager-effects';
import { archiveEntry, buildSeasonReview } from './core/career/season-review';
import { staffEffect } from './core/career/staff';
import { CareerService } from './core/services/career.service';
import { GameStateService } from './core/services/game-state.service';
import { SaveService } from './core/services/save.service';
import { academyIntake } from './core/career/lifecycle';
import { weeklyPress } from './core/career/press-conference';
import { weeklyWageBill } from './core/transfer-engine';
import { createNewGame } from './data/generators';
import { emptyDressingRoom } from './models/dressing-room.model';
import type { MatchResult } from './models/match.model';
import type { StaffMember } from './models/staff.model';

const career = (startTier: 1 | 2 = 1) =>
  createNewGame({ managerName: 'Coach', clubName: 'Profile FC', seed: 34004, startTier });

describe('Manager paths and living clubs', () => {
  it('switches paths at most once per season and keeps perks and path on reload', () => {
    const game = career();
    const { manager } = game;
    manager.perks.youthDevelopment = 2;
    const base = managerAttribute(manager, 'youthDevelopment');
    expect(chooseManagerPath(manager, 'academy', 1)).toBe(true);
    expect(managerAttribute(manager, 'youthDevelopment')).toBe(base + 6);
    expect(chooseManagerPath(manager, 'negotiation', 1)).toBe(false);
    const reloaded = TestBed.inject(SaveService).parseImport(JSON.stringify(game));
    expect(reloaded.manager.careerPath).toEqual({ id: 'academy', selectedSeason: 1 });
    expect(chooseManagerPath(reloaded.manager, 'negotiation', 2)).toBe(true);
    expect(managerAttribute(reloaded.manager, 'youthDevelopment')).toBe(base);
    expect(reloaded.manager.perks.youthDevelopment).toBe(2);
  });

  it('forecasts two distinct operating budgets and diminishes overlap between staff and facilities', () => {
    const small = career(2);
    const large = career();
    const smallClub = small.teams.find((team) => team.id === small.clubId)!;
    const largeClub = large.teams.find((team) => team.id === large.clubId)!;
    largeClub.reputation = 88;
    largeClub.facilities.stadium = 3;
    const smallBudget = operatingBudget(smallClub, 2, weeklyWageBill(small, small.clubId));
    const largeBudget = operatingBudget(largeClub, 1, weeklyWageBill(large, large.clubId));
    expect(smallBudget.margin).toBeLessThan(largeBudget.margin);
    expect(smallBudget.reserve).toBe(smallBudget.cost * 4);
    const hire = { role: 'assistant', rating: 85, salary: 1700 } as StaffMember;
    const original = staffEffect(small, 'assistant', hire);
    smallClub.facilities.trainingGround = 5;
    expect(staffEffect(small, 'assistant', hire)).toBeLessThan(original);
    expect(staffEffect(small, 'assistant', hire)).toBeGreaterThan(0);
    const staffed = operatingBudget(
      smallClub,
      2,
      smallBudget.cost - smallBudget.operatingCosts,
      hire.salary,
    );
    expect(staffed.cost - smallBudget.cost).toBe(4 * 1400 + hire.salary);
  });

  it('rotates a fatigued starter and gives a comparable prospect minutes at an academy club', () => {
    const game = career();
    const ai = game.teams.find((team) => team.id !== game.clubId)!;
    const coach = game.managers.find((manager) => manager.clubId === ai.id)!;
    const [starter, youth] = ai.players.filter((player) => player.positionGroup === 'DEF');
    ai.players = [starter, youth];
    ai.formation.slots = [
      { ...ai.formation.slots[1], position: starter.position, playerId: starter.id },
    ];
    youth.position = starter.position;
    youth.age = 19;
    youth.overall = 70;
    youth.potential = 84;
    youth.fitness = 100;
    youth.morale = 70;
    starter.age = 29;
    starter.overall = 72;
    starter.fitness = 100;
    starter.morale = 70;
    coach.recruitmentPhilosophy = 'loyalty';
    rotateAiLineup(game, ai, 5, false);
    expect(ai.formation.slots[0].playerId).toBe(starter.id);
    coach.recruitmentPhilosophy = 'academy';
    expect(clubPolicy(game, ai).facility).toBe('youthAcademy');
    rotateAiLineup(game, ai, 5, false);
    expect(ai.formation.slots[0].playerId).toBe(youth.id);
    starter.fitness = 52;
    coach.recruitmentPhilosophy = 'athletic';
    rotateAiLineup(game, ai, 5, true);
    expect(ai.formation.slots[0].playerId).toBe(youth.id);
    youth.injuryWeeks = 2;
    rotateAiLineup(game, ai, 5, true);
    expect(ai.formation.slots[0].playerId).toBe(starter.id);
  });

  it('bases dressing-room eligibility and press background on actual club data', () => {
    const game = career();
    const club = game.teams.find((team) => team.id === game.clubId)!;
    const room = emptyDressingRoom();
    const ids = () => eligibleEvents(game, club, room).map((event) => event.id);
    expect(ids()).not.toContain('transfer-rumour');
    club.players.slice(0, 3).forEach((player) => (player.fitness = 70));
    expect(ids()).toContain('training-load');
    const ownFixtures = game.league.fixtures.filter((fixture) =>
      [fixture.homeTeamId, fixture.awayTeamId].includes(club.id),
    );
    const last = ownFixtures[ownFixtures.length - 1];
    const opponentId = last.homeTeamId === club.id ? last.awayTeamId : last.homeTeamId;
    const previous = ownFixtures.find(
      (fixture) =>
        fixture !== last && [fixture.homeTeamId, fixture.awayTeamId].includes(opponentId),
    )!;
    const opponent = game.teams.find((team) => team.id === opponentId)!;
    previous.played = true;
    previous.homeScore = previous.homeTeamId === club.id ? 3 : 1;
    previous.awayScore = previous.awayTeamId === club.id ? 3 : 1;
    opponent.tactics.pressing = 'high';
    club.rivalTeamIds.push(opponentId);
    game.league.currentWeek = last.week - 1;
    game.cup.ties = [];
    expect(weeklyPress(game)?.context).toMatchObject({
      lastMeeting: { ownGoals: 3, opponentGoals: 1 },
      opponentPressesHigh: true,
    });
  });

  it('keeps academy chronicle, club-only minutes and the completed archive across loads', () => {
    const game = career();
    game.settings.autoSave = false;
    game.academy.prospects = academyIntake(game);
    const prospect = game.academy.prospects[0];
    const gs = TestBed.inject(GameStateService);
    gs.importState(game);
    expect(TestBed.inject(CareerService).promoteProspect(prospect.id).ok).toBe(true);
    gs.mutate((draft) => {
      const club = draft.teams.find((team) => team.id === draft.clubId)!;
      const promoted = club.players.find((player) => player.id === prospect.id)!;
      expect(promoted.dna?.chronicle?.some((entry) => entry.kind === 'academyPromotion')).toBe(true);
      recordClubResult(draft, club, {
        participation: { [prospect.id]: { minutes: 30 } },
      } as unknown as MatchResult);
      recordClubMovement(draft, {
        id: 'move',
        name: 'A loan',
        kind: 'loan-out',
        week: 2,
        otherClub: 'Other FC',
      });
      recordClubMovement(draft, {
        id: 'move',
        name: 'A loan',
        kind: 'loan-out',
        week: 2,
        otherClub: 'Other FC',
      });
      promoted.overall++;
      draft.archive.push(archiveEntry(draft, buildSeasonReview(draft)));
    });
    const loaded = TestBed.inject(SaveService).parseImport(JSON.stringify(gs.game()));
    const report = loaded.archive[0].development;
    expect(report?.youthMinutes).toBe(30);
    expect(report?.movements.map((entry) => entry.kind)).toEqual(['loan-out', 'academy']);
    expect(report?.progress[0].overallTo).toBe(prospect.overall + 1);
    loaded.league.season++;
    expect(clubSeasonReport(loaded)?.movements).toEqual([]);
  });
});
