import type { Pair } from './school-words';

/** Words for the school year: its four parts, the four steps of the ladder, tournaments with their rules, and the stops of a term. */
export const PART_WORDS: Record<'autumn' | 'winter' | 'spring' | 'summer', Pair> = { autumn: ['Herbst', 'Autumn'], winter: ['Winter', 'Winter'], spring: ['Frühling', 'Spring'], summer: ['Sommer', 'Summer'] };
export const TIER_WORDS: Record<1 | 2 | 3 | 4, Pair> = { 1: ['Bezirk', 'District'], 2: ['Stadt', 'City'], 3: ['Region', 'Region'], 4: ['Land', 'Country'] };
export const YEAR_TITLES: readonly Pair[] = [['Falsch ausgestiegen', 'Wrong Stop'], ['Die Liste', 'The List'], ['Ersatzverkehr', 'Rail Replacement'], ['Umsteigen', 'Change Here'], ['Endstation', 'Last Stop']];
export const ENDLESS_TITLE: Pair = ['Langzeitstudium', 'Permanent Student'];

/** First halves of cup names by season. Joined with -pokal and Cup they make a proper name. */
export const CUP_WORDS: Record<'autumn' | 'winter' | 'spring' | 'summer', readonly Pair[]> = {
  autumn: [['Laub', 'Leaf'], ['Sturm', 'Gale'], ['Kastanien', 'Conker'], ['Drachen', 'Kite'], ['Kürbis', 'Pumpkin'], ['Nebel', 'Fog']],
  winter: [['Hallen', 'Hall'], ['Laternen', 'Lantern'], ['Wollsocken', 'Woolly Sock'], ['Grog', 'Grog'], ['Eiszapfen', 'Icicle'], ['Fäustlings', 'Mitten']],
  spring: [['Pfützen', 'Puddle'], ['Gummistiefel', 'Wellington'], ['Matsch', 'Mud'], ['Regentonnen', 'Rain Barrel'], ['Maulwurfs', 'Mole'], ['Krokus', 'Crocus']],
  summer: [['Kreide', 'Chalk'], ['Zeugnis', 'Report Card'], ['Abschluss', 'Leavers’'], ['Glocken', 'Bell'], ['Sonnenbrand', 'Sunburn'], ['Kirsch', 'Cherry']],
};
export const PRIZE_WORDS = {
  find: ['eine Fundsache nach Wahl', 'a find of your choice'], bricks: ['3 Ziegel', '3 bricks'], mood: ['12 Stimmung', '12 mood'], grow: ['eine Trainingswoche für alle', 'a week of training for everybody'],
} satisfies Record<string, Pair>;

export type CupRule = 'three-goals' | 'two-of-three' | 'pick' | 'no-draws' | 'short-break' | 'fair' | 'old-boy';
export const RULE_WORDS: Record<CupRule, { name: Pair; text: Pair }> = {
  'three-goals': { name: ['Drei gewinnt', 'Three’s a charm'], text: ['Wer drei Tore oder mehr schießt, bekommt einen Punkt dazu.', 'Score three or more and you get an extra point.'] },
  'two-of-three': { name: ['Zwei von drei', 'Two out of three'], text: ['Außer dem Torwart darf niemand in allen drei Spielen beginnen.', 'Nobody but the keeper may start all three matches.'] },
  pick: { name: ['Freie Wahl', 'Free choice'], text: ['Die Schule mit den meisten Jahrespunkten sucht sich den Gegner im Halbfinale aus.', 'The school with the most points this year picks its semi-final opponent.'] },
  'no-draws': { name: ['Kein Remis', 'No draws'], text: ['Nach einem Unentschieden gibt es Elfmeterschießen: zwei Punkte für den Sieger, einer für den anderen.', 'A draw goes to penalties: two points for the winner, one for the other side.'] },
  'short-break': { name: ['Kurze Pause', 'Short break'], text: ['Zwischen zwei Spielen kommt nur die Hälfte der Kraft zurück.', 'Only half the strength comes back between two matches.'] },
  fair: { name: ['Saubere Schuhe', 'Clean boots'], text: ['Jede Rote Karte kostet einen Punkt.', 'Every red card costs a point.'] },
  'old-boy': { name: ['Alte Herren', 'Old boys'], text: ['Ein Ehemaliger darf mitspielen.', 'One former pupil may play.'] },
};

export type StopKind = 'training' | 'friendly' | 'cage' | 'event' | 'rest' | 'newcomer' | 'study' | 'feud' | 'lost' | 'workshop';
/** What a stop gives and costs. The numbers are the ones the rules use (see STOPS in core/story/rules.ts). */
export const STOP_WORDS: Record<StopKind, { name: Pair; gain: Pair; cost: Pair }> = {
  training: { name: ['Training', 'Training'], gain: ['Können für eine Reihe', 'Skill for one line'], cost: ['14 Kraft', '14 strength'] },
  friendly: { name: ['Testspiel', 'Friendly'], gain: ['Erfahrung, du kennst den Gegner', 'Experience, and you know them'], cost: ['ein Spiel lang Kraft', 'a match worth of strength'] },
  cage: { name: ['Käfig', 'Cage'], gain: ['Sieg: eine Fundsache', 'Win: a find'], cost: ['Niederlage: 6 Stimmung', 'Defeat: 6 mood'] },
  event: { name: ['Begegnung', 'Encounter'], gain: ['weiß man vorher nie', 'you never know'], cost: ['du entscheidest', 'you decide'] },
  rest: { name: ['Freistunde', 'Free period'], gain: ['22 Kraft, 3 Stimmung', '22 strength, 3 mood'], cost: ['die anderen trainieren: im Turnier um 1 stärker', 'the others train: 1 stronger in the tournament'] },
  newcomer: { name: ['Neuzugang', 'Newcomer'], gain: ['ein Mann mehr', 'one more man'], cost: ['4 Noten für Papierkram', '4 marks for paperwork'] },
  study: { name: ['Lernen', 'Study'], gain: ['14 Noten', '14 marks'], cost: ['2 Stimmung', '2 mood'] },
  feud: { name: ['Neue Mole', 'New Pier'], gain: ['Voigt, der früher hier war', 'Voigt, who used to be here'], cost: ['Achtung oder Reibung', 'respect or friction'] },
  lost: { name: ['Fundbüro', 'Lost property'], gain: ['eine von drei Fundsachen', 'one of three finds'], cost: ['8 Noten, du schwänzt', '8 marks, you skip class'] },
  workshop: { name: ['Werkraum', 'Workshop'], gain: ['2 Ziegel für die Schule', '2 bricks for the school'], cost: ['10 Kraft', '10 strength'] },
};
/** House rules of the endless years: two of them hold for a year, then two others. */
export const HOUSE_RULES: readonly { id: string; text: Pair }[] = [
  { id: 'tough', text: ['Alle Gegner sind um 2 Punkte stärker.', 'All opponents are 2 points stronger.'] }, { id: 'strict', text: ['Noten sinken um ein Drittel schneller.', 'Marks drop a third faster.'] }, { id: 'poor', text: ['Höchstens drei Fundsachen.', 'Three finds at most.'] },
  { id: 'far', text: ['Lange Wege kosten doppelt Kraft.', 'Long journeys cost twice the strength.'] }, { id: 'grim', text: ['Niederlagen drücken doppelt auf die Stimmung.', 'Defeats weigh twice on the mood.'] },
  { id: 'fee', text: ['Jedes Turnier kostet einen Ziegel. Ohne Ziegel: 6 Stimmung.', 'Every tournament costs a brick. No brick: 6 mood.'] }, { id: 'cramped', text: ['Der Herbstpokal wird zu fünft gespielt. Der Platz ist noch verpachtet.', 'The autumn cup is played five a side. The pitch is still let.'] },
  { id: 'old-scores', text: ['Im Sommer kommen die Schulen, gegen die ihr das erste Mal verloren habt.', 'In summer come the schools you lost to the first time.'] }, { id: 'hurry', text: ['Zwischen zwei Turnierspielen kommt nur die Hälfte der Kraft zurück.', 'Only half the strength comes back between two tournament matches.'] },
];
