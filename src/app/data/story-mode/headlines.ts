import type { FactName } from '../../core/story/scene';
import type { Pair } from './school-words';

/**
 * The college paper after a match. Luca writes it, so it takes sides. {school} is the opponents' short name, {captain} their captain's
 * surname, {hero} the hero's first name, {man} the man of the day, {score} the result from our side.
 */
export interface Headline { id: string; when?: readonly FactName[]; not?: readonly FactName[]; man?: boolean; weight?: number; text: Pair }

export const HEADLINES: readonly Headline[] = [
  { id: 'forfeit-1', when: ['forfeit'], text: ['Gewertet mit {score}. Der Ball lag noch da', 'Awarded, {score}. The ball was still lying there'] },
  { id: 'forfeit-2', when: ['forfeit'], text: ['{school} gewinnt im Stehen', '{school} win standing still'] },
  { id: 'first-win', when: ['firstWin'], not: ['shootoutWon'], weight: 40, text: ['Druckfehler? Nein: {score}!', 'Misprint? No: {score}!'] },
  { id: 'late', when: ['lateWinner'], weight: 9, text: ['Fahrplan unwichtig: Siegtor kurz vor Schluss', 'Forget the timetable: winner at the death'] },
  { id: 'late-2', when: ['lateWinner'], weight: 9, text: ['Wer vorher ging, hat eine Bahn erwischt und alles verpasst', 'Those who left early caught a tram and missed the lot'] },
  { id: 'big', when: ['bigWin'], weight: 6, text: ['{school} sucht das eigene Tor. Es war das volle', '{school} looking for their goal. It was the full one'] },
  { id: 'big-2', when: ['bigWin'], weight: 6, text: ['{score}. Hausmeister bittet um Ruhe', '{score}. Caretaker asks for quiet'] },
  { id: 'two', when: ['heroTwice', 'won'], weight: 7, text: ['{hero} zweimal hellwach', '{hero} wide awake, twice'] },
  { id: 'hero', when: ['heroScored', 'won'], weight: 3, text: ['{hero} trifft und bleibt dabei wach', '{hero} scores and stays awake throughout'] },
  { id: 'clean', when: ['cleanSheet', 'won'], weight: 4, text: ['Hinten alles dicht, die Bahn kam trotzdem pünktlich', 'Nothing got through at the back, not even the draught'] },
  { id: 'nil', when: ['cleanSheet', 'drawn'], weight: 6, text: ['Null zu null, und keiner wollte gehen', 'Nil-nil, and nobody wanted to leave'] },
  { id: 'pens-won', when: ['shootoutWon'], weight: 20, text: ['Elf Meter, elf graue Haare, ein Sieger', 'Twelve yards, twelve grey hairs, one winner'] },
  { id: 'pens-lost', when: ['shootoutLost'], weight: 20, text: ['Der Punkt ist elf Meter vom Glück entfernt', 'The spot is twelve yards from happiness'] },
  { id: 'rival-won', when: ['vsRival', 'won'], weight: 25, text: ['Neue Mole nass geworden', 'New Pier gets its feet wet'] },
  { id: 'rival-lost', when: ['vsRival', 'lost'], weight: 12, text: ['Die Mole hält dicht', 'New Pier does not leak'] },
  { id: 'rival-draw', when: ['vsRival', 'drawn'], weight: 14, text: ['Die Mole wackelt', 'The Pier is wobbling'] },
  { id: 'gustl', when: ['gustlScored'], weight: 200, text: ['GUSTL', 'GUSTL'] },
  { id: 'missed', when: ['missedPenalty', 'lost'], weight: 9, text: ['Elfmeter verschossen. Name der Redaktion bekannt', 'Penalty missed. Name known to the editor'] },
  { id: 'red', when: ['red'], weight: 8, text: ['Einer weniger, aber lauter', 'One man fewer, and louder'] },
  { id: 'man', when: ['won'], man: true, weight: 3, text: ['Ein Tag für {man}', 'A day for {man}'] },
  { id: 'man-2', man: true, not: ['bigLoss'], weight: 2, text: ['{man} war überall, sogar da, wo der Ball war', '{man} was everywhere, even where the ball was'] },
  { id: 'loss', when: ['lost'], not: ['bigLoss'], weight: 3, text: ['{score}. Wir waren nah dran, sagt der Trainer, und meint die Haltestelle', '{score}. Close, says the coach, meaning the tram stop'] },
  { id: 'loss-2', when: ['lost'], not: ['bigLoss', 'red'], weight: 3, text: ['Verloren, aber vollzählig zurück', 'Lost, but nobody left behind'] },
  { id: 'loss-3', when: ['lost'], not: ['bigLoss'], weight: 3, text: ['{captain} freut sich. Wir haben ihn ausreden lassen', '{captain} is happy. We let him finish his sentence'] },
  { id: 'revenge', when: ['revenge'], weight: 22, text: ['Mit {school} war noch etwas offen. Jetzt nicht mehr', 'There was something outstanding with {school}. Not any more'] },
  { id: 'loss-4', when: ['lost'], not: ['bigLoss'], weight: 3, text: ['{school} gewinnt. Wir haben dafür den schöneren Bericht', '{school} win. We have the better match report'] },
  { id: 'loss-5', when: ['lost'], not: ['bigLoss'], weight: 3, text: ['{score}, und trotzdem ging keiner früher', '{score}, and still nobody left early'] },
  { id: 'win-4', when: ['won'], weight: 2.5, text: ['{captain} sucht den Fehler. Er heißt {score}', '{captain} is looking for the mistake. It is called {score}'] },
  { id: 'win-5', when: ['won'], weight: 2.5, text: ['Gewonnen. Die Redaktion hat zweimal nachgefragt', 'Won. The editor asked twice'] },
  { id: 'draw-3', when: ['drawn'], weight: 3, text: ['{school} und wir: Nach {score} ging man auseinander, ohne sich zu einigen', '{school} and us: {score}, and we parted without reaching agreement'] },
  { id: 'bad', when: ['bigLoss'], weight: 7, text: ['{score}. Die Redaktion war kurz Luft holen', '{score}. The editor stepped out for air'] },
  { id: 'bad-2', when: ['bigLoss'], weight: 7, text: ['Das Ergebnis steht auf Seite sieben', 'For the score, see page seven'] },
  { id: 'draw', when: ['drawn'], weight: 3, text: ['{score}. Beide Seiten behaupten, gewonnen zu haben', '{score}. Both sides claim the win'] },
  { id: 'draw-2', when: ['drawn'], weight: 3, text: ['Unentschieden. Man kann es einrahmen', 'A draw. It would look good framed'] },
  { id: 'win', when: ['won'], weight: 2.5, text: ['{score} gegen {school}. Bitte ausschneiden', '{score} against {school}. Please cut out and keep'] },
  { id: 'win-2', when: ['won'], weight: 2.5, text: ['{school} hat sich verabschiedet. Sehr höflich, sehr leise', '{school} said goodbye. Very politely, very quietly'] },
  { id: 'win-3', when: ['won'], weight: 2.5, text: ['Endstation? Für {school} schon', 'Last stop? For {school}, yes'] },
  { id: 'comeback', when: ['comeback'], weight: 4, text: ['Hinten offen, vorn auch', 'Open at the back, open at the front'] },
  { id: 'three', when: ['threeWon'], weight: 5, text: ['Dritter Sieg in Folge. Quast prüft, ob das erlaubt ist', 'Three wins in a row. Quast is checking whether that is allowed'] },
  { id: 'three-lost', when: ['threeLost'], weight: 5, text: ['Dritte Niederlage. Die Tomaten wachsen wenigstens', 'Third defeat. At least the tomatoes are growing'] },
  { id: 'cage', when: ['cage', 'won'], weight: 5, text: ['Fünf gegen fünf, und wir waren die fünf', 'Five against five, and we were the five'] },
  { id: 'final-won', when: ['final', 'won'], weight: 300, text: ['DER POKAL FÄHRT LINIE 9', 'THE CUP RIDES THE 9'] },
  { id: 'final-lost', when: ['final', 'lost'], weight: 60, text: ['Zweiter. Lest das Wort ruhig noch einmal', 'Second. Go on, read the word again'] },
];
