import { TacticPresetId } from '../../core/tactics-analysis';
import { PlayerInstruction, Role, Tactics } from '../../models/tactics.model';
import { TACTIC_LABELS } from '../../shared/tactic-labels';

export type Words = readonly [de: string, en: string];

/** What the match makes of a role while the own side has the ball. Roles that are not in here run like any other man in their position. */
const MOTIONS: Record<string, Words> = {
  wb: ['Geht an der Linie mit nach vorn.', 'Goes forward along the touchline.'],
  w: ['Bleibt an der Linie und geht steil mit.', 'Stays on the touchline and pushes up.'],
  mezzala: ['Weicht aus der Mitte an die Linie aus, vor dem Ball.', 'Drifts from the middle out to the touchline, ahead of the ball.'],
  ifb: ['Rückt in die Mitte ein, wenn ihr den Ball habt.', 'Tucks into the middle when you have the ball.'],
  iw: ['Zieht von außen in die Mitte.', 'Comes inside from the wing.'],
  if: ['Zieht von außen in die Mitte und dort in die Spitze.', 'Comes inside from the wing and runs on towards goal.'],
  anchor: ['Bleibt zentral hinter dem Ball und sichert ab.', 'Stays central behind the ball and covers.'],
  dlp: ['Lässt sich zentral hinter den Ball fallen und bietet sich an.', 'Drops in behind the ball in the middle and offers himself.'],
  f9: ['Lässt sich aus der Spitze bis kurz vor den Ball zurückfallen.', 'Drops out of attack to just ahead of the ball.'],
  tm: ['Steht weit vor dem Ball in der Mitte, als Ziel für lange Pässe.', 'Stands well ahead of the ball in the middle, a target for long passes.'],
  poacher: ['Lauert ganz vorn in der Mitte.', 'Lurks right up front in the middle.'],
  ap: ['Bietet sich vor dem Ball an.', 'Offers himself ahead of the ball.'],
  ss: ['Stößt vor dem Ball in die Spitze.', 'Pushes up ahead of the ball.'],
  b2b: ['Geht mit nach vorn, vor den Ball.', 'Joins in ahead of the ball.'],
  cm: ['Bietet sich hinter dem Ball an.', 'Offers himself behind the ball.'],
  bwm: ['Bietet sich hinter dem Ball an.', 'Offers himself behind the ball.'],
  fb: ['Überläuft seinen Flügelspieler, wenn der den Ball hat.', 'Overlaps his winger when that man has the ball.'],
  gk: ['Hütet das Tor wie jeder Torwart.', 'Minds the goal like any keeper.'],
  sk: ['Hütet das Tor wie jeder Torwart. Die Rolle ändert nur, welche Werte zählen.', 'Minds the goal like any keeper. The role only changes which values count.'],
};
const PLAIN: Words = ['Bewegt sich wie jeder auf dieser Position. Die Rolle ändert nur, welche Werte zählen.', 'Moves like anybody in this position. The role only changes which values count.'];
const TIED: Words = ['Bleibt in der Nähe seines Platzes, egal welche Rolle er hat.', 'Stays close to his place, whatever his role.'];

/** The role list of the game is English only; these are the words a German coach uses. */
const GERMAN: Record<string, string> = {
  gk: 'Torwart', sk: 'Mitspielender Torwart', fb: 'Außenverteidiger', wb: 'Schienenspieler', ifb: 'Einrückender Verteidiger', cd: 'Innenverteidiger', bpd: 'Spieleröffner', stopper: 'Vorstopper',
  anchor: 'Abräumer', dlp: 'Tiefer Spielmacher', bwm: 'Balleroberer', cm: 'Achter', b2b: 'Dauerläufer', mezzala: 'Mezzala', ap: 'Spielmacher', ss: 'Schattenstürmer',
  w: 'Flügelspieler', iw: 'Einrückender Flügel', if: 'Flügelstürmer', poacher: 'Strafraumstürmer', tm: 'Zielspieler', cf: 'Mittelstürmer', f9: 'Falsche Neun',
};
export const roleWords = (role: Role): Words => [GERMAN[role.id] ?? role.name, role.name];

/** Everything the coach has told him, in the words of what he will do. */
export function briefOf(roleId: string, orders: PlayerInstruction, keeper: boolean): Words[] {
  if (keeper) return [MOTIONS[roleId] ?? MOTIONS['gk']];
  const said: Words[] = [orders.stayInPosition ? TIED : MOTIONS[roleId] ?? PLAIN];
  // The match leaves these two out for somebody who holds his place.
  if (!orders.stayInPosition) {
    if (orders.forwardRuns === 'often') said.push(['Startet oft hinter die Abwehr.', 'Often runs in behind the defence.']);
    if (orders.forwardRuns === 'rarely') said.push(['Startet selten nach vorn.', 'Rarely runs forward.']);
  }
  if (orders.duty === 'attack') said.push(['Rückt dabei ein Stück weiter auf.', 'Pushes up a little further while doing so.']);
  if (orders.duty === 'defend') said.push(['Hält sich dabei weiter hinten und geht nicht mit in den Strafraum.', 'Holds back while doing so and does not run into the box.']);
  if (orders.marking === 'man') said.push(['Ohne Ball folgt er dem nächsten Gegner.', 'Without the ball he follows the nearest opponent.']);
  if (orders.marking === 'aggressive') said.push(['Ohne Ball klebt er am nächsten Gegner.', 'Without the ball he sticks to the nearest opponent.']);
  if (orders.pressingBias > 0) said.push(['Geht eher auf den Ball als die anderen.', 'Goes for the ball sooner than the others.']);
  if (orders.pressingBias < 0) said.push(['Überlässt es eher den anderen, auf den Ball zu gehen.', 'Rather leaves it to the others to go for the ball.']);
  return said;
}

export type Lever = 'mentality' | 'pressing' | 'tempo' | 'width' | 'defensiveLine' | 'buildUp' | 'passing';
interface LeverCard { key: Lever; name: Words; cards: { value: string; name: Words; does: Words }[] }
const card = (value: string, name: Words, does: Words) => ({ value, name, does });
/** The levers, each card with what it changes in a match. */
export const LEVERS: readonly LeverCard[] = [
  { key: 'mentality', name: ['Mentalität', 'Mentality'], cards: [
    card('ultra-defensive', ['Sehr defensiv', 'Ultra defensive'], ['Alle stehen viel tiefer.', 'Everybody stands much deeper.']),
    card('defensive', ['Defensiv', 'Defensive'], ['Alle stehen etwas tiefer.', 'Everybody stands a little deeper.']),
    card('balanced', ['Ausgewogen', 'Balanced'], ['Jeder spielt von seinem Platz aus.', 'Everybody plays from his own place.']),
    card('attacking', ['Offensiv', 'Attacking'], ['Alle rücken etwas auf.', 'Everybody pushes up a little.']),
    card('ultra-attacking', ['Sehr offensiv', 'Ultra attacking'], ['Alle rücken weit auf. Dahinter ist Platz für Konter.', 'Everybody pushes far up. That leaves room for counters.']),
  ] },
  { key: 'pressing', name: ['Pressing', 'Pressing'], cards: [
    card('low', ['Niedrig', 'Low'], ['Einer stört, und erst wenn der Ball näher kommt.', 'One man presses, and only once the ball comes closer.']),
    card('medium', ['Mittel', 'Medium'], ['Zwei gehen auf den Ball.', 'Two go for the ball.']),
    card('high', ['Hoch', 'High'], ['Zwei gehen auf den Ball und steigen öfter ein.', 'Two go for the ball and tackle more often.']),
    card('gegenpress', ['Gegenpress', 'Gegenpress'], ['Weit vorn jagen drei den Ball. Das kostet alle Kraft.', 'High up three men hunt the ball. That tires everybody.']),
  ] },
  { key: 'tempo', name: ['Tempo', 'Tempo'], cards: [
    card('slow', ['Langsam', 'Slow'], ['Sie nehmen sich Zeit, bevor sie spielen.', 'They take their time before they play.']),
    card('balanced', ['Ausgewogen', 'Balanced'], ['Mal ruhig, mal schnell.', 'Sometimes calm, sometimes quick.']),
    card('fast', ['Schnell', 'Fast'], ['Sie entscheiden schneller und geben den Ball früher ab.', 'They decide faster and release the ball earlier.']),
  ] },
  { key: 'width', name: ['Breite', 'Width'], cards: [
    card('narrow', ['Eng', 'Narrow'], ['Alle rücken zur Mitte.', 'Everybody moves towards the middle.']),
    card('balanced', ['Ausgewogen', 'Balanced'], ['So breit, wie die Magnete stehen.', 'As wide as the magnets stand.']),
    card('wide', ['Breit', 'Wide'], ['Alle ziehen weiter nach außen.', 'Everybody moves further out.']),
  ] },
  { key: 'defensiveLine', name: ['Defensivlinie', 'Defensive line'], cards: [
    card('deep', ['Tief', 'Deep'], ['Die Abwehr steht weiter hinten.', 'The back line stands further back.']),
    card('medium', ['Mittel', 'Medium'], ['Die Abwehr steht, wo die Magnete stehen.', 'The back line stands where the magnets stand.']),
    card('high', ['Hoch', 'High'], ['Die Abwehr steht höher, solange der Ball weit weg ist.', 'The back line stands higher while the ball is far away.']),
  ] },
  { key: 'buildUp', name: ['Aufbau', 'Build-up'], cards: [
    card('play-out-of-defence', ['Kurz eröffnen', 'Play out'], ['Hinten bieten sich alle kurz an.', 'At the back everybody offers a short pass.']),
    card('balanced', ['Ausgewogen', 'Balanced'], ['Kurz oder lang, wie es kommt.', 'Short or long, as it comes.']),
    card('long-ball', ['Langer Ball', 'Long ball'], ['Die Stürmer warten vorn, der Ball kommt hoch und weit.', 'The strikers wait up front and the ball comes high and long.']),
  ] },
  { key: 'passing', name: ['Passstil', 'Passing'], cards: [
    card('short', ['Kurz', 'Short'], ['Sie suchen den nächsten Mann.', 'They look for the nearest man.']),
    card('mixed', ['Gemischt', 'Mixed'], ['Sie suchen den besten Pass, nah oder weit.', 'They look for the best pass, near or far.']),
    card('direct', ['Direkt', 'Direct'], ['Sie suchen den weiten Pass nach vorn.', 'They look for the long pass forward.']),
  ] },
];
export const COUNTER: Words = ['Nach einem Ballgewinn geht es sofort steil nach vorn.', 'After winning the ball it goes straight forward.'];
export const TRAP: Words = ['Die Abwehr rückt geschlossen auf, solange der Ballführende gestört wird.', 'The back line steps up together while the man on the ball is under pressure.'];

export const DUTIES: readonly (readonly [PlayerInstruction['duty'], Words])[] = [['defend', ['Absichern', 'Defend']], ['support', ['Unterstützen', 'Support']], ['attack', ['Angreifen', 'Attack']]];
export const RUNS: readonly (readonly [PlayerInstruction['forwardRuns'], Words])[] = [['rarely', ['Selten', 'Rarely']], ['mixed', ['Gemischt', 'Mixed']], ['often', ['Oft', 'Often']]];
export const MARKINGS: readonly (readonly [PlayerInstruction['marking'], Words])[] = [['zonal', ['Raum', 'Zonal']], ['man', ['Mann', 'Man']], ['aggressive', ['Aggressiv', 'Aggressive']]];
export const BIASES: readonly (readonly [number, Words])[] = [[-1, ['Weniger', 'Less']], [0, ['Normal', 'Normal']], [1, ['Mehr', 'More']]];

export const GAUGES = {
  attack: ['Angriff', 'Attack'], control: ['Kontrolle', 'Control'], defence: ['Defensive', 'Defence'],
  transition: ['Umschalten', 'Transition'], fitnessLoad: ['Fitnesslast', 'Fitness load'], risk: ['Risiko', 'Risk'],
} as const satisfies Record<string, Words>;

/** Who does what, and which numbers the suggestion is made of. */
export const TAKERS = [
  { type: 'captain', key: 'captainId', name: ['Kapitän', 'Captain'], from: ['aus Stärke, Moral und Charakter', 'from rating, morale and character'], none: ['Ohne Kapitän ist die Stimmung in der Kabine etwas schlechter.', 'Without a captain the mood in the dressing room is a little worse.'] },
  { type: 'penalty', key: 'penaltyTakerId', name: ['Elfmeter', 'Penalties'], from: ['aus dem Schuss', 'from shooting'], none: ['Sonst schießt, wer dem Ball am nächsten steht.', 'Otherwise whoever is nearest to the ball takes it.'] },
  { type: 'freeKick', key: 'freeKickTakerId', name: ['Freistoß', 'Free kicks'], from: ['aus Schuss und Pass', 'from shooting and passing'], none: ['Sonst schießt, wer dem Ball am nächsten steht.', 'Otherwise whoever is nearest to the ball takes it.'] },
  { type: 'corner', key: 'cornerTakerId', name: ['Ecken', 'Corners'], from: ['aus dem Pass', 'from passing'], none: ['Sonst tritt sie, wer dem Ball am nächsten steht.', 'Otherwise whoever is nearest to the ball takes it.'] },
] as const satisfies readonly { type: string; key: keyof Tactics; name: Words; from: Words; none: Words }[];

export const presetWords = (id: TacticPresetId): Words => (id === 'custom' ? ['Eigener Plan', 'Own plan'] : [TACTIC_LABELS[id].de, TACTIC_LABELS[id].en]);
