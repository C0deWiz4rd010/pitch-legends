import { TestBed } from '@angular/core/testing';
import { quickSimulate } from './core/career/quick-sim';
import { developPlayer } from './core/career/lifecycle';
import { computeOverall } from './core/ratings';
import { applyAttributeGrowth, previewAttributeGrowth } from './core/rpg/attribute-growth';
import { roleMatchReport, roleMatchReports } from './core/rpg/match-development';
import { roleActionCount, ROLE_GOALS } from './core/rpg/role-contributions';
import { GameStateService } from './core/services/game-state.service';
import { MatchEngineService } from './core/services/match-engine.service';
import { RpgService } from './core/services/rpg.service';
import { SeasonService } from './core/services/season.service';
import { TrainingService } from './core/services/training.service';
import { Rng } from './core/util';
import { createNewGame } from './data/generators';
import { emptyMatchRoleActions } from './models/match.model';
import type { GameState, TrainingSessionPlan } from './models/game.model';
import type { Team } from './models/team.model';

function career(): GameState {
  return createNewGame({ managerName: 'Coach', clubName: 'Reference FC', seed: 101010 });
}

const quick = (home: Team, away: Team, week: number, _seed?: number, fixtureId = '', knockout = false) =>
  quickSimulate(home, away, { fixtureId, week, season: 1, knockout });

describe('Career role development', () => {
  it('uses the assigned position and keeps match notes and scoring out of the roles award', () => {
    const [home, away] = career().teams;
    const p = home.players.find((player) => player.positionGroup === 'DEF')!;
    const result = quick(home, away, 1, undefined, 'assigned-role');
    const entry = { started: false, minutes: 45, position: 'CM', interceptions: 9, roleActions: { ...emptyMatchRoleActions(), progressivePasses: 3 } };
    result.participation = { [p.id]: entry };
    const report = roleMatchReport(p, result, 0);
    expect(report).toMatchObject({ group: 'MID', actions: 3, xp: { minutes: 21, role: 21, outcome: 5 } });
    result.ratings[p.id] = 10;
    result.contributions[p.id] = { goals: 3, assists: 1, yellows: 0, reds: 0 };
    expect(roleMatchReport(p, result, 0)).toEqual(report);
    entry.minutes = 0;
    expect(roleMatchReport(p, result, 0)).toBeNull();
    result.participation = undefined;
    expect(roleMatchReport(p, result, 0)).toBeNull();
  });

  it('attributes complete live telemetry to the same players as the team statistics', () => {
    const [home, away] = career().teams;
    const result = new MatchEngineService().simulate(home, away, 1, 202, 'role-telemetry');
    const reports = roleMatchReports(home, result);
    expect(new Set(reports.map((entry) => entry.group))).toEqual(new Set(['GK', 'DEF', 'MID', 'ATT']));
    for (const [team, stats] of [[home, result.homeStats], [away, result.awayStats]] as const) {
      const appearances = team.players.flatMap((player) => result.participation?.[player.id] ?? []);
      expect(appearances.reduce((sum, entry) => sum + entry.interceptions, 0)).toBe(stats.interceptions);
      expect(appearances.reduce((sum, entry) => sum + (entry.roleActions?.tacklesWon ?? 0), 0)).toBe(stats.tacklesWon);
      expect(appearances.reduce((sum, entry) => sum + (entry.roleActions?.saves ?? 0), 0)).toBe(stats.saves);
    }
    expect(reports.some((entry) => entry.group === 'MID' && entry.actions > 0)).toBe(true);
    expect(reports.some((entry) => entry.group === 'ATT' && entry.actions > 0)).toBe(true);
  });

  it('produces repeatable background roles and credits only possible signature contributions', () => {
    const [home, away] = career().teams;
    const fixtureId = 'background-role-reference';
    const result = quick(home, away, 1, undefined, fixtureId);
    expect(result).toEqual(quick(home, away, 1, undefined, fixtureId));
    expect(result.participationEstimated).toBe(true);
    for (const [team, stats, opponentShots, opponentGoals] of [
      [home, result.homeStats, result.awayStats.shotsOnTarget, result.awayScore],
      [away, result.awayStats, result.homeStats.shotsOnTarget, result.homeScore],
    ] as const) {
      const reports = roleMatchReports(team, result);
      const ids = new Set(team.formation.slots.map((slot) => slot.playerId));
      expect(reports.every((entry) => ids.has(entry.playerId) && entry.minutes <= 90)).toBe(true);
      expect(stats.saves).toBeLessThanOrEqual(opponentShots - opponentGoals);
      expect(stats.interceptions).toBeGreaterThan(0);
      expect(reports.some((entry) => entry.group === 'MID' && entry.actions > 0)).toBe(true);
      expect(reports.some((entry) => entry.group === 'ATT' && entry.actions > 0)).toBe(true);
    }
    expect(new Set(result.signatures?.map((entry) => entry.side))).toEqual(new Set(['home', 'away']));
    for (const entry of result.signatures ?? []) {
      const appearance = result.participation![entry.playerId];
      const role = roleMatchReports(entry.side === 'home' ? home : away, result).find((report) => report.playerId === entry.playerId)!;
      expect(entry.shots).toBeLessThanOrEqual(appearance.roleActions!.qualityShots);
      expect(entry.goals).toBeLessThanOrEqual(result.contributions[entry.playerId].goals);
      expect(entry.roleActions ?? 0).toBeLessThanOrEqual(roleActionCount(role.group, appearance));
    }
  });

  it('uses one advancement ceiling for purchases, forecasts and age-based development', () => {
    const game = career();
    const own = game.teams.find((team) => team.id === game.clubId)!;
    const p = own.players.find((player) => player.positionGroup === 'DEF')!;
    p.attributes = { pace: 70, shooting: 70, passing: 70, dribbling: 70, defending: 70, physical: 70, stamina: 70, goalkeeping: 70 };
    p.overall = computeOverall(p.attributes, p.positionGroup);
    p.potential = p.overall;
    p.skillPoints = 10;
    p.age = 20;
    const plan: TrainingSessionPlan = { id: 'growth-ceiling', slot: 0, drillId: 'tackling', scope: 'individual', intensity: 'normal', targetIds: [p.id] };
    const training = TestBed.inject(TrainingService);
    const rpg = TestBed.inject(RpgService);
    expect(previewAttributeGrowth(p, 'defending', 2)).toBe(1);
    const before = training.preview(game, [plan]).sessions[0].players[0];
    expect(before.growthChance).toBeGreaterThan(0);
    expect(before.breakthroughChance).toBe(0);
    expect(applyAttributeGrowth(p, 'defending', 2)).toBe(1);
    expect(training.preview(game, [plan]).sessions[0].players[0].growthChance).toBe(0);
    expect(rpg.upgradeAttribute(p, 'defending')).toBe(false);
    expect(p.skillPoints).toBe(10);
    const ceiling = p.potential;
    training.simulateAiTrainingWeek([p], 20, 'cap');
    developPlayer(p, new Rng(79), 4);
    expect(p.potential).toBe(ceiling);
    expect(p.overall).toBeLessThanOrEqual(ceiling);
  });

  it('books both clubs’ signature reports and each role objective once on career commit', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: MatchEngineService, useValue: {
      simulate: quick, simulateAsync: async (...args: Parameters<typeof quick>) => quick(...args),
    } }] });
    const gs = TestBed.inject(GameStateService);
    const season = TestBed.inject(SeasonService);
    const game = career();
    game.settings.autoSave = false;
    gs.importState(game);
    const result = season.simulatePlayerMatch()!;
    const own = gs.playerTeam()!;
    const opponent = gs.teamById(result.homeTeamId === own.id ? result.awayTeamId : result.homeTeamId)!;
    const observe = [own, opponent].map((team) => {
      const reports = result.signatures!.filter((entry) => entry.side === (team.id === result.homeTeamId ? 'home' : 'away'));
      expect(reports.length).toBeGreaterThan(0);
      return { team, entry: reports[0] };
    });
    const defender = roleMatchReports(own, result).find((entry) => entry.group === 'DEF' && entry.actions > 0)!;
    expect(defender).toBeDefined();
    gs.mutate((draft) => {
      const player = draft.teams.find((team) => team.id === own.id)!.players.find((candidate) => candidate.id === defender.playerId)!;
      player.personalGoal = { type: ROLE_GOALS.DEF.type, target: defender.actions, progress: 0, rewardXp: 220, completed: false };
    });
    expect((await Promise.all([season.commitWeek(result), season.commitWeek(result)])).sort()).toEqual([false, true]);
    for (const { team, entry } of observe) {
      const state = gs.teamById(team.id)!.players.find((p) => p.id === entry.playerId)!.dna!.signatures!.find((signature) => signature.id === entry.signatureId)!;
      expect(state.progress).toMatchObject({ activations: entry.activations, shots: entry.shots, goals: entry.goals });
    }
    const committed = gs.playerTeam()!.players.find((p) => p.id === defender.playerId)!;
    expect(committed.personalGoal).toMatchObject({ completed: true, progress: defender.actions });
    expect(gs.game()!.results[0].roleDevelopment).toContainEqual(defender);
  });
});
