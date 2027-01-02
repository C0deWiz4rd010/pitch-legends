import type { PersonId } from './people';
import type { Pair } from './school-words';

/** Promises are kept or broken by what really happens in matches, never by a click. */
export interface PromiseSpec {
  id: string;
  to: PersonId;
  text: Pair;
  /** What is counted until the day it is settled. */
  counts: 'starts' | 'plays' | 'scores' | 'wins' | 'trophy' | 'studies' | 'rests' | 'assists';
  need: number;
  /** Settled after the next tournament or at the end of the year. */
  until: 'cup' | 'year';
  /** What he says when it is kept, and when it is not. */
  kept: Pair;
  broken: Pair;
}

export const PROMISES: readonly PromiseSpec[] = [
  { id: 'gustl-plays', to: 'gustl', text: ['Gustl spielt in diesem Turnier', 'Gustl plays in this tournament'], counts: 'plays', need: 1, until: 'cup', kept: ['Ich war drin. Auf dem Platz. Die Socken sind hin. Wunderbar.', 'I was on. On the pitch. The socks are ruined. Marvellous.'], broken: ['Macht nichts. Grund zweihundertdreizehn: nicht dabei gewesen.', 'Never mind. Reason two hundred and thirteen: wasn’t there.'] },
  { id: 'gustl-goal', to: 'gustl', text: ['Gustl bekommt dieses Jahr vier Einsätze', 'Gustl gets four games this year'], counts: 'plays', need: 4, until: 'year', kept: ['Viermal. Ich habe die Trikots nicht gewaschen. Zum Beweis.', 'Four times. I haven’t washed the shirts. As proof.'], broken: ['Ich habe mitgezählt. Man braucht dafür nur eine Hand.', 'I kept count. It only takes one hand.'] },
  { id: 'kaan-starts', to: 'kaan', text: ['Kaan beginnt im Turnier zweimal', 'Kaan starts twice in the tournament'], counts: 'starts', need: 2, until: 'cup', kept: ['Zweimal. Du hast es gesagt, du hast es gemacht. Das kenne ich so nicht.', 'Twice. You said it and you did it. I’m not used to that.'], broken: ['Ich habe schöne Haare und saß auf einer Bank. Denk darüber nach.', 'I’ve got beautiful hair and I sat on a bench. Think about that.'] },
  { id: 'hinnerk-cup', to: 'hinnerk', text: ['Ein Pokal für Hinnerk, dieses Jahr', 'A cup for Hinnerk, this year'], counts: 'trophy', need: 1, until: 'year', kept: ['Ich habe ihn angehoben. Er wiegt nichts. Ich dachte immer, so was wäre schwer.', 'I picked it up. It weighs nothing. I always thought they’d be heavy.'], broken: ['Nüchtern versprochen, nüchtern verloren. Nächstes Jahr sag lieber nichts.', 'Promised sober, lost sober. Next year, better say nothing.'] },
  { id: 'tadek-rest', to: 'tadek', text: ['Zwei freie Stunden, damit der Rasen wächst', 'Two free periods so the grass can grow'], counts: 'rests', need: 2, until: 'year', kept: ['Komm. Schau. Grün. Nicht atmen.', 'Come. Look. Green. Don’t breathe.'], broken: ['Erde. Schöne Erde. Mit euren Füßen drin.', 'Soil. Lovely soil. With your feet in it.'] },
  { id: 'quast-study', to: 'hinnerk', text: ['Zweimal lernen mit Hinnerk bis zum Sommer', 'Study with Hinnerk twice by summer'], counts: 'studies', need: 2, until: 'year', kept: ['Ich weiß jetzt, wer angefangen hat. Mit allem. Danke.', 'I know who started it now. All of it. Thank you.'], broken: ['Ich habe Kaffee gekocht. Zweimal. Für zwei. Er war gut.', 'I made coffee. Twice. For two. It was good.'] },
  { id: 'emil-assist', to: 'emil', text: ['Emil legt im Turnier ein Tor auf', 'Emil sets up a goal in the tournament'], counts: 'assists', need: 1, until: 'cup', kept: ['Ich habe ihn gesehen, und ich habe ihn gespielt. In dieser Reihenfolge!', 'I saw it and I played it. In that order!'], broken: ['Ich habe den Pass gesehen. Er war perfekt. Er wäre perfekt gewesen.', 'I saw the pass. It was perfect. It would have been perfect.'] },
  { id: 'luca-starts', to: 'luca', text: ['Luca beginnt, wenn er pünktlich ist', 'Luca starts if he is on time'], counts: 'starts', need: 1, until: 'cup', kept: ['Ich war vor dem Anpfiff da! Wusstet ihr, dass da Leute Münzen werfen?', 'I was there before kick-off! Did you know they toss a coin?'], broken: ['Ich war pünktlich. Auf der Bank. Da ist es auch nicht voller.', 'I was on time. On the bench. It’s no busier there.'] },
  { id: 'nils-starts', to: 'nils', text: ['Nils beginnt im Turnier zweimal', 'Nils starts twice in the tournament'], counts: 'starts', need: 2, until: 'cup', kept: ['Das Datum stimmt. Ich streiche es durch. Das mache ich sonst aus anderen Gründen.', 'The date was right. I’m crossing it off. I usually do that for other reasons.'], broken: ['Ich habe das Datum noch. Es ist vorbei. Kein Problem. Ich kenne das.', 'I’ve still got the date. It’s passed. No problem. I know how this goes.'] },
  { id: 'piet-win', to: 'piet', text: ['Ein Sieg im Turnier, für den es sich zu bleiben lohnt', 'One tournament win worth staying for'], counts: 'wins', need: 1, until: 'cup', kept: ['Platz vier, Fenster. Er hat geklatscht. Er tauscht jetzt jede Schicht.', 'Seat four, window. He clapped. He’ll swap any shift now.'], broken: ['Er ist vorher ausgestiegen. Ich habe ihm gesagt, es kommt noch eine Bahn.', 'He got off early. I told him there’d be another tram.'] },
  { id: 'jupp-plays', to: 'jupp', text: ['Jupp spielt in zwei Spielen des Turniers', 'Jupp plays in two tournament matches'], counts: 'plays', need: 2, until: 'cup', kept: ['Zwei Spiele. Zugestellt. Ich habe mir selbst unterschrieben.', 'Two matches. Delivered. I signed for them myself.'], broken: ['Empfänger nicht angetroffen. Ich werfe dir eine Karte ein.', 'Addressee not available. I’ll leave you a card.'] },
  { id: 'wanja-plays', to: 'wanja', text: ['Wanja steht einmal im Tor', 'Wanja keeps goal once'], counts: 'plays', need: 1, until: 'year', kept: ['Das Tor ist jetzt fest. Ich auch. Zwei Schrauben übrig.', 'The goal’s solid now. So am I. Two screws left over.'], broken: ['Ich habe die Pfosten nachgezogen. Für Piet. Stehen gut.', 'I tightened the posts. For Piet. They’re good posts.'] },
  { id: 'hero-scores', to: 'momo', text: ['Du triffst im Turnier, sonst backst du', 'You score in the tournament or you bake'], counts: 'scores', need: 1, until: 'cup', kept: ['Schade. Ich hatte die Schürze schon gebügelt.', 'Pity. I’d already ironed the apron.'], broken: ['Drei Uhr. Die Schürze hängt am Haken. Bring Arme mit.', 'Three o’clock. The apron’s on the hook. Bring some arms.'] },
];
export const promiseOf = (id: string): PromiseSpec | undefined => PROMISES.find((promise) => promise.id === id);
