import { formTrend } from '../core/rpg/form';
import { DevelopmentPlan, InjuryArea, InjuryCause, InjuryRecord, InjurySeverity, Player, PlayerArchetype, RehabPlan } from '../models/player.model';

/** How a player is doing and what the physio and the coach write down about him, in German and English. */
export type Words = readonly [de: string, en: string];

/** The kind of footballer he is, as somebody would say it about him. */
export const ARCHETYPE_NAMES: Record<PlayerArchetype, Words> = {
  'shot-stopper': ['Linientorwart', 'Shot-stopper'], sweeper: ['Mitspielender Torwart', 'Sweeper-keeper'], distributor: ['Torwart mit gutem Abwurf', 'Distributing keeper'],
  stopper: ['Vorstopper', 'Stopper'], 'ball-player': ['Spieleröffner', 'Ball-playing defender'], runner: ['Dauerläufer', 'Tireless runner'],
  'ball-winner': ['Balleroberer', 'Ball-winner'], playmaker: ['Spielmacher', 'Playmaker'], 'box-to-box': ['Mann für beide Strafräume', 'Box-to-box man'],
  finisher: ['Knipser', 'Finisher'], creator: ['Vorbereiter', 'Creator'], speedster: ['Flitzer', 'Speedster'],
};

export const PLAN_NAMES: Record<DevelopmentPlan, Words> = { balanced: ['Alles ein bisschen', 'A bit of everything'], technical: ['Technik', 'Technique'], physical: ['Athletik', 'Athletics'], position: ['Seine Position', 'His position'] };

export type Mood = 'great' | 'good' | 'fine' | 'low' | 'bad';
export const moodOf = (morale: number): Mood => (morale >= 80 ? 'great' : morale >= 60 ? 'good' : morale >= 40 ? 'fine' : morale >= 25 ? 'low' : 'bad');
export const MOOD_NAMES: Record<Mood, Words> = { great: ['bestens', 'great'], good: ['gut', 'good'], fine: ['geht so', 'so-so'], low: ['mies', 'low'], bad: ['am Boden', 'rock bottom'] };
/** The same three tones everywhere; the word or the number beside it says it first. */
export const moodTone = (morale: number): 'good' | 'middle' | 'poor' => (morale >= 60 ? 'good' : morale >= 40 ? 'middle' : 'poor');
export const fitnessTone = (fitness: number): 'good' | 'middle' | 'poor' => (fitness >= 78 ? 'good' : fitness >= 60 ? 'middle' : 'poor');

const TRENDS = { up: ['steigt', 'rising'], flat: ['gleich', 'steady'], down: ['fällt', 'falling'] } as const satisfies Record<string, Words>;
export const trendWords = (player: Player): Words => TRENDS[formTrend(player)];

export const weeksWords = (weeks: number): Words => (weeks === 1 ? ['1 Woche', '1 week'] : [`${weeks} Wochen`, `${weeks} weeks`]);
/** Length of a contract: weeks as long as somebody counts them, then years of 52 weeks as they are signed. */
export function contractWords(weeks: number): Words {
  if (weeks < 52) return weeksWords(weeks);
  const years = Math.round((weeks / 52) * 10) / 10;
  return [`${years.toLocaleString('de-DE')} ${years === 1 ? 'Jahr' : 'Jahre'}`, `${years} ${years === 1 ? 'year' : 'years'}`];
}

const DIAGNOSES: Record<string, Words> = {
  'ankle-sprain': ['Knöchel verstaucht', 'Sprained ankle'], 'knee-sprain': ['Knie verdreht', 'Sprained knee'], 'foot-contusion': ['Fuß geprellt', 'Bruised foot'],
  'shoulder-impact': ['Schulter geprellt', 'Bruised shoulder'], 'head-knock': ['Schlag auf den Kopf', 'Knock to the head'], 'back-impact': ['Rücken geprellt', 'Bruised back'],
  'hamstring-strain': ['Zerrung im Oberschenkel', 'Hamstring strain'], 'calf-strain': ['Zerrung in der Wade', 'Calf strain'], 'groin-strain': ['Zerrung in der Leiste', 'Groin strain'],
  'back-spasm': ['Hexenschuss', 'Back spasm'], 'legacy-knock': ['Alte Blessur', 'Old knock'],
};
export const AREA_NAMES: Record<InjuryArea, Words> = {
  head: ['Kopf', 'Head'], shoulder: ['Schulter', 'Shoulder'], back: ['Rücken', 'Back'], groin: ['Leiste', 'Groin'], hamstring: ['Oberschenkel', 'Hamstring'],
  knee: ['Knie', 'Knee'], calf: ['Wade', 'Calf'], ankle: ['Knöchel', 'Ankle'], foot: ['Fuß', 'Foot'],
};
export const SEVERITY_NAMES: Record<InjurySeverity, Words> = { minor: ['leicht', 'minor'], moderate: ['mittelschwer', 'moderate'], serious: ['schwer', 'serious'] };
export const CAUSE_NAMES: Record<InjuryCause, Words> = { contact: ['im Zweikampf', 'in a challenge'], 'non-contact': ['ohne Gegner', 'without contact'], training: ['im Training', 'in training'], travel: ['auf der Reise', 'while travelling'], legacy: ['schon länger', 'some time ago'] };
export const REHAB_NAMES: Record<RehabPlan, Words> = { conservative: ['Schonung', 'Take it slow'], standard: ['Normal', 'Normal'], accelerated: ['Schnell zurück', 'Back quickly'] };
/** A diagnosis this list does not know is called by the part of the body. */
export const diagnosisWords = (injury: Pick<InjuryRecord, 'diagnosisId' | 'area'>): Words => DIAGNOSES[injury.diagnosisId] ?? AREA_NAMES[injury.area] ?? ['Verletzung', 'Injury'];
