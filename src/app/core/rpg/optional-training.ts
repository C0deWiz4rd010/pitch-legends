import type { TrainingSessionPlan } from '../../models/game.model';
import { Rng } from '../util';
import { hash32 } from '../visual-identity';
import { GRADE_MULTIPLIER } from './training-rules';

type Label = readonly [de: string, en: string];
type Scenario = readonly [best: Label, second: Label, third: Label];
export type PracticeLane = 0 | 1 | 2;

interface PracticeExercise {
  drills: readonly string[];
  title: Label;
  instruction: Label;
  scenarios: readonly Scenario[];
}

const EXERCISES: readonly PracticeExercise[] = [
  {
    drills: ['finishing', 'setpieces'],
    title: ['Abschlussübung', 'Finishing practice'],
    instruction: [
      'Wähle die beste Schussbahn aus Sicht des Schützen.',
      'Pick the best shooting lane from the striker’s perspective.',
    ],
    scenarios: [
      [
        ['Freie Ecke', 'Open corner'],
        ['Torwart in Position', 'Keeper in position'],
        ['Abwehrbein im Schussweg', 'Defender blocks the shot'],
      ],
      [
        ['Torwart auf dem falschen Fuß', 'Keeper wrong-footed'],
        ['Torwart gut positioniert', 'Keeper well positioned'],
        ['Zwei Verteidiger im Schussweg', 'Two defenders in the way'],
      ],
      [
        ['Freie Bahn zum langen Eck', 'Clear lane to the far corner'],
        ['Kurzes Eck zugestellt', 'Near post covered'],
        ['Abschluss durch die Mauer', 'Shot through the wall'],
      ],
    ],
  },
  {
    drills: ['vision', 'rondo'],
    title: ['Passübung', 'Passing practice'],
    instruction: [
      'Spiele den Pass, den dein Team am sichersten annehmen kann.',
      'Choose the pass your team can receive most safely.',
    ],
    scenarios: [
      [
        ['Anspielstation frei', 'Teammate in space'],
        ['Gegner in der Passlinie', 'Opponent in the passing lane'],
        ['Mitspieler im Abseits', 'Teammate offside'],
      ],
      [
        ['Freier Mitspieler entgegenkommend', 'Unmarked teammate coming short'],
        ['Mitspieler in enger Deckung', 'Tightly marked teammate'],
        ['Passweg zugestellt', 'Passing lane blocked'],
      ],
      [
        ['Offene Seitenverlagerung', 'Open switch of play'],
        ['Mitspieler im Doppeldruck', 'Teammate under pressure from two sides'],
        ['Verteidiger startet vor dem Empfänger', 'Defender steps in front of the receiver'],
      ],
    ],
  },
  {
    drills: ['tackling', 'pressing'],
    title: ['Abfangübung', 'Interception practice'],
    instruction: [
      'Schließe den Passweg, den der Gegner sofort nutzen kann.',
      'Close the passing lane the opponent can use immediately.',
    ],
    scenarios: [
      [
        ['Freier Läufer fordert den Ball', 'Unmarked runner calls for the ball'],
        ['Empfänger steht im Abseits', 'Receiver is offside'],
        ['Mitspieler deckt den Passweg', 'Teammate covers the lane'],
      ],
      [
        ['Freier Stürmer startet in die Tiefe', 'Unmarked striker runs in behind'],
        ['Empfänger schon eng gedeckt', 'Receiver already tightly marked'],
        ['Gegnerischer Laufweg endet im Aus', 'Runner is heading out of play'],
      ],
      [
        ['Offener Weg zum freien Stürmer', 'Open lane to an unmarked striker'],
        ['Empfänger von eigener Abwehr gedoppelt', 'Receiver double-marked by your defenders'],
        ['Passweg durch Mitspieler blockiert', 'Lane blocked by a teammate'],
      ],
    ],
  },
  {
    drills: ['handling', 'reflexwall'],
    title: ['Torwartübung', 'Goalkeeping practice'],
    instruction: [
      'Lies die Flugbahn und decke die bedrohte Zone.',
      'Read the ball’s flight and cover the threatened zone.',
    ],
    scenarios: [
      [
        ['Ball dreht ins Tor', 'Ball curls inside the post'],
        ['Ballflug geht über die Latte', 'Ball is flying over the bar'],
        ['Ball fliegt klar am Pfosten vorbei', 'Ball goes well wide'],
      ],
      [
        ['Abgefälschter Ball aufs Tor', 'Deflection on target'],
        ['Ball ins Seitenaus', 'Ball travels out for a throw'],
        ['Schuss landet im Außennetz', 'Shot hits the side netting'],
      ],
      [
        ['Aufsetzer auf der Linie', 'Bouncing shot on target'],
        ['Ball rollt am Tor vorbei', 'Ball rolls wide'],
        ['Schuss streift die Latte nach außen', 'Shot clips the bar and goes out'],
      ],
    ],
  },
];

export const PRACTICE_ROUNDS = 6;
const LANES = [0, 1, 2] as const;

export interface PracticeRound {
  lanes: readonly Label[];
  best: PracticeLane;
}

export function practiceFor(plan: TrainingSessionPlan): PracticeExercise | undefined {
  if (plan.scope !== 'individual') return undefined;
  return EXERCISES.find((exercise) => exercise.drills.includes(plan.drillId));
}

export function practiceRounds(
  exercise: PracticeExercise,
  sessionSeed: number,
  playerId: string,
): PracticeRound[] {
  const rng = new Rng(hash32(`${sessionSeed}|${playerId}|${exercise.drills[0]}|practice`));
  const answers = [...rng.shuffle(LANES), ...rng.shuffle(LANES)];
  const scenarios = [...rng.shuffle(exercise.scenarios), ...rng.shuffle(exercise.scenarios)];
  return answers.map((best, index) => {
    const scenario = scenarios[index];
    const lanes = rng.shuffle(scenario.slice(1));
    lanes.splice(best, 0, scenario[0]);
    return { best, lanes };
  });
}

export function practiceGrade(score: number): 'S' | 'A' | 'B' {
  if (score === PRACTICE_ROUNDS) return 'S';
  return score >= 4 ? 'A' : 'B';
}

export function practiceMultiplier(plan: TrainingSessionPlan): number {
  const score = plan.practiceScore;
  if (score === undefined) return GRADE_MULTIPLIER[plan.grade ?? 'B'];
  if (!practiceFor(plan) || !Number.isInteger(score) || score < 0 || score > PRACTICE_ROUNDS)
    return 1;
  return { B: 1, A: 1.1, S: 1.2 }[practiceGrade(score)];
}
