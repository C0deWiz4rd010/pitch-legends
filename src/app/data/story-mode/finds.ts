import { Cond } from '../../core/rpg/conditions';
import type { EffectSpec } from '../../core/rpg/effects';
import type { PositionGroup } from '../../models/enums';
import type { Pair } from './school-words';

/**
 * Rules a find can bend: choose the weather (sky) or the special rule of a tournament (coin), play a lost match again (again), train two lines
 * (lines), go to any stop of the next step (ways), see four finds (offers), somebody else sits in detention (dieter), every way to play (styles),
 * no suspensions (sweep), legs between two matches (pause) and before each (sugar), legs while studying (nap), cheaper bricks (cheap).
 */
export type FindRule = 'sky' | 'coin' | 'again' | 'lines' | 'ways' | 'offers' | 'dieter' | 'styles' | 'sweep' | 'pause' | 'sugar' | 'nap' | 'cheap' | 'night' | 'morale' | 'rest' | 'learn' | 'bricks';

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
  rule?: Partial<Record<FindRule, number>>;
  /** Belongs together with these; the pair gives a bonus of its own. */
  with?: string;
  pair?: { does: Pair; effects: readonly EffectSpec[] };
  weight?: number;
}

const add = (hook: EffectSpec['hook'], value: number, when?: number): EffectSpec => ({ hook, op: 'add', value, when });
const mul = (hook: EffectSpec['hook'], value: number, when?: number): EffectSpec => ({ hook, op: 'mul', value, when });

export const FINDS: readonly Find[] = [
  { id: 'raincoats', name: ['Elf Regenjacken', 'Eleven raincoats'], story: ['Vom Wandertag. Der Wanderer kam nie zurück.', 'From a hiking trip. The hiker never came back.'], does: ['Bei Regen: +6 Dribbling, +4 Physis für alle', 'In rain: +6 dribbling, +4 physical for all'], who: 'all', effects: [add('dribbling', 6, Cond.rain), add('physical', 4, Cond.rain)], with: 'weathercock', pair: { does: ['Mit dem Wetterhahn: bei Regen auch 15 % schneller im Antritt', 'With the weathercock: 15% quicker off the mark in rain too'], effects: [mul('acceleration', 1.15, Cond.rain)] } },
  { id: 'weathercock', name: ['Wetterhahn', 'Weathercock'], story: ['Andere zeigen an, woher der Wind kommt. Dieser sagt es ihm.', 'Others show where the wind comes from. This one tells it.'], does: ['Vor jedem Turnier im Freien sucht ihr euch das Wetter aus', 'Before every outdoor tournament you choose the weather'], who: 'all', effects: [], rule: { sky: 1 } },
  { id: 'coin', name: ['Münze mit zwei Köpfen', 'Coin with two heads'], story: ['Der andere Kapitän nimmt immer Zahl. Immer.', 'The other captain always calls tails. Always.'], does: ['Ihr gewinnt jede Auslosung: Ihr wählt die Sonderregel des Turniers', 'You win every toss: you choose the special rule of the tournament'], who: 'all', effects: [], rule: { coin: 1 } },
  { id: 'bell', name: ['Schulglocke', 'School bell'], story: ['Läutet um Viertel vor. Keiner weiß, wovor.', 'Rings at a quarter to. Nobody knows to what.'], does: ['Ab der 75. Minute: Schüsse 2 m/s härter, +6 Physis für alle', 'From the 75th minute: shots 2 m/s harder, +6 physical for all'], who: 'all', effects: [add('shotPower', 2, Cond.late), add('physical', 6, Cond.late)] },
  { id: 'sugar', name: ['Eimer Traubenzucker', 'Bucket of glucose'], story: ['Chemieraum, Regal drei, ohne Totenkopf.', 'Chemistry room, shelf three, no skull on it.'], does: ['Vor jedem Turnierspiel 10 Kraft für alle', '10 strength for all before every tournament match'], who: 'all', effects: [], rule: { sugar: 10 } },
  { id: 'gloves', name: ['Ofenhandschuhe', 'Oven gloves'], story: ['Aus der Lehrküche. Für unten links.', 'From the cookery room. For bottom left.'], does: ['Torwart: +4 Torwartspiel, bei Elfmetern 0,35 m mehr Reichweite', 'Keeper: +4 goalkeeping, 0.35 m more reach at penalties'], who: 'GK', effects: [add('goalkeeping', 4), add('keeperReach', 0.35, Cond.penalty)] },
  { id: 'whistle', name: ['Trillerpfeife ohne Kugel', 'Whistle without its pea'], story: ['Man hört sie nicht. Also war noch nicht Schluss.', 'You cannot hear it. So it was not over yet.'], does: ['Einmal im Jahr: ein verlorenes Turnierspiel noch einmal spielen', 'Once a year: play a lost tournament match again'], who: 'all', effects: [], rule: { again: 1 } },
  { id: 'compass', name: ['Tafelzirkel', 'Blackboard compasses'], story: ['Einen Meter lang. Zieht Kreise, in denen alle stehen.', 'A yard long. Draws circles big enough for everybody.'], does: ['Jedes Training zählt auch für die Reihe daneben', 'Every training counts for the next line too'], who: 'all', effects: [], rule: { lines: 1 } },
  { id: 'ruler', name: ['Geodreieck', 'Set square'], story: ['Wer schießt, misst besser vorher.', 'Measure first, then shoot.'], does: ['Angriff: Schüsse 15 % genauer', 'Attack: shots 15% more accurate'], who: 'ATT', effects: [mul('shotError', 0.85)] },
  { id: 'magnet', name: ['Hufeisenmagnet', 'Horseshoe magnet'], story: ['Zieht an, was andere verlieren.', 'Attracts what other people lose.'], does: ['Vier Fundsachen zur Auswahl, und auch nach einer Niederlage im Käfig eine', 'Four finds to choose from, and one even after losing in the cage'], who: 'all', effects: [], rule: { offers: 1 } },
  { id: 'springs', name: ['Sprungfedern', 'Bed springs'], story: ['Aus dem Lehrersofa. Der Lehrer sitzt jetzt tiefer.', 'From the staff sofa. The staff sit lower now.'], does: ['Abwehr: +10 im Kopfballspiel, +6 Physis', 'Defence: +10 in the air, +6 physical'], who: 'DEF', effects: [add('aerial', 10), add('physical', 6)] },
  { id: 'tram-horn', name: ['Hupe der alten Linie 4', 'Horn of the old number 4'], story: ['Wurde 1971 eingestellt. Die Linie, nicht die Hupe.', 'Withdrawn in 1971. The line, not the horn.'], does: ['Im Konter: Sprints 12 % schneller für alle', 'On the counter: sprints 12% faster for all'], who: 'all', effects: [mul('sprintBurst', 1.12, Cond.counter)] },
  { id: 'timetable', name: ['Fahrplan von 1968', 'Timetable from 1968'], story: ['Damals gab es zwischen zwei Fahrten noch eine Pause.', 'In those days there was still a break between two runs.'], does: ['Zwischen zwei Turnierspielen kommt doppelt so viel Kraft zurück', 'Twice the strength comes back between two tournament matches'], who: 'all', effects: [], rule: { pause: 1 } },
  { id: 'lamp', name: ['Projektorlampe', 'Projector lamp'], story: ['Tausend Watt. Der Film war langweilig, das Licht nicht.', 'A thousand watts. The film was dull, the light was not.'], does: ['Bei Flutlicht: +5 Dribbling, +5 Schuss für alle', 'Under floodlights: +5 dribbling, +5 shooting for all'], who: 'all', effects: [add('dribbling', 5, Cond.night), add('shooting', 5, Cond.night)], with: 'fuse', pair: { does: ['Mit der Sicherung: bei Flutlicht auch 1,5 m/s härtere Schüsse', 'With the fuse: shots 1.5 m/s harder under lights too'], effects: [add('shotPower', 1.5, Cond.night)] } },
  { id: 'fuse', name: ['Sicherung, 25 Ampere', '25-amp fuse'], story: ['Seit sie fehlt, ist es im Ostflügel dunkel.', 'The east wing has been dark since it went missing.'], does: ['Turniere und Testspiele finden abends statt', 'Tournaments and friendlies are played in the evening'], who: 'all', effects: [], rule: { night: 1 } },
  { id: 'map', name: ['Kleine Wanderkarte', 'Small hiking map'], story: ['Jemand hat Abkürzungen eingezeichnet.', 'Somebody has drawn the short cuts in.'], does: ['Ihr könnt zu jedem Halt der nächsten Reihe', 'You can go to any stop of the next row'], who: 'all', effects: [], rule: { ways: 1 } },
  { id: 'mat', name: ['Turnmatte', 'Gym mat'], story: ['Blau, weich, riecht nach Generationen.', 'Blue, soft, smells of generations.'], does: ['Freistunden bringen 8 Kraft mehr, und die anderen merken nichts davon', 'Free periods restore 8 more strength, and the others never find out'], who: 'all', effects: [], rule: { rest: 8 } },
  { id: 'globe', name: ['Globus mit Delle', 'Dented globe'], story: ['Die Delle ist genau da, wo wir wohnen.', 'The dent is exactly where we live.'], does: ['Ist man hinten: Schüsse 20 % genauer, +4 Physis für alle', 'When behind: shots 20% more accurate, +4 physical for all'], who: 'all', effects: [mul('shotError', 0.8, Cond.losing), add('physical', 4, Cond.losing)] },
  { id: 'skeleton', name: ['Skelett „Dieter“', 'Skeleton “Dieter”'], story: ['Sitzt, wo man ihn hinsetzt. Beschwert sich nie.', 'Sits where you put him. Never complains.'], does: ['Dieter sitzt für euch nach. Niedrige Noten kosten keinen Mann mehr', 'Dieter sits your detention. Low marks no longer cost you a man'], who: 'all', effects: [], rule: { dieter: 1 } },
  { id: 'chalk', name: ['Kiste bunte Kreide', 'Box of coloured chalk'], story: ['Taktik in fünf Farben. Endlich versteht es jeder.', 'Tactics in five colours. At last everybody gets it.'], does: ['Ihr beherrscht jede Spielweise, solange die Kreide reicht', 'You know every way to play for as long as the chalk lasts'], who: 'all', effects: [], rule: { styles: 1 } },
  { id: 'dictionary', name: ['Wörterbuch ohne M', 'Dictionary without M'], story: ['Mut, Mitte, Morgen: nicht auffindbar. Als Kissen gut.', 'Might, middle, morning: nowhere to be found. Good as a pillow.'], does: ['Lernen bringt 4 Noten mehr und dazu 10 Kraft', 'Studying brings 4 more marks, and 10 strength on top'], who: 'all', effects: [], rule: { learn: 4, nap: 10 } },
  { id: 'boots', name: ['Die Schuhe von 1974', 'The boots from 1974'], story: ['Reimers schaut weg, wenn man sie nimmt.', 'Reimers looks away when you take them.'], does: ['Du selbst: +5 Schuss, 1,5 m/s härter', 'You yourself: +5 shooting, 1.5 m/s harder'], who: 'hero', effects: [add('shooting', 5), add('shotPower', 1.5)], weight: 0.6 },
  { id: 'armband', name: ['Kapitänsbinde, gehäkelt', 'Crocheted armband'], story: ['Von Reimers’ Vater. Der war im Tor.', 'Made by Reimers’ father. He kept goal.'], does: ['In Spielen, die mit Elfmetern enden können: +4 Verteidigen, Physis und Schuss', 'In matches that may end in penalties: +4 defending, physical and shooting'], who: 'all', effects: [add('defending', 4, Cond.bigMatch), add('physical', 4, Cond.bigMatch), add('shooting', 4, Cond.bigMatch)] },
  { id: 'broom', name: ['Besen des Hausmeisters', 'The caretaker’s broom'], story: ['Kehrt Dinge unter Teppiche, die es gar nicht gibt.', 'Sweeps things under carpets that do not exist.'], does: ['Keine Sperren nach Roten Karten, und Verletzte fehlen ein Spiel weniger', 'No suspensions after red cards, and injured men miss one match less'], who: 'all', effects: [], rule: { sweep: 1 } },
  { id: 'radio', name: ['Kofferradio', 'Portable radio'], story: ['Empfängt nur einen Sender. Zum Glück einen guten.', 'Gets one station. Luckily a good one.'], does: ['Stimmung sinkt nach Niederlagen nur halb so viel', 'Mood drops only half as much after defeats'], who: 'all', effects: [], rule: { morale: 0.5 } },
  { id: 'toolbox', name: ['Werkzeugkasten', 'Toolbox'], story: ['Vollständig. Das gab es hier noch nie.', 'Complete. A first for this school.'], does: ['Der Werkraum bringt einen Ziegel mehr, jeder Bau kostet einen weniger', 'The workshop brings one more brick, every building costs one less'], who: 'all', effects: [], rule: { bricks: 1, cheap: 1 } },
  { id: 'wax', name: ['Dose Bohnerwachs', 'Tin of floor wax'], story: ['Für die Flure. Oder für Flügelläufe.', 'For the corridors. Or for the wings.'], does: ['Angriff: in der gegnerischen Hälfte 20 % schneller im Antritt, +5 Tempo', 'Attack: 20% quicker off the mark in the opponent’s half, +5 pace'], who: 'ATT', effects: [mul('acceleration', 1.2, Cond.inOppHalf), add('pace', 5, Cond.inOppHalf)] },
];
export const findOf = (id: string): Find | undefined => FINDS.find((find) => find.id === id);

/** What the school can build. It stays when men leave and finds are lost. */
export interface Building {
  id: 'pitch' | 'lights' | 'canteen' | 'library' | 'gym' | 'stand';
  name: Pair;
  does: Pair;
  /** Bricks it takes. */
  price: number;
  /** What can still be added once it stands. */
  more: { name: Pair; does: Pair; price: number };
}
/** Bricks Reimers wants for one find out of three. */
export const TRADE_PRICE = 3;
export const BUILDINGS: readonly Building[] = [
  { id: 'pitch', name: ['Richtiger Rasen', 'Real grass'], does: ['Training bringt ein Viertel mehr', 'Training brings a quarter more'], price: 6, more: { name: ['Rasen mit Drainage', 'Grass with drainage'], does: ['Training bringt zwei Fünftel mehr statt einem Viertel', 'Training brings two fifths more instead of a quarter'], price: 9 } },
  { id: 'lights', name: ['Flutlicht, fast gerade', 'Floodlights, nearly straight'], does: ['Jedes Jahr beginnt mit 6 Stimmung mehr', 'Every year starts with 6 more mood'], price: 5, more: { name: ['Der zweite Mast', 'The second mast'], does: ['Jedes Jahr beginnt mit 10 Stimmung mehr statt 6', 'Every year starts with 10 more mood instead of 6'], price: 7 } },
  { id: 'canteen', name: ['Kantine mit Ofen', 'Canteen with an oven'], does: ['Zwischen zwei Spielen kommen 6 Kraft mehr zurück', '6 more strength back between two matches'], price: 5, more: { name: ['Zweiter Ofen', 'A second oven'], does: ['Zwischen zwei Spielen kommen 10 Kraft mehr zurück statt 6', '10 more strength back between two matches instead of 6'], price: 8 } },
  { id: 'library', name: ['Lesesaal', 'Reading room'], does: ['Noten sinken nur halb so schnell', 'Marks drop only half as fast'], price: 4, more: { name: ['Leselampen', 'Reading lamps'], does: ['Noten sinken nur noch ein Viertel so schnell', 'Marks drop only a quarter as fast'], price: 6 } },
  { id: 'gym', name: ['Kraftraum im alten Wagen', 'Weights room in the old tram car'], does: ['Spiele bringen ein Fünftel mehr Erfahrung', 'Matches bring a fifth more experience'], price: 6, more: { name: ['Der Anhänger dazu', 'The trailer as well'], does: ['Spiele bringen ein Drittel mehr Erfahrung statt einem Fünftel', 'Matches bring a third more experience instead of a fifth'], price: 9 } },
  { id: 'stand', name: ['Tribüne aus Fahrscheinen', 'Stand built on tickets'], does: ['Jeder Sieg bringt 2 Stimmung mehr', 'Every win brings 2 more mood'], price: 4, more: { name: ['Ein Dach für die Tribüne', 'A roof for the stand'], does: ['Jeder Sieg bringt 4 Stimmung mehr statt 2', 'Every win brings 4 more mood instead of 2'], price: 6 } },
];
export const buildingOf = (id: string): Building | undefined => BUILDINGS.find((building) => building.id === id);
