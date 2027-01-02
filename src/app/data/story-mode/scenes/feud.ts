import type { Scene } from '../../../core/story/scene';

/**
 * The rival. Respect grows from what one does against him, friction from what one does to him. Both can be high at the same time;
 * the last chapters ask for them.
 */
export const FEUD: readonly Scene[] = [
  {
    id: 'feud-fence', moment: 'feud', once: true, weight: 3, when: { year: 1 }, title: ['Am Zaun der Neuen Mole', 'At the New Pier fence'],
    lines: [
      ['tell', 'Voigt trainiert allein. Eine Maschine schießt, er hält. Die Maschine hat keine Lust mehr, man hört es.', 'Voigt trains alone. A machine shoots, he saves. The machine has had enough, you can hear it.'],
      ['voigt', 'Du kannst reinkommen oder rausgehen. Auf dem Zaun sitzen ist verboten.', 'You can come in or go away. Sitting on the fence is not allowed.'],
    ],
    choices: [
      { text: ['Zwanzig Schüsse gegen ihn', 'Take twenty shots at him'], then: [{ respect: 10 }, { grow: 'hero', key: 'shooting', by: 2 }, { strength: -6 }], lines: [['voigt', 'Zwei. Von zwanzig. Komm wieder, wenn es drei sind.', 'Two. Out of twenty. Come back when it’s three.']] },
      { text: ['Ihm nur zusehen und lernen', 'Just watch him and learn'], then: [{ tonic: 'shooting', by: 4, group: 'ATT' }, { flag: 'studied-voigt' }], lines: [['hero', 'Er schaut zuerst auf den Standfuß. Immer.', 'He looks at the standing foot first. Always.']] },
    ],
  },
  {
    id: 'feud-goat', moment: 'feud', once: true, when: { year: [1, 3] }, title: ['Die Ziege', 'The goat'],
    lines: [
      ['wanja', 'Ich habe eine Ziege geliehen. Nur so. Sie frisst Kunstrasen.', 'I’ve borrowed a goat. No reason. It eats artificial turf.'],
      ['hero', 'Warum erzählst du mir das vor dem Tor der Neuen Mole?', 'Why are you telling me this at the gates of New Pier?'],
      ['wanja', 'Das ist ein Zufall mit Hörnern.', 'It is a coincidence with horns.'],
    ],
    choices: [
      { text: ['Die Ziege laufen lassen', 'Let the goat go'], risk: { odds: 60, good: [{ mood: 12 }, { friction: 8 }], bad: [{ marks: -12 }, { friction: 12 }], goodLines: [['voigt', 'Wem gehört das Tier?', 'Whose animal is this?'], ['tell', 'Drei Quadratmeter. Mehr schafft sie nicht. Es reicht für eine Legende.', 'Three square metres. That is all it can manage. It is enough for a legend.']], badLines: [['quast', 'Ich habe einen Anruf bekommen. Man hörte im Hintergrund eine Ziege.', 'I have had a telephone call. There was a goat in the background.']] } },
      { text: ['Die Ziege zu Tadek bringen', 'Take the goat to Tadek'], then: [{ trust: 'tadek', by: 8 }, { trust: 'wanja', by: 3 }], lines: [['tadek', 'Sie heißt jetzt Rasenmäher.', 'His name is Lawnmower now.']] },
    ],
  },
  {
    id: 'feud-bench', moment: 'feud', once: true, when: { respect: [25, 100] }, title: ['Dieselbe Bank', 'The same bench'],
    lines: [
      ['tell', 'Voigt sitzt an der Haltestelle Mole und isst ein Brot. Er sieht beim Kauen aus wie jeder andere.', 'Voigt sits at the New Pier stop eating a sandwich. Chewing, he looks like anybody else.'],
      ['voigt', 'Wie ist das bei euch? Wenn ihr verliert?', 'What’s it like with you lot? When you lose?'],
      ['hero', 'Laut. Dann gibt es Brötchen.', 'Loud. Then there are rolls.'],
      ['voigt', 'Bei uns gibt es einen Bericht.', 'We get a report.'],
    ],
    choices: [
      { text: ['Ihm ein Brötchen geben', 'Give him a roll'], then: [{ respect: 12 }, { flag: 'roll-shared' }], lines: [['voigt', 'Das ist ja warm.', 'It’s warm.'], ['hero', 'Ja.', 'Yes.']] },
      { text: ['Nach dem Bericht fragen', 'Ask about the report'], then: [{ tonic: 'passing', by: 3, group: 'all' }, { respect: 4 }], lines: [['voigt', 'Vier Seiten über euch. Auf dreien steht: unvorhersehbar. Das war nicht als Lob gemeint.', 'Four pages on you. Three of them say: unpredictable. It wasn’t meant as praise.']] },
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
      { text: ['Es abnehmen und Voigt zurückbringen', 'Take it down and return it to Voigt'], then: [{ friction: -10 }, { respect: 6 }], lines: [['voigt', 'Das war nicht meine Idee. Ich hätte das Komma weggelassen.', 'That wasn’t my idea. I’d have put it more politely.']] },
    ],
  },
  {
    id: 'feud-wager', moment: 'feud', weight: 1.2, when: { year: [1, 9] }, title: ['Eine Wette unter Brücken', 'A wager under the bridge'],
    lines: [
      ['voigt', 'Ein Schuss. Wenn er sitzt, bekommt ihr unsere Ballpumpe. Wenn nicht, schreibst du unseren Torhütern einen Aufsatz.', 'One shot. If it goes in, you get our ball pump. If not, you write our keepers an essay.'],
      ['hero', 'Worüber?', 'About what?'],
      ['voigt', 'Demut.', 'Humility.'],
    ],
    choices: [
      { text: ['Schießen', 'Shoot'], risk: { odds: 45, good: [{ bricks: 2 }, { respect: 6 }, { mood: 4 }], bad: [{ marks: -6 }, { respect: 3 }], goodLines: [['tell', 'Flach, links, drin. Voigt schaut auf seine Handschuhe, als hätten sie gekündigt.', 'Low, left, in. Voigt looks at his gloves as if they had handed in their notice.']], badLines: [['voigt', 'Zwei Seiten. Mit Rand.', 'Two pages. With margins.']] } },
      { text: ['Ablehnen', 'Decline'], then: [{ strength: 4 }], lines: [['voigt', 'Vernünftig. Langweilig, aber vernünftig.', 'Sensible. Dull, but sensible.']] },
    ],
  },
  {
    id: 'feud-kaan-there', moment: 'feud', once: true, weight: 4, when: { year: [2, 4], gone: ['kaan'] }, title: ['Kaan in Blau', 'Kaan in blue'],
    lines: [
      ['kaan', 'Steht mir, oder?', 'Suits me, doesn’t it?'],
      ['hero', 'Nein.', 'No.'],
      ['kaan', 'Nein. Blau macht blass.', 'No. Blue washes me out.'],
      ['voigt', 'Yıldız. Wir laufen hier in Reihe.', 'Yıldız. We run in line here.'],
    ],
    choices: [
      { text: ['Ihm sagen, dass der Haken frei bleibt', 'Tell him the hook stays free'], then: [{ flag: 'hook-free' }, { mood: 4 }], lines: [['kaan', 'Hört auf. Ich muss gleich in Reihe laufen.', 'Stop it. I’ve got to run in line in a minute.']] },
      { text: ['Ihm viel Glück wünschen, aber nicht gegen euch', 'Wish him luck, though not against you'], then: [{ friction: -4 }, { respect: 4 }], lines: [['voigt', 'Das war anständig.', 'That was decent.']] },
    ],
  },
  {
    id: 'feud-night', moment: 'feud', once: true, must: true, when: { year: [3, 5], respect: [45, 100] }, title: ['Mitternacht in der Schleife', 'Midnight in the loop'],
    lines: [
      ['tell', 'Halb zwölf. Im Tor ohne Netz steht jemand in Blau.', 'Half past eleven. Somebody in blue is standing in the goal with no net.'],
      ['voigt', 'Hier schaut keiner zu. Ich wollte wissen, wie das ist.', 'Nobody’s watching here. I wanted to know what that’s like.'],
      ['voigt', 'Ich greife seit März daneben. Im Training. Ich zähle mit, sonst merkt es keiner. Noch.', 'I’ve been missing them since March. In training. I keep count; nobody else has noticed. Yet.'],
    ],
    choices: [
      { text: ['Ihm Bälle schießen, bis es hell wird', 'Shoot at him until it gets light'], then: [{ flag: 'night-in-loop' }, { respect: 20 }, { friction: -10 }, { strength: -12 }, { grow: 'hero', key: 'shooting', by: 3 }], lines: [['voigt', 'Der letzte war drin.', 'That last one went in.'], ['hero', 'Die letzten vier.', 'The last four.'], ['voigt', 'Gut. Dann lag es nicht an mir.', 'Good. Then it wasn’t me.']] },
      { text: ['Es der Mannschaft erzählen', 'Tell the team about it'], then: [{ flag: 'told-on-voigt' }, { friction: 25 }, { respect: -20 }, { tonic: 'shooting', by: 5, group: 'ATT' }], lines: [['hinnerk', 'Das hättest du nicht erzählen müssen.', 'You didn’t have to tell us that.'], ['tell', 'Keiner lacht. Ihr wisst jetzt etwas und wünscht, ihr wüsstet es nicht.', 'Nobody laughs. Now you know something, and wish you did not.']], when: { here: ['hinnerk'] } },
      { text: ['Es der Mannschaft erzählen', 'Tell the team about it'], then: [{ flag: 'told-on-voigt' }, { friction: 25 }, { respect: -20 }, { tonic: 'shooting', by: 5, group: 'ATT' }], lines: [['tell', 'Keiner lacht. Ihr wisst jetzt etwas und wünscht, ihr wüsstet es nicht.', 'Nobody laughs. Now you know something, and wish you did not.']], when: { gone: ['hinnerk'] } },
    ],
  },
  {
    id: 'feud-told', moment: 'feud', once: true, must: true, when: { flag: 'told-on-voigt' }, title: ['Es stand nicht in der Zeitung', 'It was not in the paper'],
    lines: [
      ['voigt', 'Du hast es ihnen erzählt.', 'You told them.'],
      ['emil', 'Ich habe es nicht gedruckt. Falls das etwas ändert.', 'I didn’t print it. If that changes anything.'],
      ['voigt', 'Nein. Aber danke.', 'No. But thank you.'],
    ],
    choices: [
      { text: ['Dich entschuldigen', 'Apologise'], then: [{ friction: -12 }, { respect: 8 }, { flag: 'sorry-voigt' }], lines: [['voigt', 'Das war schwerer als ein Elfmeter, oder?', 'Harder than a penalty, wasn’t it?']] },
      { text: ['„Im Spiel schaut eben jeder hin.“', '“In a match, everyone’s watching.”'], then: [{ friction: 10 }, { mood: -4 }, { grow: 'hero', key: 'physical', by: 2 }], lines: [['voigt', 'Dann schau gut hin.', 'Then watch closely.']] },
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
    id: 'feud-report', moment: 'feud', weight: 0.9, title: ['Der Zeugwart der Neuen Mole', 'The New Pier kit man'],
    lines: [
      ['tell', 'Hinter der Neuen Mole stehen Kisten. „Ausgemustert“, steht darauf. Drin liegen Bälle, mit denen ihr ein Jahr lang glücklich wärt.', 'Behind New Pier there are crates marked “Obsolete”. Inside are balls that would keep you happy for a year.'],
      ['voigt', 'Die holt morgen die Müllabfuhr. Ich stehe hier nur zufällig und schaue in die andere Richtung.', 'The bin men come tomorrow. I just happen to be standing here looking the other way.'],
    ],
    choices: [
      { text: ['Danke sagen und tragen', 'Say thank you and carry them'], then: [{ grow: 'all', key: 'passing', by: 1 }, { respect: 5 }, { strength: -5 }], lines: [['voigt', 'Wofür? Ich habe nichts gesehen.', 'What for? I saw nothing.']] },
      { text: ['Stehen lassen. Ihr nehmt nichts geschenkt.', 'Leave them. You don’t take charity.'], then: [{ friction: 5 }, { mood: 5 }], lines: [['tadek', 'Stolz rollt schlecht.', 'Pride doesn’t roll well.']] },
    ],
  },
  {
    id: 'feud-last', moment: 'feud', once: true, must: true, when: { year: 5, respect: [60, 100], flag: 'night-in-loop' }, title: ['Noch ein Spind', 'One more locker'],
    lines: [
      ['voigt', 'Ich bin im Sommer fertig. Danach will ich Torhüter ausbilden. An einer Schule, wo es keinen Bericht gibt.', 'I finish this summer. After that I want to train keepers. At a school with no reports.'],
      ['hero', 'Davon gibt es genau eine.', 'There’s exactly one of those.'],
      ['voigt', 'Ich weiß. Ich habe schon einmal geschaut, wie lange die Bahn braucht. Ich bin wach geblieben.', 'I know. I checked how long the tram takes. I stayed awake.'],
    ],
    then: [{ flag: 'voigt-comes' }, { respect: 10 }, { mood: 6 }],
  },
  {
    id: 'feud-cold', moment: 'feud', once: true, must: true, when: { year: 5, friction: [50, 100] }, title: ['Ohne Handschlag', 'No handshake'],
    lines: [
      ['voigt', 'Fünf Jahre. Ich habe jeden Schuss von dir auf einer Liste.', 'Five years. I’ve got every shot of yours on a list.'],
      ['hero', 'Und?', 'And?'],
      ['voigt', 'Es war meine schönste Liste. Das sage ich einmal.', 'It was my favourite list. I’ll say that once.'],
    ],
    then: [{ flag: 'voigt-list' }, { friction: -15 }, { respect: 10 }],
  },
  {
    id: 'feud-endless', moment: 'feud', rest: 30, when: { endless: true }, title: ['Der Neue im blauen Tor', 'The new man in the blue goal'],
    lines: [
      ['tell', 'An der Neuen Mole steht jetzt einer im Tor, der Voigts alte Handschuhe trägt. Zwei Nummern zu groß.', 'There is somebody in the New Pier goal wearing Voigt’s old gloves. Two sizes too big.'],
      ['voigt', 'Er hält die Hälfte. Ich sage ihm, es war bei mir genauso. Das stimmt nicht.', 'He saves about half. I tell him it was the same with me. It wasn’t.'],
    ],
    choices: [
      { text: ['Dem Neuen ein paar Bälle schießen', 'Hit a few balls at the new man'], then: [{ grow: 'hero', key: 'shooting', by: 1 }, { respect: 4 }], lines: [['voigt', 'Nicht zu freundlich. Er soll es lernen.', 'Not too kindly. He has to learn.']] },
      { text: ['Mit Voigt auf der Bank sitzen', 'Sit on the bench with Voigt'], then: [{ mood: 5 }, { strength: 6 }], lines: [['voigt', 'Auf der Bank ist es lauter, als ich dachte.', 'It’s louder on the bench than I thought.']] },
    ],
  },
];
