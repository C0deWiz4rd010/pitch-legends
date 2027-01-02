import type { When, Line } from '../../core/story/scene';
import type { PersonId } from './people';
import type { Pair } from './school-words';

export interface Ending { id: string; title: Pair; /** What it takes, for the list of endings. */ hint: Pair; lines: readonly Line[] }

export const ENDINGS: readonly Ending[] = [
  {
    id: 'line-stays', title: ['Die Linie bleibt', 'The line stays'], hint: ['Das große Sommerturnier des Landes gewinnen', 'Win the big summer tournament of the country'],
    lines: [
      ['tell', 'Im Schulamt hängt die Liste. Jemand hat den einzigen Namen darauf durchgestrichen, mit Lineal.', 'The list hangs in the education office. Somebody has crossed out the only name on it, using a ruler.'],
      ['quast', 'Man bittet uns um ein Foto des Pokals. Für den Flur. Ich habe geantwortet, der Pokal sei gerade unterwegs.', 'They have asked us for a photograph of the cup. For their corridor. I replied that the cup was out at the moment.'],
      ['piet', 'Nächster Halt: Endstation. Bitte alle aussteigen. Der Anschluss ist erreicht.', 'Next stop: last stop. All change, please. You have made your connection.'],
      ['tell', 'In der Schleife sitzt ein junger Mann mit Koffer und reibt sich die Augen. Er wollte eigentlich woandershin.', 'In the loop a young man with a suitcase sits rubbing his eyes. He actually wanted to go somewhere else.'],
      ['hero', 'Oberstufe, Berufsklasse oder Abendklasse?', 'Upper year, trade class or evening class?'],
    ],
  },
  {
    id: 'lost-and-stayed', title: ['Verloren und geblieben', 'Lost, and stayed'], hint: ['Ohne den letzten Pokal, aber ganz oben und zusammen', 'Without the last cup, but near the top and together'],
    lines: [
      ['tell', 'Der letzte Pokal steht woanders. Die 9 war trotzdem voll, auf der Rückfahrt sogar voller.', 'The last cup stands somewhere else. The 9 was full all the same, and fuller still on the way back.'],
      ['quast', 'Das Schulamt schreibt, man könne eine Linie nicht schließen, auf der keiner aussteigen will.', 'The education office writes that one cannot close a line nobody wants to get off.'],
      ['reimers', '1974 haben wir auch verloren. Danach ist jeder allein nach Hause gegangen. Das war der Fehler, nicht der Ball.', 'We lost in 1974 too. Afterwards everyone went home on his own. That was the mistake, not the ball.'],
      ['tell', 'Keiner geht nach Hause. Irgendwann macht Quast das Licht aus. Irgendwer hat ein zweites.', 'Nobody goes home. At some point Quast turns off the lights. Somebody has a second set.'],
    ],
  },
  {
    id: 'long-way', title: ['Der lange Weg', 'The long way'], hint: ['Nicht ganz oben, aber mit Leuten, die einander trauen', 'Not at the top, but with men who trust each other'],
    lines: [
      ['tell', 'Kein großes Finale. Ein Schrank, halb voll, frisch gestrichen.', 'No great final. A cabinet, half full, freshly painted.'],
      ['quast', 'Das Schulamt gibt uns noch ein Jahr. Und danach, steht da, noch eins. Man hat sich offenbar an uns gewöhnt.', 'The education office is giving us another year. And after that, it says, another. They appear to have got used to us.'],
      ['gustl', 'So habe ich das mit der Abendklasse auch gemacht.', 'That’s how I did it with evening class.'],
      ['bashir', 'Weiter.', 'Onwards.'],
    ],
  },
  {
    id: 'last-tram', title: ['Letzte Bahn', 'The last tram'], hint: ['Zu viele Versprechen gebrochen, zu wenig Vertrauen', 'Too many broken promises, too little trust'],
    lines: [
      ['tell', 'Die Tür der Schule ist zu. Jemand hat den Ball ins Tor gelegt, damit er es nicht so weit hat.', 'The door of the school is shut. Somebody has put the ball in the goal, so that it does not have far to go.'],
      ['piet', 'Die letzte Bahn. Ich fahre sie langsam. Wer noch etwas sagen will, hat elf Haltestellen.', 'The last tram. I’ll take it slowly. Anyone who still has something to say has eleven stops.'],
      ['tell', 'Bis zur siebten sagt keiner etwas. Dann reden alle. An der elften dreht Piet das Schild um: „Sonderfahrt“.', 'Until the seventh nobody says a word. Then everyone talks. At the eleventh Piet flips the sign: “Special service”.'],
      ['reimers', 'Montag. Halb sieben. Ich habe noch einen Schlüssel.', 'Monday. Half past six. I’ve still got a key.'],
    ],
  },
  {
    id: 'changed-trains', title: ['Umgestiegen', 'Changed trains'], hint: ['Den Vertrag unterschreiben und dabei bleiben', 'Sign the contract and stand by it'],
    lines: [
      ['tell', 'Ein großes Stadion. Ein Spind aus Holz, mit deinem Namen. Du bist pünktlich gekommen und wach geblieben.', 'A big stadium. A wooden locker with your name on it. You arrived on time and stayed awake.'],
      ['jupp', '„Anbei: elf Brötchen, eine Karte, ein Ziegel. Der Ziegel ist von Wanja. Wir wissen auch nicht.“', '“Enclosed: eleven rolls, a card, a brick. The brick is from Wanja. We don’t know either.”'],
      ['tell', 'Beim ersten Heimspiel sitzt in Reihe eins ein ganzer Straßenbahnwagen. Der Fahrer schaut nicht auf die Uhr.', 'At your first home match a whole tramload of people sits in row one. The driver is not looking at his watch.'],
    ],
  },
];

/** What became of everybody. The first line whose condition holds is used. */
export const EPILOGUES: readonly { who: PersonId | 'voigt'; when?: When; text: Pair }[] = [
  { who: 'piet', when: { trust: { piet: [58, 100] } }, text: ['Piet hat den Fahrplan geändert. Zwischen 15 und 17 Uhr steht dort jetzt ein Ball.', 'Piet has changed the timetable. Between three and five there is now a ball on it.'] },
  { who: 'piet', text: ['Piet fährt. Manchmal bremst er an der Schleife, obwohl keiner drückt.', 'Piet drives. Sometimes he brakes at the loop although nobody has pressed the button.'] },
  { who: 'hinnerk', when: { flag: 'captain', here: ['hinnerk'] }, text: ['Hinnerk hat das Abitur und studiert Sternkunde, in einer Klasse mit einem Schüler.', 'Hinnerk has passed his finals and studies astronomy, in a class of one.'] },
  { who: 'hinnerk', when: { gone: ['hinnerk'] }, text: ['Hinnerk hat das Abitur. Es hängt im Kran, ganz oben, wo es jeder sehen könnte.', 'Hinnerk has passed his finals. The certificate hangs in the crane, right at the top, where anybody could see it.'] },
  { who: 'hinnerk', when: { flag: 'cups' }, text: ['Hinnerk hat seinen Pokal. Die Prüfung macht er nächstes Jahr. Oder übernächstes. Motoren brauchen Zeit.', 'Hinnerk has got his cup. He’ll take the exam next year. Or the one after. Engines need time.'] },
  { who: 'hinnerk', text: ['Hinnerk macht einen fünften Anlauf. Zur Prüfung und zum Pokal.', 'Hinnerk is having a fifth go. At the exam and at the cup.'] },
  { who: 'kaan', when: { gone: ['kaan'] }, text: ['Kaan schneidet an der Neuen Mole Haare. In den Pausen schaut er auf die Linie 9.', 'Kaan cuts hair at New Pier. In his breaks he watches the 9 go by.'] },
  { who: 'kaan', text: ['Kaan hat an der Endstation einen Salon eröffnet. Alle Spiegel hängen links.', 'Kaan has opened a barber’s at the last stop. All the mirrors are on the left.'] },
  { who: 'ole', when: { no: 'brothers-talk' }, text: ['Ole und Arne haben eine Firma gegründet. Auf dem Wagen steht „Petersen“. Es steht nicht da, welcher.', 'Ole and Arne have started a firm. The van says “Petersen”. It doesn’t say which one.'] },
  { who: 'ole', text: ['Ole und Arne reden miteinander. Meistens gleichzeitig. Die Leiter steht in der Kabine.', 'Ole and Arne are talking. Mostly at the same time. The ladder stands in the changing room.'] },
  { who: 'momo', when: { gone: ['momo'] }, text: ['Momo bäckt in der Oberstadt. Samstags geht ein Paket in die falsche Richtung der Linie.', 'Momo bakes uptown. On Saturdays a parcel goes the wrong way down the line.'] },
  { who: 'momo', when: { flag: 'bakery-here' }, text: ['Momos Ofen steht vorn. Die 9 hält seitdem eine Minute länger. Offiziell wegen der Weiche.', 'Momo’s oven is in front. Since then the 9 has stopped a minute longer. Officially because of the points.'] },
  { who: 'momo', text: ['Momo sucht noch einen Laden. Er schläft jetzt immerhin im Sitzen.', 'Momo is still looking for a shop. At least he sleeps sitting down now.'] },
  { who: 'tadek', when: { flag: 'kept:tadek-rest' }, text: ['Tadeks Rasen ist grün. Er hat ein Schild: „Betreten erwünscht.“', 'Tadek’s grass is green. It has a sign: “Please walk on the grass.”'] },
  { who: 'tadek', text: ['Tadek hat den Rasen fast. Es fehlen noch die Mitte und die Seiten.', 'Tadek has nearly got his lawn. Only the middle and the sides are missing.'] },
  { who: 'emil', when: { flag: 'printed' }, text: ['Emil schreibt jetzt für die große Zeitung. Er lässt die Kommas von Quast prüfen.', 'Emil writes for the big paper now. He has Quast check the commas.'] },
  { who: 'emil', text: ['Emil hat alles aufgeschrieben. Das hier zum Beispiel.', 'Emil has written it all down. This, for example.'] },
  { who: 'bashir', text: ['Bashir: „Gut.“', 'Bashir: “Good.”'] },
  { who: 'luca', text: ['Luca war zur Abschlussfeier pünktlich. Sie begann später.', 'Luca was on time for the leavers’ party. It started late.'] },
  { who: 'gustl', when: { flag: 'gustl-scored' }, text: ['Gustl hat getroffen. In der Kantine gibt es jetzt einen Nachtisch, der so heißt wie die Minute.', 'Gustl scored. The canteen now has a pudding named after the minute.'] },
  { who: 'gustl', text: ['Gustl kennt inzwischen zweihundertzwanzig Gründe. Er schreibt ein Buch. Kapitel eins: „Wind“.', 'Gustl now knows two hundred and twenty reasons. He is writing a book. Chapter one: “Wind”.'] },
  { who: 'jupp', text: ['Jupps Route endet jetzt an der Schule. Er hat es selbst so eingetragen.', 'Jupp’s round now ends at the school. He put it down that way himself.'] },
  { who: 'wanja', when: { built: 'lights' }, text: ['Wanjas Flutlicht steht. Fast gerade. Schiffe nehmen es für den Leuchtturm.', 'Wanja’s floodlights are up. Nearly straight. Ships take them for the lighthouse.'] },
  { who: 'wanja', text: ['Wanja hat alle Teile für das Flutlicht beisammen. Es fehlt eine Schraube.', 'Wanja has all the parts for the floodlights. He’s one screw short.'] },
  { who: 'nils', when: { trust: { nils: [55, 100] } }, text: ['Nils hat den Koffer verschenkt. An einen, der gerade ausgestiegen war.', 'Nils has given the suitcase away. To somebody who had just got off.'] },
  { who: 'nils', when: { here: ['nils'] }, text: ['Nils ist noch da. Der Koffer auch. Er steht jetzt aber im Keller.', 'Nils is still here. So is the suitcase. But it is in the cellar now.'] },
  { who: 'voigt', when: { flag: 'voigt-comes' }, text: ['Leander Voigt trainiert unsere Torhüter. Berichte schreibt er keine. Er isst Brötchen.', 'Leander Voigt trains our keepers. He writes no reports. He eats rolls.'] },
  { who: 'voigt', when: { flag: 'voigt-list' }, text: ['Leander Voigt hat dir seine Liste geschickt. Fünf Jahre, jeder Schuss. Auf der letzten Seite steht: „Danke.“', 'Leander Voigt has sent you his list. Five years, every shot. On the last page it says: “Thank you.”'] },
  { who: 'voigt', text: ['Leander Voigt hält noch. An der Mole hängt ein neues Plakat. Man sieht darauf, ganz klein, eine Straßenbahn.', 'Leander Voigt is still saving shots. There is a new poster at New Pier. If you look closely, there is a tram in it.'] },
];
