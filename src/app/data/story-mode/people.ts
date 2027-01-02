import type { Position } from '../../models/enums';
import type { PlayerArchetype, PlayerPersonality } from '../../models/player.model';
import type { PlayerLook } from '../../models/visual.model';
import type { Pair } from './school-words';

export type PersonId = 'hero' | 'piet' | 'hinnerk' | 'momo' | 'kaan' | 'ole' | 'arne' | 'tammo' | 'luca' | 'bashir' | 'emil' | 'gustl' | 'jupp' | 'onno' | 'nils';
/** People who speak but do not play for us. */
export type VoiceId = 'reimers' | 'quast' | 'voigt' | 'klaasen' | 'tiedemann' | 'reuth' | 'paper' | 'tell';

type Hair = 'bald' | 'buzz' | 'crop' | 'afro' | 'quiff' | 'mohawk' | 'curls' | 'side-part' | 'flat-top' | 'dreads' | 'spikes' | 'slick-back' | 'cornrows' | 'curtains' | 'curl-fade' | 'undercut' | 'waves' | 'textured-crop' | 'swept-fringe';
export interface PersonLook {
  skin: number; shape: number; nose: number; eyes: number; brows: number; hair: Hair; colour: number; beard: number;
  frame: PlayerLook['body']['frame']; tall: number; gear?: Partial<PlayerLook['gear']>;
}

export interface PersonSpec {
  id: PersonId;
  firstName: string;
  lastName: string;
  age: number;
  from: string;
  shirt: number;
  position: Position;
  alts: readonly Position[];
  archetype: PlayerArchetype;
  /** Strength in the first autumn and the ceiling the story can bring him to. */
  start: number;
  best: number;
  signature: string;
  quirks: readonly string[];
  traits?: readonly string[];
  personality: PlayerPersonality;
  /** What he does by day, and what he is in this school. */
  job: Pair;
  /** One line that everybody who meets him would say. */
  about: Pair;
  wants: Pair;
  look: PersonLook;
  /** The school year he joins; 1 when missing. */
  joins?: number;
}

/** The men of the college. Everyone is of age; most work by day and sit in class at night. */
export const PEOPLE: readonly PersonSpec[] = [
  {
    id: 'hero', firstName: 'Jonte', lastName: 'Brandt', age: 19, from: 'Germany', shirt: 9, position: 'ST', alts: ['CF', 'LW', 'RW'], archetype: 'finisher', start: 54, best: 84, signature: 'poacher', quirks: ['night-owl'], personality: 'driven',
    job: ['Oberstufe, falsche Schule', 'Upper year, wrong school'], about: ['Schläft überall ein, nur nicht vor dem Tor.', 'Falls asleep anywhere except in front of goal.'], wants: ['Irgendwo dazugehören. Am liebsten sofort.', 'To belong somewhere. Right away, if possible.'],
    look: { skin: 1, shape: 2, nose: 1, eyes: 1, brows: 2, hair: 'textured-crop', colour: 3, beard: 0, frame: 'lean', tall: 181, gear: { socks: 'low', bootColor: '#dcab48' } },
  },
  {
    id: 'piet', firstName: 'Piet', lastName: 'Harmsen', age: 34, from: 'Netherlands', shirt: 1, position: 'GK', alts: [], archetype: 'shot-stopper', start: 52, best: 74, signature: 'reflexes', quirks: ['nervous'], personality: 'professional',
    job: ['Fährt die Linie 9. Abendklasse.', 'Drives the 9. Evening class.'], about: ['Steht im Tor wie an der Haltestelle: bereit zur Abfahrt.', 'Keeps goal as if it were a stop: ready to depart.'], wants: ['Einmal bis zum Schlusspfiff bleiben.', 'To stay until the final whistle, once.'],
    look: { skin: 0, shape: 4, nose: 2, eyes: 2, brows: 1, hair: 'side-part', colour: 2, beard: 2, frame: 'lean', tall: 192, gear: { gloves: 2 } },
  },
  {
    id: 'hinnerk', firstName: 'Hinnerk', lastName: 'Voss', age: 46, from: 'Germany', shirt: 4, position: 'LCB', alts: ['RCB', 'CB'], archetype: 'stopper', start: 55, best: 63, signature: 'rock-in-surf', quirks: ['glass-bones', 'veteran-calm'], traits: ['leader'], personality: 'team-player',
    job: ['Kranführer. Dritter Anlauf zum Abitur.', 'Crane driver. Third go at his finals.'], about: ['Wärmt sich nicht auf. Motoren wärmt man auf.', 'Does not warm up. Engines warm up.'], wants: ['Das Abitur. Und einen Pokal, egal welchen.', 'His finals. And a cup, any cup.'],
    look: { skin: 1, shape: 6, nose: 3, eyes: 0, brows: 3, hair: 'buzz', colour: 6, beard: 5, frame: 'powerful', tall: 190, gear: { longSleeves: true, tape: 'both' } },
  },
  {
    id: 'arne', firstName: 'Arne', lastName: 'Petersen', age: 27, from: 'Germany', shirt: 5, position: 'RCB', alts: ['LCB', 'CDM'], archetype: 'stopper', start: 51, best: 74, signature: 'rock-in-surf', quirks: ['box-guardian'], personality: 'professional',
    job: ['Berufsklasse Dachdecker', 'Roofer, trade class'], about: ['Hat einen Bruder. Erwähnt ihn nicht.', 'Has a brother. Does not mention him.'], wants: ['Dass Ole sich zuerst entschuldigt.', 'For Ole to say sorry first.'],
    look: { skin: 0, shape: 1, nose: 0, eyes: 3, brows: 2, hair: 'crop', colour: 4, beard: 1, frame: 'powerful', tall: 187 },
  },
  {
    id: 'ole', firstName: 'Ole', lastName: 'Petersen', age: 24, from: 'Germany', shirt: 8, position: 'CM', alts: ['CDM', 'CAM'], archetype: 'box-to-box', start: 51, best: 75, signature: 'total-mid', quirks: ['pressing-machine'], personality: 'volatile',
    job: ['Berufsklasse Gerüstbau', 'Scaffolder, trade class'], about: ['Hat einen Bruder. Den gibt es aber nicht.', 'Has a brother. Who does not exist.'], wants: ['Dass Arne sich zuerst entschuldigt.', 'For Arne to say sorry first.'],
    look: { skin: 1, shape: 3, nose: 2, eyes: 1, brows: 1, hair: 'quiff', colour: 3, beard: 0, frame: 'lean', tall: 176, gear: { headwear: 'headband' } },
  },
  {
    id: 'momo', firstName: 'Momo', lastName: 'Diallo', age: 27, from: 'Germany', shirt: 2, position: 'RB', alts: ['RWB', 'RM'], archetype: 'runner', start: 51, best: 74, signature: 'endless-runner', quirks: ['iron-lungs'], personality: 'team-player',
    job: ['Bäcker, seit drei Uhr wach', 'Baker, up since three'], about: ['Schläft im Stehen und läuft im Schlaf.', 'Sleeps standing up and runs in his sleep.'], wants: ['Eine eigene Backstube, Ofen vorn, Fenster zur Linie 9.', 'A bakery of his own, oven in front, window on the 9.'],
    look: { skin: 6, shape: 3, nose: 2, eyes: 1, brows: 1, hair: 'curl-fade', colour: 0, beard: 3, frame: 'balanced', tall: 180, gear: { socks: 'high' } },
  },
  {
    id: 'bashir', firstName: 'Bashir', lastName: 'Rahmani', age: 31, from: 'Germany', shirt: 3, position: 'LB', alts: ['LWB', 'LCB'], archetype: 'ball-player', start: 52, best: 74, signature: 'tempo-setter', quirks: ['ice-heart'], personality: 'professional',
    job: ['Liest nachts im Radio die Wasserstände vor', 'Reads the water levels on night radio'], about: ['Nachts sagt er Zahlen. Tags ein Wort. Meistens reicht es.', 'At night he says numbers. By day, one word. It usually does.'], wants: ['Ruhe.', 'Quiet.'],
    look: { skin: 4, shape: 5, nose: 3, eyes: 0, brows: 3, hair: 'slick-back', colour: 0, beard: 4, frame: 'lean', tall: 186, gear: { longSleeves: true } },
  },
  {
    id: 'tammo', firstName: 'Tammo', lastName: 'Riedel', age: 29, from: 'Germany', shirt: 6, position: 'CDM', alts: ['CM', 'RCB'], archetype: 'ball-winner', start: 52, best: 76, signature: 'hoover', quirks: ['wet-grip'], personality: 'volatile',
    job: ['Gärtner. Parzelle 14, mit Zaun.', 'Gardener. Plot 14, with a fence.'], about: ['Holt jeden Ball zurück. Aus Beeten zuerst.', 'Wins every ball back. From flower beds first.'], wants: ['Dass hier Gras wächst. Richtiges.', 'For grass to grow here. Real grass.'],
    look: { skin: 1, shape: 7, nose: 2, eyes: 2, brows: 3, hair: 'flat-top', colour: 2, beard: 3, frame: 'compact', tall: 176, gear: { tape: 'left' } },
  },
  {
    id: 'luca', firstName: 'Luca', lastName: 'Ferrante', age: 23, from: 'Germany', shirt: 10, position: 'CAM', alts: ['CM', 'CF'], archetype: 'playmaker', start: 53, best: 79, signature: 'thread-pass', quirks: ['perfectionist'], personality: 'flair',
    job: ['Oberstufe, Schülerzeitung „Der Anschluss“', 'Upper year, editor of “The Connection”'], about: ['Sieht jeden Pass. Auch die, die er dann nicht spielt.', 'Sees every pass. Including the ones he then does not play.'], wants: ['Eine Geschichte, die sich zu drucken lohnt.', 'A story worth the ink.'],
    look: { skin: 2, shape: 0, nose: 1, eyes: 1, brows: 0, hair: 'curtains', colour: 1, beard: 0, frame: 'lean', tall: 178, gear: { facewear: 'goggles' } },
  },
  {
    id: 'kaan', firstName: 'Kaan', lastName: 'Yıldız', age: 22, from: 'Germany', shirt: 11, position: 'LW', alts: ['LM', 'ST'], archetype: 'creator', start: 56, best: 81, signature: 'magic-foot', quirks: ['showboat'], personality: 'flair',
    job: ['Schaufensterdekorateur. Steht gern mit drin.', 'Window dresser. Likes to stand in it.'], about: ['Dribbelt erst den Gegner aus, dann noch mal für die Kurve.', 'Beats his man, then beats him again for the crowd.'], wants: ['Gesehen werden. Von allen, und zwar von links.', 'To be seen. By everybody, from his left side.'],
    look: { skin: 3, shape: 2, nose: 1, eyes: 2, brows: 2, hair: 'undercut', colour: 0, beard: 1, frame: 'lean', tall: 177, gear: { bootColor: '#c8452f', boot: 'neon-sole' } },
  },
  {
    id: 'emil', firstName: 'Emil', lastName: 'Sörensen', age: 20, from: 'Germany', shirt: 7, position: 'RW', alts: ['RM', 'LW'], archetype: 'speedster', start: 52, best: 78, signature: 'burst-lane', quirks: ['second-half-engine'], personality: 'driven',
    job: ['Liefert Pizza, mit dem Rad', 'Delivers pizza, by bike'], about: ['Der schnellste Mann im Bezirk. Kommt trotzdem zu spät.', 'The fastest man in the district. Late all the same.'], wants: ['Ein einziges Mal vor dem Anpfiff da sein.', 'To get there before kick-off, just once.'],
    look: { skin: 2, shape: 3, nose: 3, eyes: 1, brows: 2, hair: 'curls', colour: 1, beard: 1, frame: 'lean', tall: 174, gear: { headwear: 'headband', socks: 'low' } },
  },
  {
    id: 'gustl', firstName: 'Gustl', lastName: 'Wrede', age: 52, from: 'Germany', shirt: 19, position: 'ST', alts: ['CF'], archetype: 'finisher', start: 44, best: 50, signature: 'poacher', quirks: ['clutch'], personality: 'team-player',
    job: ['Seit elf Jahren in der Abendklasse. Wegen der Kantine.', 'Eleven years in evening class. For the canteen.'], about: ['Hat seit neunzehn Jahren nicht getroffen und kennt jeden einzelnen Grund.', 'Has not scored in nineteen years and knows every single reason.'], wants: ['Ein Tor. Kein schönes.', 'A goal. Not a pretty one.'],
    look: { skin: 1, shape: 5, nose: 3, eyes: 3, brows: 1, hair: 'bald', colour: 6, beard: 2, frame: 'compact', tall: 173, gear: { shirt: 'tucked', socks: 'high' } },
  },
  {
    id: 'jupp', firstName: 'Jupp', lastName: 'Kolbe', age: 38, from: 'Germany', shirt: 14, position: 'CM', alts: ['RB', 'LB', 'RM', 'LM'], archetype: 'box-to-box', start: 48, best: 62, signature: 'second-wind', quirks: ['iron-lungs'], personality: 'professional',
    job: ['Briefträger', 'Postman'], about: ['Kennt jede Abkürzung und jeden Hund.', 'Knows every short cut and every dog.'], wants: ['Dass die Post nicht noch eine Route zusammenlegt.', 'For the post office to stop merging his rounds.'],
    look: { skin: 1, shape: 4, nose: 1, eyes: 1, brows: 1, hair: 'side-part', colour: 5, beard: 3, frame: 'balanced', tall: 179 },
  },
  {
    id: 'onno', firstName: 'Onno', lastName: 'Petri', age: 41, from: 'Germany', shirt: 12, position: 'GK', alts: ['LCB', 'RCB'], archetype: 'sweeper', start: 46, best: 60, signature: 'clearance-king', quirks: ['rubber-band'], personality: 'flair',
    job: ['Schrotthändler', 'Scrap dealer'], about: ['Kann alles reparieren. Danach fehlt immer eine Schraube.', 'Can fix anything. There is always one screw missing afterwards.'], wants: ['Die alte Flutlichtanlage. Er hat Pläne.', 'The old floodlights. He has plans.'],
    look: { skin: 0, shape: 6, nose: 2, eyes: 0, brows: 3, hair: 'buzz', colour: 5, beard: 4, frame: 'powerful', tall: 188, gear: { gloves: 4, tape: 'both' } },
  },
  {
    id: 'nils', firstName: 'Nils', lastName: 'Okafor', age: 19, from: 'Germany', shirt: 15, position: 'RCB', alts: ['LCB', 'RB', 'CDM'], archetype: 'ball-player', start: 57, best: 80, signature: 'build-up', quirks: ['loner'], personality: 'professional', joins: 2,
    job: ['Oberstufe. Sein Vater baut Brücken, das ist die achte Schule.', 'Upper year. His father builds bridges; this is school number eight.'], about: ['Sein Koffer steht gepackt neben dem Bett.', 'His suitcase stands packed beside the bed.'], wants: ['Einmal irgendwo bleiben, bis er die Busnummern kennt.', 'To stay anywhere long enough to learn the bus numbers.'],
    look: { skin: 7, shape: 0, nose: 1, eyes: 2, brows: 2, hair: 'flat-top', colour: 0, beard: 0, frame: 'powerful', tall: 191, gear: { underShorts: true } },
  },
];

export const PERSON_IDS: readonly PersonId[] = PEOPLE.map((person) => person.id);
export const personSpec = (id: string): PersonSpec | undefined => PEOPLE.find((person) => person.id === id);

export const VOICES: Record<VoiceId, { name: Pair; role: Pair }> = {
  reimers: { name: ['Herr Reimers', 'Mr Reimers'], role: ['Hausmeister, Trainer wider Willen', 'Caretaker, coach against his will'] },
  quast: { name: ['Direktor Quast', 'Principal Quast'], role: ['Schulleiter', 'Principal'] },
  voigt: { name: ['Leander Voigt', 'Leander Voigt'], role: ['Torwart, Neue Mole', 'Keeper, New Pier'] },
  klaasen: { name: ['Boje Klaasen', 'Boje Klaasen'], role: ['Kapitän, Werft Drei', 'Captain, Dock Three'] },
  tiedemann: { name: ['Enno Tiedemann', 'Enno Tiedemann'], role: ['Kapitän, Fischmarkt', 'Captain, Fish Market'] },
  reuth: { name: ['Konstantin von Reuth', 'Konstantin von Reuth'], role: ['Kapitän, Oberstadt', 'Captain, Uptown'] },
  paper: { name: ['Der Anschluss', 'The Connection'], role: ['Schülerzeitung', 'College paper'] },
  tell: { name: ['', ''], role: ['', ''] },
};

/** Why somebody new turns up at a school at the end of the line, and what he does by day. */
export const NEWCOMER_JOBS: readonly Pair[] = [
  ['Taucher, wartet auf Arbeit', 'Diver, waiting for work'], ['Uhrmacher', 'Watchmaker'], ['Kellner im Speisewagen', 'Waiter in a dining car'], ['Lkw-Fahrer', 'Lorry driver'], ['Imker', 'Beekeeper'], ['Setzer bei der Zeitung', 'Typesetter at the newspaper'], ['Pfleger im Nachtdienst', 'Nurse on nights'], ['Tischler', 'Joiner'],
  ['Bademeister, Winterpause', 'Lifeguard, out of season'], ['Fensterputzer an Hochhäusern', 'High-rise window cleaner'], ['Klavierstimmer', 'Piano tuner'], ['Lokführer in Ausbildung', 'Trainee train driver'], ['Koch in der Kantine gegenüber', 'Cook in the canteen across the road'], ['Landvermesser', 'Land surveyor'],
  ['Schuhmacher', 'Cobbler'], ['Matrose auf Landgang', 'Sailor on shore leave'], ['Müller', 'Miller'], ['Glaser', 'Glazier'], ['Kinovorführer', 'Projectionist'], ['Schornsteinfeger', 'Chimney sweep'],
];
export const NEWCOMER_REASONS: readonly Pair[] = [
  ['will nur das Zeugnis und bleibt dann doch zum Training', 'only wants the certificate, then stays for training'], ['hat die Anmeldung mit einer Wette verloren', 'enrolled because he lost a bet'], ['dachte, hier sei die Fahrschule', 'thought this was the driving school'], ['ist die neunte Schule durch und zählt nicht mehr', 'is on his ninth school and has stopped counting'],
  ['suchte einen Ort, an dem ihn keiner kennt', 'was looking for a place where nobody knows him'], ['hat früher gespielt und redet nicht darüber', 'used to play and does not talk about it'], ['hat eine Wette verloren und danach gemerkt, dass es ihm gefällt', 'lost a bet, then noticed that he liked it'], ['wollte seinem Sohn zeigen, dass man das schaffen kann', 'wanted to show his son it can be done'],
  ['hat den Ball über den Zaun zurückgeschossen und blieb stehen', 'kicked the ball back over the fence and stayed'], ['wohnt an der Linie 9 und hatte Zeit', 'lives on the 9 and had time'], ['wurde an der Mole abgelehnt', 'was turned down by New Pier'], ['möchte einmal etwas zu Ende machen', 'wants to finish something for once'],
];
