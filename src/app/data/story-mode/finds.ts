import { Cond } from '../../core/rpg/conditions';
import type { EffectSpec } from '../../core/rpg/effects';
import type { PositionGroup } from '../../models/enums';
import type { Pair } from './school-words';

/** What the caretaker keeps in lost property. Everything here is read by the match engine or by the rules of the year. */
export interface Find {
  id: string;
  name: Pair;
  /** Where it comes from, in one dry sentence. */
  story: Pair;
  /** What it does, in numbers. */
  does: Pair;
  /** Worn by: everybody, one line of the team, or the hero alone. */
  who: 'all' | PositionGroup | 'hero';
  effects: readonly EffectSpec[];
  /** Things the rules of the year read. */
  rule?: Partial<{ rain: number; night: boolean; morale: number; rest: number; recover: number; learn: number; grow: number; bricks: number; firstGoal: boolean }>;
  /** Belongs together with these; the pair gives a bonus of its own. */
  with?: string;
  pair?: { does: Pair; effects: readonly EffectSpec[] };
  weight?: number;
}

const add = (hook: EffectSpec['hook'], value: number, when?: number): EffectSpec => ({ hook, op: 'add', value, when });
const mul = (hook: EffectSpec['hook'], value: number, when?: number): EffectSpec => ({ hook, op: 'mul', value, when });

export const FINDS: readonly Find[] = [
  { id: 'raincoats', name: ['Elf Regenjacken', 'Eleven raincoats'], story: ['Vom Wandertag. Der Wanderer kam nie zurück.', 'From a hiking trip. The hiker never came back.'], does: ['Bei Regen: +4 Passen, +3 Dribbling für alle', 'In rain: +4 passing, +3 dribbling for all'], who: 'all', effects: [add('passing', 4, Cond.rain), add('dribbling', 3, Cond.rain)], with: 'weathercock', pair: { does: ['Mit dem Wetterhahn: bei Regen auch +3 Tempo', 'With the weathercock: +3 pace in rain too'], effects: [add('pace', 3, Cond.rain)] } },
  { id: 'weathercock', name: ['Wetterhahn', 'Weathercock'], story: ['Zeigt immer nach Regen. Hat immer recht.', 'Always points to rain. Always right.'], does: ['Draußen regnet es doppelt so oft', 'It rains twice as often outdoors'], who: 'all', effects: [], rule: { rain: 0.45 } },
  { id: 'bell', name: ['Schulglocke', 'School bell'], story: ['Läutet um Viertel vor. Keiner weiß, wovor.', 'Rings at a quarter to. Nobody knows to what.'], does: ['Ab der 75. Minute: +5 Schuss, +3 Tempo für alle', 'From the 75th minute: +5 shooting, +3 pace for all'], who: 'all', effects: [add('shooting', 5, Cond.late), add('pace', 3, Cond.late)], with: 'sugar', pair: { does: ['Mit Traubenzucker: ab der 75. auch +5 Ausdauer', 'With the glucose: +5 stamina from the 75th too'], effects: [add('stamina', 5, Cond.late)] } },
  { id: 'sugar', name: ['Eimer Traubenzucker', 'Bucket of glucose'], story: ['Chemieraum, Regal drei, ohne Totenkopf.', 'Chemistry room, shelf three, no skull on it.'], does: ['12 % weniger Kraftverbrauch für alle', '12% less stamina used by all'], who: 'all', effects: [mul('staminaDrain', 0.88)] },
  { id: 'gloves', name: ['Ofenhandschuhe', 'Oven gloves'], story: ['Aus der Lehrküche. Riechen nach Auflauf.', 'From the cookery room. They smell of casserole.'], does: ['Torwart: +6 Torwartspiel, 0,12 m mehr Reichweite', 'Keeper: +6 goalkeeping, 0.12 m more reach'], who: 'GK', effects: [add('goalkeeping', 6), add('keeperReach', 0.12)] },
  { id: 'whistle', name: ['Trillerpfeife ohne Kugel', 'Whistle without its pea'], story: ['Man hört sie nicht. Man spürt sie.', 'You cannot hear it. You feel it.'], does: ['Abwehr: +5 Verteidigen, +4 Physis im eigenen Strafraum', 'Defence: +5 defending, +4 physical in their own box'], who: 'DEF', effects: [add('defending', 5, Cond.inOwnBox), add('physical', 4, Cond.inOwnBox)] },
  { id: 'compass', name: ['Tafelzirkel', 'Blackboard compasses'], story: ['Einen Meter lang. Zieht saubere Kreise und Diagonalen.', 'A yard long. Draws clean circles and diagonals.'], does: ['Mittelfeld: +5 Passen, 6 % weniger Fehlpässe', 'Midfield: +5 passing, 6% fewer misplaced passes'], who: 'MID', effects: [add('passing', 5), mul('passError', 0.94)], with: 'ruler', pair: { does: ['Mit dem Geodreieck: Steilpässe 1 m weiter', 'With the set square: through balls 1 m longer'], effects: [add('throughLead', 1)] } },
  { id: 'ruler', name: ['Geodreieck', 'Set square'], story: ['Wer schießt, misst besser vorher.', 'Measure first, then shoot.'], does: ['Angriff: Schüsse 8 % genauer', 'Attack: shots 8% more accurate'], who: 'ATT', effects: [mul('shotError', 0.92)] },
  { id: 'magnet', name: ['Hufeisenmagnet', 'Horseshoe magnet'], story: ['Der Ball ist aus Leder. Es wirkt trotzdem.', 'The ball is leather. It works anyway.'], does: ['Mittelfeld: +6 auf den ersten Kontakt', 'Midfield: +6 first touch'], who: 'MID', effects: [add('firstTouch', 6)] },
  { id: 'springs', name: ['Sprungfedern', 'Bed springs'], story: ['Aus dem Lehrersofa. Der Lehrer sitzt jetzt tiefer.', 'From the staff sofa. The staff sit lower now.'], does: ['Abwehr: +6 im Kopfballspiel', 'Defence: +6 in the air'], who: 'DEF', effects: [add('aerial', 6)] },
  { id: 'tram-horn', name: ['Hupe der alten Linie 4', 'Horn of the old number 4'], story: ['Wurde 1971 eingestellt. Die Linie, nicht die Hupe.', 'Withdrawn in 1971. The line, not the horn.'], does: ['Im Konter: +5 Tempo für alle', 'On the counter: +5 pace for all'], who: 'all', effects: [add('pace', 5, Cond.counter)], with: 'timetable', pair: { does: ['Mit dem Fahrplan: im Konter auch +4 Passen', 'With the timetable: +4 passing on the counter too'], effects: [add('passing', 4, Cond.counter)] } },
  { id: 'timetable', name: ['Fahrplan von 1968', 'Timetable from 1968'], story: ['Damals fuhr die 9 alle sechs Minuten. Angeblich.', 'In those days the 9 ran every six minutes. Supposedly.'], does: ['Gegen den Ball: 6 % weniger Kraftverbrauch, +3 Verteidigen', 'Without the ball: 6% less stamina used, +3 defending'], who: 'all', effects: [mul('staminaDrain', 0.94, Cond.outOfPossession), add('defending', 3, Cond.outOfPossession)] },
  { id: 'lamp', name: ['Projektorlampe', 'Projector lamp'], story: ['Tausend Watt. Der Film war langweilig, das Licht nicht.', 'A thousand watts. The film was dull, the light was not.'], does: ['Bei Flutlicht: +4 Dribbling, +4 Schuss für alle', 'Under floodlights: +4 dribbling, +4 shooting for all'], who: 'all', effects: [add('dribbling', 4, Cond.night), add('shooting', 4, Cond.night)], with: 'fuse', pair: { does: ['Mit der Sicherung: bei Flutlicht auch +3 Tempo', 'With the fuse: +3 pace under lights too'], effects: [add('pace', 3, Cond.night)] } },
  { id: 'fuse', name: ['Sicherung, 25 Ampere', '25-amp fuse'], story: ['Seit sie fehlt, ist es im Ostflügel dunkel.', 'The east wing has been dark since it went missing.'], does: ['Spiele draußen finden abends statt, wenn es geht', 'Outdoor matches are played in the evening when possible'], who: 'all', effects: [], rule: { night: true } },
  { id: 'map', name: ['Kleine Wanderkarte', 'Small hiking map'], story: ['Jemand hat Abkürzungen eingezeichnet.', 'Somebody has drawn the short cuts in.'], does: ['Auswärts: +3 auf Passen und Verteidigen für alle', 'Away: +3 passing and defending for all'], who: 'all', effects: [add('passing', 3, Cond.away), add('defending', 3, Cond.away)] },
  { id: 'mat', name: ['Turnmatte', 'Gym mat'], story: ['Blau, weich, riecht nach Generationen.', 'Blue, soft, smells of generations.'], does: ['Jede Freistunde bringt 8 Kraft mehr', 'Every free period restores 8 more strength'], who: 'all', effects: [], rule: { rest: 8 } },
  { id: 'globe', name: ['Globus mit Delle', 'Dented globe'], story: ['Die Delle ist genau da, wo wir wohnen.', 'The dent is exactly where we live.'], does: ['Ist man hinten: +4 Schuss, +4 Passen für alle', 'When behind: +4 shooting, +4 passing for all'], who: 'all', effects: [add('shooting', 4, Cond.losing), add('passing', 4, Cond.losing)] },
  { id: 'skeleton', name: ['Skelett „Dieter“', 'Skeleton “Dieter”'], story: ['Sitzt auf der Bank. Beschwert sich nie.', 'Sits on the bench. Never complains.'], does: ['Halbes Verletzungsrisiko für alle', 'Half the injury risk for all'], who: 'all', effects: [mul('injuryRisk', 0.5)] },
  { id: 'chalk', name: ['Kiste bunte Kreide', 'Box of coloured chalk'], story: ['Taktik in fünf Farben. Endlich versteht es jeder.', 'Tactics in five colours. At last everybody gets it.'], does: ['Training bringt ein Drittel mehr', 'Training brings a third more'], who: 'all', effects: [], rule: { grow: 0.34 } },
  { id: 'dictionary', name: ['Wörterbuch ohne M', 'Dictionary without M'], story: ['Mut, Mitte, Morgen: nicht auffindbar.', 'Might, middle, morning: nowhere to be found.'], does: ['Lernen bringt 4 Noten mehr', 'Studying brings 4 more marks'], who: 'all', effects: [], rule: { learn: 4 } },
  { id: 'boots', name: ['Die Schuhe von 1974', 'The boots from 1974'], story: ['Reimers schaut weg, wenn man sie nimmt.', 'Reimers looks away when you take them.'], does: ['Du selbst: +5 Schuss, 1,2 m/s härter', 'You yourself: +5 shooting, 1.2 m/s harder'], who: 'hero', effects: [add('shooting', 5), add('shotPower', 1.2)], weight: 0.6 },
  { id: 'armband', name: ['Kapitänsbinde, gehäkelt', 'Crocheted armband'], story: ['Von Reimers’ Vater. Der war im Tor.', 'Made by Reimers’ father. He kept goal.'], does: ['Große Spiele: +3 auf Verteidigen, Passen und Schuss', 'In big matches: +3 defending, passing and shooting'], who: 'all', effects: [add('defending', 3, Cond.bigMatch), add('passing', 3, Cond.bigMatch), add('shooting', 3, Cond.bigMatch)] },
  { id: 'broom', name: ['Besen des Hausmeisters', 'The caretaker’s broom'], story: ['Fegt vor der eigenen Tür und im eigenen Strafraum.', 'Sweeps its own doorstep and its own box.'], does: ['Abwehr: +5 % gewonnene Zweikämpfe', 'Defence: +5% tackles won'], who: 'DEF', effects: [add('tackleWin', 0.05)] },
  { id: 'radio', name: ['Kofferradio', 'Portable radio'], story: ['Empfängt nur einen Sender. Zum Glück einen guten.', 'Gets one station. Luckily a good one.'], does: ['Stimmung sinkt nach Niederlagen nur halb so viel', 'Mood drops only half as much after defeats'], who: 'all', effects: [], rule: { morale: 0.5 } },
  { id: 'toolbox', name: ['Werkzeugkasten', 'Toolbox'], story: ['Vollständig. Das gab es hier noch nie.', 'Complete. A first for this school.'], does: ['Der Werkraum bringt einen Ziegel mehr', 'The workshop brings one more brick'], who: 'all', effects: [], rule: { bricks: 1 } },
  { id: 'wax', name: ['Dose Bohnerwachs', 'Tin of floor wax'], story: ['Für die Flure. Oder für Flügelläufe.', 'For the corridors. Or for the wings.'], does: ['Angriff: +5 Tempo in der gegnerischen Hälfte', 'Attack: +5 pace in the opponent’s half'], who: 'ATT', effects: [add('pace', 5, Cond.inOppHalf)] },
];
export const findOf = (id: string): Find | undefined => FINDS.find((find) => find.id === id);

/** What the school can build. It stays when men leave and finds are lost. */
export interface Building {
  id: 'pitch' | 'lights' | 'canteen' | 'library' | 'gym' | 'stand';
  name: Pair;
  does: Pair;
  /** Bricks it takes. */
  price: number;
}
export const BUILDINGS: readonly Building[] = [
  { id: 'pitch', name: ['Richtiger Rasen', 'Real grass'], does: ['Training bringt ein Viertel mehr', 'Training brings a quarter more'], price: 6 },
  { id: 'lights', name: ['Flutlicht, fast gerade', 'Floodlights, nearly straight'], does: ['Jedes Jahr beginnt mit 6 Stimmung mehr', 'Every year starts with 6 more mood'], price: 5 },
  { id: 'canteen', name: ['Kantine mit Ofen', 'Canteen with an oven'], does: ['Zwischen zwei Spielen kommen 6 Kraft mehr zurück', '6 more strength back between two matches'], price: 5 },
  { id: 'library', name: ['Lesesaal', 'Reading room'], does: ['Noten sinken nur halb so schnell', 'Marks drop only half as fast'], price: 4 },
  { id: 'gym', name: ['Kraftraum im alten Wagen', 'Weights room in the old tram car'], does: ['Spiele bringen ein Fünftel mehr Erfahrung', 'Matches bring a fifth more experience'], price: 6 },
  { id: 'stand', name: ['Tribüne aus Fahrscheinen', 'Stand built on tickets'], does: ['Jeder Sieg bringt 2 Stimmung mehr', 'Every win brings 2 more mood'], price: 4 },
];
export const buildingOf = (id: string): Building | undefined => BUILDINGS.find((building) => building.id === id);
