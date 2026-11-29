import { SAVE_VERSION } from './models/game.model';
import { TestBed } from '@angular/core/testing';
import { createNewGame } from './data/generators';
import { TrainingSessionPlan } from './models/game.model';
import { PRACTICE_ROUNDS, practiceFor, practiceGrade, practiceMultiplier, practiceRounds } from './core/rpg/optional-training';
import { TrainingService } from './core/services/training.service';
import { SaveService } from './core/services/save.service';

describe('Training camp V2', () => {
  let service: TrainingService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TrainingService);
  });

  it('uses the same deterministic outcome regardless of game difficulty', () => {
    const first = createNewGame({ managerName: 'Coach', clubName: 'Coach FC', seed: 1401 });
    const second = structuredClone(first);
    first.settings.difficulty = 'easy';
    second.settings.difficulty = 'hard';
    const attacker = first.teams.find((team) => team.id === first.clubId)!.players.find((player) => player.positionGroup === 'ATT')!;
    const plan: TrainingSessionPlan = {
      id: 'week-one-slot-zero', slot: 0, drillId: 'finishing', scope: 'individual', intensity: 'normal', targetIds: [attacker.id],
    };

    const previewA = service.preview(first, [plan]);
    const previewB = service.preview(second, [plan]);
    expect(previewA).toEqual(previewB);

    const resultA = service.executePlan(first, [plan]);
    const resultB = service.executePlan(second, [plan]);
    expect(resultA).toEqual(resultB);
    expect(resultA.ok).toBe(true);
    expect(first.trainingWeek.slotsUsed).toBe(1);
    expect(first.trainingWeek.completedSessions).toHaveLength(1);
  });

  it('bounds practice rewards and shares the forecast with the one slot charged on execution', () => {
    const game = createNewGame({ managerName: 'Practice', clubName: 'Practice FC', seed: 1407 });
    const attacker = game.teams.find((team) => team.id === game.clubId)!.players.find((player) => player.positionGroup === 'ATT')!;
    const plan: TrainingSessionPlan = {
      id: 'practice', slot: 0, drillId: 'finishing', scope: 'individual', intensity: 'normal', targetIds: [attacker.id],
    };
    const normal = service.preview(game, [plan]).sessions[0].players[0];
    for (const practiceScore of [0, 3, 7, -1, 4.5]) {
      expect(service.preview(game, [{ ...plan, practiceScore }]).sessions[0].players[0]).toEqual(normal);
    }
    expect(practiceMultiplier({ ...plan, practiceScore: 4 })).toBe(1.1);
    expect(practiceMultiplier({ ...plan, practiceScore: 6, scope: 'unit' })).toBe(1);
    expect(practiceMultiplier({ ...plan, practiceScore: 6, drillId: 'recovery' })).toBe(1);
    expect(practiceMultiplier({ ...plan, grade: 'S' })).toBe(1.5);

    const perfect = { ...plan, practiceScore: PRACTICE_ROUNDS };
    const forecast = service.preview(game, [perfect]).sessions[0].players[0];
    expect(game.trainingWeek.slotsUsed).toBe(0);
    expect(forecast.xpMin).toBeGreaterThan(normal.xpMin);
    expect(Math.abs(forecast.growthChance - normal.growthChance * 1.2)).toBeLessThanOrEqual(1);
    expect(forecast.masteryGain).toBe(Math.round(normal.masteryGain * 1.2));
    expect(forecast.fitnessDelta).toBe(normal.fitnessDelta);
    expect(forecast.injuryRisk).toBe(normal.injuryRisk);

    const result = service.executePlan(game, [perfect]);
    expect(result.ok).toBe(true);
    expect(result.sessions[0].plan.practiceScore).toBe(6);
    expect(result.sessions[0].players[0].xpGained).toBeGreaterThanOrEqual(forecast.xpMin);
    expect(result.sessions[0].players[0].xpGained).toBeLessThanOrEqual(forecast.xpMax);
    expect(service.executePlan(game, [perfect]).ok).toBe(false);
    expect(game.trainingWeek.slotsUsed).toBe(1);
  });

  it('builds six deterministic situations for each supported practice discipline', () => {
    for (const drillId of ['finishing', 'vision', 'tackling', 'handling']) {
      const plan: TrainingSessionPlan = { id: drillId, slot: 0, drillId, scope: 'individual', intensity: 'normal', targetIds: ['player'] };
      const exercise = practiceFor(plan)!;
      const rounds = practiceRounds(exercise, 1407, 'player');
      expect(rounds).toEqual(practiceRounds(exercise, 1407, 'player'));
      expect(rounds.map((round) => round.best).sort()).toEqual([0, 0, 1, 1, 2, 2]);
      expect(rounds.every((round) => round.lanes.length === 3 && new Set(round.lanes).size === 3)).toBe(true);
    }
    expect([3, 4, 5, 6].map(practiceGrade)).toEqual(['B', 'A', 'A', 'S']);
  });

  it('rejects an invalid unit atomically without changing players or slots', () => {
    const game = createNewGame({ managerName: 'Atomic', clubName: 'Atomic FC', seed: 1402 });
    const club = game.teams.find((team) => team.id === game.clubId)!;
    const defenders = club.players.filter((player) => player.positionGroup === 'DEF').slice(0, 2);
    const plan: TrainingSessionPlan = {
      id: 'invalid-unit', slot: 0, drillId: 'tackling', scope: 'unit', intensity: 'light', targetIds: defenders.map((player) => player.id),
    };
    const beforePlayers = structuredClone(club.players);
    const beforeWeek = structuredClone(game.trainingWeek);

    const result = service.executePlan(game, [plan]);

    expect(result.ok).toBe(false);
    expect(result.errors).toContain('unit-count');
    expect(club.players).toEqual(beforePlayers);
    expect(game.trainingWeek).toEqual(beforeWeek);
  });

  it('applies group XP and fitness modifiers and prevents duplicate development targets', () => {
    const game = createNewGame({ managerName: 'Unit', clubName: 'Unit FC', seed: 1403 });
    const club = game.teams.find((team) => team.id === game.clubId)!;
    const midfielders = club.players.filter((player) => player.positionGroup === 'MID').slice(0, 3);
    const individual: TrainingSessionPlan = {
      id: 'individual', slot: 0, drillId: 'vision', scope: 'individual', intensity: 'normal', targetIds: [midfielders[0].id],
    };
    const unit: TrainingSessionPlan = {
      id: 'unit', slot: 0, drillId: 'vision', scope: 'unit', intensity: 'normal', targetIds: midfielders.map((player) => player.id),
    };
    const soloPreview = service.preview(game, [individual]).sessions[0].players[0];
    const unitPreview = service.preview(game, [unit]).sessions[0].players[0];
    expect(unitPreview.xpMin).toBeLessThan(soloPreview.xpMin);
    expect(Math.abs(unitPreview.fitnessDelta)).toBeLessThan(Math.abs(soloPreview.fitnessDelta));

    const duplicate = service.preview(game, [individual, { ...individual, id: 'duplicate', slot: 1 }]);
    expect(duplicate.valid).toBe(false);
    expect(duplicate.errors.some((error) => error.startsWith('already-trained'))).toBe(true);
  });

  it('allows an injured player to recover but blocks development training', () => {
    const game = createNewGame({ managerName: 'Medic', clubName: 'Medic FC', seed: 1404 });
    const player = game.teams.find((team) => team.id === game.clubId)!.players[0];
    player.injuryWeeks = 2;
    player.fitness = 50;
    const development: TrainingSessionPlan = { id: 'dev', slot: 0, drillId: 'sprints', scope: 'individual', intensity: 'light', targetIds: [player.id] };
    const recovery: TrainingSessionPlan = { id: 'recovery', slot: 0, drillId: 'recovery', scope: 'individual', intensity: 'light', targetIds: [player.id] };

    expect(service.preview(game, [development]).valid).toBe(false);
    expect(service.executePlan(game, [recovery]).ok).toBe(true);
    expect(player.fitness).toBe(50); // execution is atomic and replaces the club's player collection
    expect(game.teams.find((team) => team.id === game.clubId)!.players.find((candidate) => candidate.id === player.id)!.fitness).toBe(80);
  });

  it('migrates older V4 saves without the new result list to the current version', () => {
    const game = createNewGame({ managerName: 'Compat', clubName: 'Compat FC', seed: 1405 });
    game.version = 4;
    delete (game.trainingWeek as unknown as { completedSessions?: unknown }).completedSessions;
    const parsed = TestBed.inject(SaveService).parseImport(JSON.stringify(game));
    expect(parsed.trainingWeek.completedSessions).toEqual([]);
    expect(parsed.version).toBe(SAVE_VERSION);
  });
});
