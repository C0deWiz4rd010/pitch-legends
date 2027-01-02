import type { School } from '../../core/schoolworld/world';
import type { Pair } from './school-words';

/** The home of the story and the schools that are written by hand. Everything that names the setting stands in this folder. */
export const HOME_CITY = 'Brackwick';
export const HOME_DISTRICT: Pair = ['Ostufer', 'East Bank'];
export const HOME_SCHOOL = {
  id: 'home', name: { de: 'Kolleg Endstation', en: 'Last Stop College' }, call: { de: 'Endstation', en: 'Last Stop' }, short: 'END', primary: '#b3262e', secondary: '#f3e6c4',
} as const;
/** The school of the great rival. It pays every entry fee and therefore plays in every tournament. */
export const RIVAL_SCHOOL = 'mole';

/** Who keeps goal for them: Voigt for five years, then the man he wrote a name on a locker for. */
export const RIVAL_KEEPERS = { voigt: { firstName: 'Leander', lastName: 'Voigt' }, after: { firstName: 'Malte', lastName: 'Ohlsen' } } as const;

export const WRITTEN_SCHOOLS: readonly School[] = [
  {
    id: 'mole', name: { de: 'Kolleg Neue Mole', en: 'New Pier College' }, call: { de: 'Neue Mole', en: 'New Pier' }, short: 'MOL', tier: 1, place: 'Neue Mole', lay: 'rich', km: 2.9, primary: '#12355b', secondary: '#e9eef2', style: 'low-block', ground: 'turf', bias: { defending: 2, pace: 1 }, edge: 3, written: true,
    captain: { firstName: 'Justus', lastName: 'Ahrendt', line: { de: 'schüttelt dem Schiedsrichter zweimal die Hand, einmal davon für das Foto', en: 'shakes the referee’s hand twice, once for the photograph' } },
    said: [{ de: 'Sie stehen zu elft hinten. Der Torwart hat darum gebeten.', en: 'Eleven men at the back. The keeper asked for it.' }, { de: 'Die Kabinen sind beheizt. Auch die der Gäste, das tut am meisten weh.', en: 'The changing rooms are heated. The away one too, which hurts most.' }, { de: 'Kunstrasen, jeden Morgen gekämmt.', en: 'Artificial turf, combed every morning.' }],
  },
  {
    id: 'werft', name: { de: 'Berufskolleg Werft Drei', en: 'Dock Three Trade College' }, call: { de: 'Werft Drei', en: 'Dock Three' }, short: 'WER', tier: 1, place: 'Werft Drei', lay: 'works', km: 1.8, primary: '#d9722e', secondary: '#26303a', style: 'gegenpress', ground: 'asphalt', bias: { physical: 5, stamina: 3, dribbling: -4 }, edge: 1, written: true,
    captain: { firstName: 'Boje', lastName: 'Klaasen', line: { de: 'singt beim Einlaufen, und zwar alle Strophen', en: 'sings in the tunnel, every verse of it' } },
    said: [{ de: 'Sie hören die Sirene und spielen trotzdem weiter.', en: 'They hear the siren and play on regardless.' }, { de: 'Nach Ballverlust sind sie schneller da als der Ärger.', en: 'Lose the ball and they arrive before the regret.' }, { de: 'Der Platz ist ein Parkplatz, samstags nicht.', en: 'The pitch is a car park, except on Saturdays.' }],
  },
  {
    id: 'fisch', name: { de: 'Handelsschule Fischmarkt', en: 'Fish Market Commercial College' }, call: { de: 'Fischmarkt', en: 'Fish Market' }, short: 'FIS', tier: 1, place: 'Fischmarkt', lay: 'coast', km: 1.2, primary: '#1f6f8b', secondary: '#f2c14e', style: 'counter', ground: 'grass', bias: { pace: 5, defending: -2 }, edge: -1, written: true,
    captain: { firstName: 'Enno', lastName: 'Tiedemann', line: { de: 'preist den Gegner an, als müsste er vor Mittag weg', en: 'praises his opponents as if they had to go by noon' } },
    said: [{ de: 'Zwei Tore zum Preis von einem. Gilt auch hinten.', en: 'Two goals for the price of one. At both ends.' }, { de: 'Sie lassen dich kommen. Das ist der Trick.', en: 'They let you come. That is the trick.' }, { de: 'Man riecht sie vor dem Anpfiff.', en: 'You smell them before kick-off.' }],
  },
  {
    id: 'ober', name: { de: 'Internat Oberstadt', en: 'Uptown Boarding College' }, call: { de: 'Oberstadt', en: 'Uptown' }, short: 'OBE', tier: 2, place: 'Oberstadt', lay: 'rich', km: 5.4, primary: '#ece8da', secondary: '#5b2333', style: 'possession', ground: 'grass', bias: { passing: 5, dribbling: 3, physical: -4 }, edge: 3, written: true,
    captain: { firstName: 'Konstantin', lastName: 'von Reuth', line: { de: 'bedankt sich für jeden Ball, den er einem abnimmt', en: 'says thank you for every ball he takes off you' } },
    said: [{ de: 'Ihre Trikots sind gebügelt. Auch die Socken.', en: 'Their shirts are ironed. So are the socks.' }, { de: 'Wer den Ball will, muss fragen.', en: 'If you want the ball, you have to ask.' }, { de: 'Auf dem Rasen darf man sonst nicht einmal stehen.', en: 'On any other day you may not even stand on that grass.' }],
  },
];
