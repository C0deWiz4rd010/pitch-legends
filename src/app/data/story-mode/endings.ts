import type { When, Line } from '../../core/story/scene';
import type { PersonId } from './people';
import type { Pair } from './school-words';

export interface Ending { id: string; title: Pair; /** What it takes, for the list of endings. */ hint: Pair; lines: readonly Line[]; /** First line when there is not a single cup. */ bare?: Line }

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
      ['tell', 'Keiner geht nach Hause. Irgendwann macht Quast das Licht aus. Dann setzt er sich dazu.', 'Nobody goes home. At some point Quast turns off the lights. Then he sits down with them.'],
    ],
  },
  {
    id: 'size-smaller', title: ['Eine Nummer kleiner', 'One size smaller'], hint: ['Den letzten Sommerpokal gewinnen, aber nicht den des ganzen Landes', 'Win the last summer cup, but not the one for the whole country'],
    lines: [
      ['tell', 'Es ist nicht der große Pokal. Man sieht es daran, dass er in einen Rucksack passt.', 'It is not the big cup. You can tell because it fits into a rucksack.'],
      ['quast', 'Das Schulamt fragt, ob mit uns weiterhin zu rechnen sei. Ich habe geschrieben: ja. Ohne Anlage.', 'The education office asks whether they should continue to reckon with us. I have written: yes. No enclosures.'],
      ['reimers', 'Der große passt gar nicht in den Schrank. Ich habe nachgemessen. Vor fünf Jahren.', 'The big one wouldn’t fit the cabinet anyway. I measured it. Five years ago.'],
      ['tell', 'Onno schraubt den Pokal in der 9 auf einen Sitz, erste Reihe, Fenster. Eine Schraube bleibt übrig. Keiner sagt etwas.', 'Onno screws the cup to a seat on the 9, front row, window. There is one screw left over. Nobody says anything.'],
    ],
  },
  {
    id: 'always-there', title: ['Immer da gewesen', 'Always turned up'], hint: ['Fünf Jahre lang kein einziges Turnierspiel gewinnen und trotzdem zu jedem hingehen', 'Not win a single tournament match in five years, and still turn up for all of them'],
    lines: [
      ['tell', '{games} Spiele im Turnier, kein Sieg. Quast hat jedes in ein Heft eingetragen, in die Spalte „teilgenommen“. Das Heft ist voll.', '{games} tournament matches, not one win. Quast has entered every one of them in a book, in the column “took part”. The book is full.'],
      ['quast', 'Der Herr vom Schulamt kam, um uns zu schließen. Er blieb zum Training. Er fragte, ob links noch etwas frei sei.', 'The gentleman from the education office came to close us. He stayed for training. He asked whether there was anything free on the left.'],
      ['gustl', 'Gewinnen macht man einmal. Hingehen muss man jedes Mal.', 'Winning you do once. Turning up you have to do every time.'],
      ['tell', 'Im Schrank hängt eine Liste mit allen Namen. Dahinter steht bei jedem dasselbe: „da gewesen“.', 'In the cabinet hangs a list with everybody’s name. Beside every one of them it says the same: “was there”.'],
    ],
  },
  {
    id: 'long-way', title: ['Der lange Weg', 'The long way'], hint: ['Nicht ganz oben, aber mit Leuten, die einander trauen', 'Not at the top, but with men who trust each other'],
    bare: ['tell', 'Kein großes Finale. Ein Schrank, frisch gestrichen. Auf dem unteren Brett steht Gustls Suppentopf, damit er bewohnt aussieht.', 'No great final. A cabinet, freshly painted. Gustl’s soup pot stands on the bottom shelf to make it look lived in.'],
    lines: [
      ['tell', 'Kein großes Finale. Aber ein Schrank mit etwas drin, frisch gestrichen.', 'No great final. But a cabinet with something in it, freshly painted.'],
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
      ['jupp', '„Anbei: ein Glas Senf, eine Karte, ein Ziegel. Der Ziegel ist von Onno. Wir wissen auch nicht.“', '“Enclosed: a jar of mustard, a card, a brick. The brick is from Onno. We don’t know either.”'],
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
  { who: 'kaan', when: { gone: ['kaan'] }, text: ['Kaan dekoriert die Glasfront der Neuen Mole. In jedem Fenster steht, ganz links, eine kleine Straßenbahn.', 'Kaan dresses the glass front at New Pier. On the far left of every window there is a small tram.'] },
  { who: 'kaan', text: ['Kaan hat der Schule ein Schaufenster gebaut. Drin stehen elf Paar Schuhe. Seine sind beleuchtet.', 'Kaan has built the school a shop window. There are eleven pairs of boots in it. His are lit.'] },
  { who: 'ole', when: { no: 'brothers-talk' }, text: ['Ole und Arne haben eine Firma gegründet. Auf dem Wagen steht „Petersen“. Es steht nicht da, welcher.', 'Ole and Arne have started a firm. The van says “Petersen”. It doesn’t say which one.'] },
  { who: 'ole', text: ['Ole und Arne reden miteinander. Meistens gleichzeitig. Die Leiter steht in der Kabine.', 'Ole and Arne are talking. Mostly at the same time. The ladder stands in the changing room.'] },
  { who: 'momo', when: { gone: ['momo'] }, text: ['Momo bäckt in der Oberstadt. Samstags geht ein Paket in die falsche Richtung der Linie.', 'Momo bakes uptown. On Saturdays a parcel goes the wrong way down the line.'] },
  { who: 'momo', when: { flag: 'bakery-here' }, text: ['Momos Ofen steht vorn. Die 9 hält seitdem eine Minute länger. Offiziell wegen der Weiche.', 'Momo’s oven is in front. Since then the 9 has stopped a minute longer. Officially because of the points.'] },
  { who: 'momo', text: ['Momo sucht noch einen Laden. Er schläft jetzt immerhin im Sitzen.', 'Momo is still looking for a shop. At least he sleeps sitting down now.'] },
  { who: 'tammo', when: { flag: 'kept:tammo-rest' }, text: ['Tammos Rasen ist grün. Er hat ein Schild: „Betreten erwünscht.“', 'Tammo’s grass is green. It has a sign: “Please walk on the grass.”'] },
  { who: 'tammo', text: ['Tammo hat den Rasen fast. Es fehlen noch die Mitte und die Seiten.', 'Tammo has nearly got his lawn. Only the middle and the sides are missing.'] },
  { who: 'luca', when: { flag: 'printed' }, text: ['Luca schreibt jetzt für die große Zeitung. Er lässt die Kommas von Quast prüfen.', 'Luca writes for the big paper now. He has Quast check the commas.'] },
  { who: 'luca', text: ['Luca hat alles aufgeschrieben. Das hier zum Beispiel.', 'Luca has written it all down. This, for example.'] },
  { who: 'bashir', text: ['Bashir liest noch immer nachts die Wasserstände. Nach „Endstation“ macht er jetzt eine kleine Pause.', 'Bashir still reads the water levels at night. After “Last Stop” he now leaves a little pause.'] },
  { who: 'emil', text: ['Emil war zur Abschlussfeier pünktlich. Sie begann später.', 'Emil was on time for the leavers’ party. It started late.'] },
  { who: 'gustl', when: { flag: 'gustl-scored' }, text: ['Gustl hat getroffen. In der Kantine gibt es jetzt einen Nachtisch, der so heißt wie die Minute.', 'Gustl scored. The canteen now has a pudding named after the minute.'] },
  { who: 'gustl', text: ['Gustl kennt inzwischen zweihundertzwanzig Gründe. Er schreibt ein Buch. Kapitel eins: „Wind“.', 'Gustl now knows two hundred and twenty reasons. He is writing a book. Chapter one: “Wind”.'] },
  { who: 'jupp', text: ['Jupps Route endet jetzt an der Schule. Er hat es selbst so eingetragen.', 'Jupp’s round now ends at the school. He put it down that way himself.'] },
  { who: 'onno', when: { built: 'lights' }, text: ['Onnos Flutlicht steht. Fast gerade. Schiffe nehmen es für den Leuchtturm.', 'Onno’s floodlights are up. Nearly straight. Ships take them for the lighthouse.'] },
  { who: 'onno', text: ['Onno hat alle Teile für das Flutlicht beisammen. Es fehlt eine Schraube.', 'Onno has all the parts for the floodlights. He’s one screw short.'] },
  { who: 'nils', when: { trust: { nils: [55, 100] } }, text: ['Nils hat den Koffer verschenkt. An einen, der gerade ausgestiegen war.', 'Nils has given the suitcase away. To somebody who had just got off.'] },
  { who: 'nils', when: { here: ['nils'] }, text: ['Nils ist noch da. Der Koffer auch. Er steht jetzt aber im Keller.', 'Nils is still here. So is the suitcase. But it is in the cellar now.'] },
  { who: 'voigt', when: { flag: 'voigt-comes' }, text: ['Leander Voigt trainiert jetzt unsere Torhüter. Dienstags. Das Netz hängt noch, und es kommen alle.', 'Leander Voigt trains our keepers now. On Tuesdays. The net is still up, and everybody comes.'] },
  { who: 'voigt', when: { flag: 'voigt-letter' }, text: ['Voigts zweiter Brief hängt im Schulamt. Hinter „Netz“ hat jemand ein Fragezeichen gemacht. Im Herbst kam ein Paket ohne Absender.', 'Voigt’s second letter hangs in the education office. Somebody put a question mark after “Net”. In autumn a parcel came, no sender.'] },
  { who: 'voigt', text: ['Leander Voigt hat an der Mole aufgehört. Auf seinem Spind steht jetzt ein Name. Er hat ihn am letzten Tag selbst hingeschrieben.', 'Leander Voigt has stopped at New Pier. There is a name on his locker now. He wrote it there himself on his last day.'] },
];
