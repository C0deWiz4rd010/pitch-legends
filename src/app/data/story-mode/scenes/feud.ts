import type { Scene } from '../../../core/story/scene';

/**
 * The man who left. Voigt kept goal at the last stop for two years, was often the only one at training, and went to New Pier with his own net
 * under his arm. Respect grows from what one does against him, friction from what one does to him. Both can be high at the same time; the
 * last chapters ask for them.
 */
export const FEUD: readonly Scene[] = [
  {
    id: 'feud-fence', moment: 'feud', once: true, weight: 3, when: { year: 1 }, title: ['Der Letzte auf dem Platz', 'The last man on the pitch'],
    lines: [
      ['tell', 'An der Neuen Mole duschen sie schon. Nur der Torwart sammelt noch Bälle ein. Auf seinem Spind steht kein Name. Da steht „Tor“.', 'At New Pier they are already in the showers. Only the keeper is still picking up balls. There is no name on his locker. It says “Goal”.'],
      ['voigt', 'Ihr seid von der Endstation. Man erkennt es an den Schuhen. Meine hatten auch so eine Farbe.', 'You’re from the last stop. It’s the boots. Mine used to be that colour.'],
    ],
    choices: [
      { text: ['Zwanzig Schüsse gegen ihn', 'Take twenty shots at him'], then: [{ respect: 10 }, { grow: 'hero', key: 'shooting', by: 2 }, { strength: -6 }], lines: [['voigt', 'Elf drin. Neun gehalten. Ich bin kein Wunder. Ich bin nur da.', 'Eleven in, nine saved. I’m no miracle. I just turn up.']] },
      { text: ['Ihm beim Einsammeln helfen und zusehen', 'Help him collect the balls and watch'], then: [{ tonic: 'shooting', by: 4, group: 'ATT' }, { flag: 'studied-voigt' }], lines: [['hero', 'Er schaut zuerst auf den Standfuß. Immer.', 'He looks at the standing foot first. Always.']] },
    ],
  },
  {
    id: 'feud-goat', moment: 'feud', once: true, when: { year: [1, 3] }, title: ['Der Bock', 'The billy goat'],
    lines: [
      ['onno', 'Ich habe einen Ziegenbock geliehen. Nur so. Er frisst Kunstrasen.', 'I’ve borrowed a billy goat. No reason. He eats artificial turf.'],
      ['hero', 'Warum erzählst du mir das vor dem Tor der Neuen Mole?', 'Why are you telling me this at the gates of New Pier?'],
      ['onno', 'Das ist ein Zufall mit Hörnern.', 'It is a coincidence with horns.'],
    ],
    choices: [
      { text: ['Den Bock laufen lassen', 'Let the goat go'], risk: { odds: 60, good: [{ mood: 12 }, { friction: 8 }], bad: [{ marks: -12 }, { friction: 12 }], goodLines: [['voigt', 'Wem gehört das Tier?', 'Whose animal is this?'], ['tell', 'Drei Quadratmeter. Mehr schafft er nicht. Es reicht für eine Legende.', 'Three square metres. That is all he can manage. It is enough for a legend.']], badLines: [['quast', 'Ich habe einen Anruf bekommen. Man hörte im Hintergrund eine Ziege.', 'I have had a telephone call. There was a goat in the background.']] } },
      { text: ['Den Bock zu Tammo bringen', 'Take the goat to Tammo'], then: [{ trust: 'tammo', by: 8 }, { trust: 'onno', by: 3 }], lines: [['tammo', 'Er heißt jetzt Rasenmäher.', 'His name’s Lawnmower now.']] },
    ],
  },
  {
    id: 'feud-letter', moment: 'feud', once: true, must: true, when: { year: [2, 4], seen: 'the-list' }, title: ['Anlage 3', 'Appendix 3'],
    lines: [
      ['voigt', 'Ihr sucht den Brief, durch den das Schulamt auf euch gekommen ist. Anlage 3. Der ist von mir.', 'You’re looking for the letter that put you on that list. Appendix 3. I wrote it.'],
      ['hero', 'Du wolltest, dass sie uns schließen?', 'You wanted them to close us?'],
      ['voigt', 'Ich wollte elf Mann und eine Lampe. Ich habe geschrieben, wie es war: „Training: vier Mann. Netz: meins.“ Sie haben nur die Zahl gelesen.', 'I wanted eleven men and a lamp. I wrote it down as it was: “Training: four men. Net: mine.” All they read was the number.'],
    ],
    choices: [
      { text: ['„Dann schreib noch einen.“', '“Then write another one.”'], then: [{ respect: 12 }, { mood: 2 }], lines: [['voigt', 'Dann muss ich vorbeikommen und zählen. Ich schreibe nichts, was ich nicht gezählt habe.', 'Then I’ll have to come by and count. I don’t write what I haven’t counted.']] },
      { text: ['Umdrehen und gehen', 'Turn round and leave'], then: [{ friction: 14 }, { mood: 4 }], lines: [['tell', 'Er ruft dir etwas nach. Es könnte „tut mir leid“ gewesen sein. Oder „Linie neun“.', 'He calls something after you. It may have been “I’m sorry”. Or “number nine”.']] },
    ],
  },
  {
    id: 'feud-bench', moment: 'feud', once: true, when: { respect: [25, 100] }, title: ['Dieselbe Bank', 'The same bench'],
    lines: [
      ['tell', 'Voigt sitzt an der Haltestelle Mole und isst ein Brot. Die 9 kommt, hält und fährt ohne ihn weiter.', 'Voigt sits at the New Pier stop eating a sandwich. The 9 comes, stops and goes on without him.'],
      ['voigt', 'Kommen die bei euch jetzt wirklich alle? Auch dienstags?', 'Do they really all turn up now? On Tuesdays too?'],
      ['hero', 'Auch wenn es regnet.', 'Even when it rains.'],
      ['voigt', 'Bei uns gibt es eine Anwesenheitsliste. Es fehlt nie einer. Es redet auch keiner.', 'We have a register. Nobody is ever missing. Nobody ever talks, either.'],
    ],
    choices: [
      { text: ['Ihm ein Brötchen geben', 'Give him a roll'], then: [{ respect: 12 }, { flag: 'roll-shared' }], lines: [['voigt', 'Das ist ja warm.', 'It’s warm.'], ['hero', 'Ja.', 'Yes.']] },
      { text: ['Fragen, was sie über euch aufschreiben', 'Ask what they write about you'], then: [{ tonic: 'passing', by: 3, group: 'all' }, { respect: 4 }], lines: [['voigt', 'Vier Seiten. Auf dreien steht: unvorhersehbar. Unser Trainer hat das nicht als Lob gemeint.', 'Four pages. Three of them say: unpredictable. Our coach didn’t mean it as praise.']] },
    ],
  },
  {
    id: 'feud-poster', moment: 'feud', once: true, when: { friction: [30, 100] }, title: ['Ein Plakat hängt schief', 'A poster hangs crooked'],
    lines: [
      ['tell', 'An eurer Haltestelle klebt ein Plakat der Neuen Mole. „Steigen Sie früher aus.“', 'There is a New Pier poster at your stop. “Get off earlier.”'],
      ['gustl', 'Das ist gut. Das ärgert mich.', 'That’s good. That annoys me.'],
    ],
    choices: [
      { text: ['Ein eigenes drüberkleben: „Kommen Sie weiter.“', 'Paste your own on top: “Get further.”'], then: [{ mood: 8 }, { friction: 6 }, { marks: -4 }], lines: [['quast', 'Wildes Plakatieren ist verboten. Der Kleber war aber sehr ordentlich aufgetragen.', 'Fly-posting is forbidden. The paste was, however, very neatly applied.']] },
      { text: ['Es abnehmen und Voigt zurückbringen', 'Take it down and return it to Voigt'], then: [{ friction: -10 }, { respect: 6 }], lines: [['voigt', 'Das war nicht meine Idee. Ich hätte ‚bitte‘ dazugeschrieben.', 'That wasn’t my idea. I’d have added a ‘please’.']] },
    ],
  },
  {
    id: 'feud-wager', moment: 'feud', weight: 1.2, when: { year: [1, 9] }, title: ['Eine Wette unter Brücken', 'A wager under the bridge'],
    lines: [
      ['voigt', 'Ein Schuss. Ist er drin, bekommt ihr unsere alte Ballpumpe. Halte ich ihn, grüßt du Reimers von mir. Laut.', 'One shot. If it goes in, you get our old ball pump. If I save it, you give Reimers my regards. Loudly.'],
      ['hero', 'Das ist alles?', 'Is that all?'],
      ['voigt', 'Du hast Reimers noch nie von mir reden hören.', 'You’ve never heard Reimers on the subject of me.'],
    ],
    choices: [
      { text: ['Schießen', 'Shoot'], risk: { odds: 45, good: [{ bricks: 2 }, { respect: 6 }, { mood: 4 }], bad: [{ strength: -5 }, { respect: 3 }], goodLines: [['tell', 'Flach, links, drin. Voigt holt den Ball und wischt ihn am Ärmel ab, bevor er ihn zurückgibt.', 'Low, left, in. Voigt fetches the ball and wipes it on his sleeve before he hands it back.']], badLines: [['reimers', 'Grüßen lässt er. Soso. Ihr fegt heute mal bis zur Weiche.', 'Sends his regards, does he. Well. Today you lot sweep as far as the points.']] } },
      { text: ['Ablehnen', 'Decline'], then: [{ strength: 4 }], lines: [['voigt', 'Vernünftig. Ich hätte auch nicht gegen mich geschossen. Der Boden ist furchtbar.', 'Sensible. I wouldn’t have shot either. The ground’s terrible.']] },
    ],
  },
  {
    id: 'feud-kaan-there', moment: 'feud', once: true, weight: 4, when: { year: [2, 4], gone: ['kaan'] }, title: ['Kaan in Blau', 'Kaan in blue'],
    lines: [
      ['kaan', 'Steht mir, oder?', 'Suits me, doesn’t it?'],
      ['hero', 'Nein.', 'No.'],
      ['kaan', 'Nein. Blau macht blass.', 'No. Blue washes me out.'],
      ['voigt', 'Yıldız, in die Reihe. Glaub mir, das geht schneller vorbei, wenn man mitmacht.', 'Yıldız, in line. Trust me, it’s over sooner if you join in.'],
    ],
    choices: [
      { text: ['Ihm sagen, dass der Haken frei bleibt', 'Tell him the hook stays free'], then: [{ flag: 'hook-free' }, { mood: 4 }], lines: [['kaan', 'Hört auf. Ich muss gleich in Reihe laufen.', 'Stop it. I’ve got to run in line in a minute.']] },
      { text: ['Voigt bitten, auf ihn aufzupassen', 'Ask Voigt to look after him'], then: [{ friction: -4 }, { respect: 4 }], lines: [['voigt', 'Ich setze mich beim Essen neben ihn. Mehr hat bei mir auch keiner gemacht, und das war schon einer mehr als bei euch.', 'I’ll sit next to him at lunch. Nobody did more for me here, and that was one man more than at your place.']] },
    ],
  },
  {
    id: 'feud-night', moment: 'feud', once: true, must: true, when: { year: [4, 5], respect: [45, 100] }, title: ['Mitternacht in der Schleife', 'Midnight in the loop'],
    lines: [
      ['tell', 'Halb zwölf. Im Tor ohne Netz steht jemand in Blau und geht die Linie ab.', 'Half past eleven. Somebody in blue is in the goal with no net, pacing out the line.'],
      ['voigt', 'Hier war eine Kuhle. Die hatte ich selbst ausgetreten, in zwei Jahren. Ihr habt sie zugeschüttet.', 'There used to be a dip here. I wore it in myself, it took two years. You’ve filled it in.'],
      ['hero', 'Warum kommst du nachts?', 'Why come at night?'],
      ['voigt', 'Weil es tagsüber ein Besuch wäre.', 'Because by day it would be a visit.'],
    ],
    choices: [
      { text: ['Ihm Bälle schießen, bis es hell wird', 'Shoot at him until it gets light'], then: [{ flag: 'night-in-loop' }, { respect: 20 }, { friction: -10 }, { strength: -12 }, { grow: 'hero', key: 'shooting', by: 3 }], lines: [['tell', 'Um fünf ist die Kuhle wieder da. Nicht tief. Voigt stellt sich hinein und wippt.', 'By five the dip is back. Not deep. Voigt stands in it and rocks on his heels.']] },
      { text: ['Es der Mannschaft erzählen', 'Tell the team about it'], then: [{ flag: 'told-on-voigt' }, { friction: 25 }, { respect: -20 }, { tonic: 'shooting', by: 5, group: 'ATT' }], lines: [['hinnerk', 'Das hättest du nicht erzählen müssen.', 'You didn’t have to tell us that.'], ['tell', 'Keiner lacht. Ihr wisst jetzt etwas und wünscht, ihr wüsstet es nicht.', 'Nobody laughs. Now you know something, and wish you did not.']], when: { here: ['hinnerk'] } },
      { text: ['Es der Mannschaft erzählen', 'Tell the team about it'], then: [{ flag: 'told-on-voigt' }, { friction: 25 }, { respect: -20 }, { tonic: 'shooting', by: 5, group: 'ATT' }], lines: [['tell', 'Keiner lacht. Ihr wisst jetzt etwas und wünscht, ihr wüsstet es nicht.', 'Nobody laughs. Now you know something, and wish you did not.']], when: { gone: ['hinnerk'] } },
    ],
  },
  {
    id: 'feud-told', moment: 'feud', once: true, must: true, when: { flag: 'told-on-voigt' }, title: ['Es stand nicht in der Zeitung', 'It was not in the paper'],
    lines: [
      ['voigt', 'Du hast es ihnen erzählt.', 'You told them.'],
      ['luca', 'Ich habe es nicht gedruckt. Falls das etwas ändert.', 'I didn’t print it. If that changes anything.'],
      ['voigt', 'Nein. Aber danke.', 'No. But thank you.'],
    ],
    choices: [
      { text: ['Dich entschuldigen', 'Apologise'], then: [{ friction: -12 }, { respect: 8 }, { flag: 'sorry-voigt' }], lines: [['voigt', 'Das war schwerer als ein Elfmeter, oder?', 'Harder than a penalty, wasn’t it?']] },
      { text: ['„Du hättest auch klingeln können.“', '“You could have knocked.”'], then: [{ friction: 10 }, { mood: -4 }, { grow: 'hero', key: 'physical', by: 2 }], lines: [['tell', 'Er zieht die Handschuhe an, einen nach dem anderen, und geht zurück auf den Platz.', 'He puts on his gloves, one after the other, and walks back onto the pitch.']] },
    ],
  },
  {
    id: 'feud-plan', moment: 'feud', once: true, when: { year: [2, 9], respect: [30, 100] }, title: ['Wie man zu elft verteidigt', 'How eleven men defend'],
    lines: [
      ['voigt', 'Ihr rennt alle zum Ball. Das sieht von hinten aus wie Schlussverkauf.', 'You all run to the ball. From where I stand it looks like the sales.'],
      ['voigt', 'Zwei Reihen. Nicht schieben, rutschen. Und einer redet.', 'Two lines. Don’t push up, slide. And one man does the talking.'],
      ['bashir', 'Ich nicht.', 'Not me.'],
    ],
    choices: [
      { text: ['Den Riegel lernen', 'Learn the low block'], then: [{ plan: 'low-block' }, { respect: 5 }], lines: [['voigt', 'Wenn ihr damit gegen uns spielt, geht das Spiel null zu null aus und keiner kommt mehr.', 'If you use that against us it’ll finish nil-nil and nobody will ever come again.']] },
      { text: ['Ihm zeigen, wie ihr kontert', 'Show him how you counter'], then: [{ grow: 'ATT', key: 'pace', by: 2 }, { respect: 7 }], lines: [['voigt', 'Das war Absicht? Ich dachte, ihr flieht.', 'That was on purpose? I thought you were fleeing.']] },
    ],
  },
  {
    id: 'feud-report', moment: 'feud', weight: 0.9, when: { year: [1, 5] }, title: ['Ausgemustert', 'Obsolete'],
    lines: [
      ['tell', 'Hinter der Neuen Mole stehen Kisten. „Ausgemustert“, steht darauf. Drin liegen Bälle, mit denen ihr ein Jahr lang glücklich wärt.', 'Behind New Pier there are crates marked “Obsolete”. Inside are balls that would keep you happy for a year.'],
      ['voigt', 'Die holt morgen die Müllabfuhr. Ich stehe hier nur zufällig und schaue in die andere Richtung.', 'The bin men come tomorrow. I just happen to be standing here looking the other way.'],
    ],
    choices: [
      { text: ['Danke sagen und tragen', 'Say thank you and carry them'], then: [{ grow: 'all', key: 'passing', by: 1 }, { respect: 5 }, { strength: -5 }], lines: [['tell', 'An der Ecke dreht ihr euch um. Er schaut noch immer in die andere Richtung. Sehr gründlich.', 'At the corner you look back. He is still looking the other way. Very thoroughly.']] },
      { text: ['Stehen lassen. Ihr nehmt nichts geschenkt.', 'Leave them. You don’t take charity.'], then: [{ friction: 5 }, { mood: 5 }], lines: [['tammo', 'Stolz rollt schlecht.', 'Pride doesn’t roll well.']] },
    ],
  },
  {
    id: 'feud-last', moment: 'feud', once: true, must: true, when: { year: 5, respect: [60, 100], flag: 'night-in-loop', no: 'voigt-letter' }, title: ['Ein Sack über der Schulter', 'A sack over his shoulder'],
    lines: [
      ['tell', 'Voigt steigt aus der 9. Bei Tag. Er hat einen Sack dabei, der nach Keller riecht.', 'Voigt gets off the 9. In daylight. He is carrying a sack that smells of cellar.'],
      ['voigt', 'Ich habe es jeden Sommer geflickt. Ich wusste nicht, wofür.', 'I’ve mended it every summer. I didn’t know what for.'],
      ['arne', 'Das ist ja ein Netz.', 'That’s a net.'],
      ['reimers', 'Die Haken sind noch dran. Ich habe sie jedes Jahr geölt.', 'The hooks are still there. I’ve oiled them every year.'],
      ['tell', 'Sie hängen es zu zweit auf. Keiner von beiden sagt, dass es schief ist.', 'The two of them hang it together. Neither says that it is crooked.'],
    ],
    then: [{ flag: 'voigt-comes' }, { respect: 10 }, { mood: 8 }, { grow: 'GK', key: 'goalkeeping', by: 2 }],
  },
  {
    id: 'feud-cold', moment: 'feud', once: true, must: true, when: { year: 5, friction: [50, 100], no: 'voigt-comes' }, title: ['Ein zweiter Brief', 'A second letter'],
    lines: [
      ['voigt', 'Ich war dreimal bei euch am Zaun. Ich habe gezählt. Ich habe dem Schulamt geschrieben.', 'I’ve been at your fence three times. I counted. I’ve written to the education office.'],
      ['hero', 'Was?', 'Saying what?'],
      ['voigt', '„Training: alle. Netz: immer noch keins.“ Das ist die Wahrheit. Mögen muss ich euch dafür nicht.', '“Training: everyone. Net: still none.” That’s the truth. I don’t have to like you for it.'],
    ],
    then: [{ flag: 'voigt-letter' }, { friction: -15 }, { respect: 10 }],
  },
  {
    id: 'feud-endless', moment: 'feud', rest: 30, when: { endless: true }, title: ['Der Neue im blauen Tor', 'The new man in the blue goal'],
    lines: [
      ['tell', 'An der Neuen Mole steht ein anderer im Tor. Auf seinem Spind steht wieder nur „Tor“. Darunter, mit Kreide: „Malte“.', 'There is another man in the New Pier goal. His locker again just says “Goal”. Below it, in chalk: “Malte”.'],
      ['voigt', 'Das war ich. Hat zwei Minuten gedauert. Bei mir kam in acht Jahren keiner drauf.', 'I did that. It took two minutes. In eight years it didn’t occur to anybody.'],
    ],
    choices: [
      { text: ['Dem Neuen ein paar Bälle schießen', 'Hit a few balls at the new man'], then: [{ grow: 'hero', key: 'shooting', by: 1 }, { respect: 4 }], lines: [['voigt', 'Nicht zu freundlich. Er soll es lernen.', 'Not too kindly. He has to learn.']] },
      { text: ['Mit Voigt auf der Bank sitzen', 'Sit on the bench with Voigt'], then: [{ mood: 5 }, { strength: 6 }], lines: [['tell', 'Ihr schaut euch ein ganzes Training an. Einmal steht er auf, macht einen Schritt nach links und setzt sich wieder.', 'You watch a whole session. Once he stands up, takes a step to the left and sits down again.']] },
    ],
  },
];
