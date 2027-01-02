import type { Scene } from '../../../core/story/scene';

/** The written story, years one and two. `hero` speaks for the player; `tell` is what anybody standing there would see. */
export const STORY_EARLY: readonly Scene[] = [
  // --- Year one: Wrong Stop ---
  {
    id: 'wrong-stop', moment: 'yearStart', must: true, once: true, when: { year: 1 }, title: ['Falsch ausgestiegen', 'Wrong stop'],
    lines: [
      ['tell', 'Linie 9. Der Wagen steht. Draußen eine Wendeschleife, mittendrin ein Tor ohne Netz.', 'The number 9. The tram has stopped. Outside there is a turning loop with a goal in the middle and no net in it.'],
      ['piet', 'Endstation. Sie müssten dann mal aufwachen.', 'Last stop. You’d have to wake up at some point.'],
      ['hero', 'Ist das die Neue Mole?', 'Is this New Pier?'],
      ['piet', 'Die Neue Mole war vor elf Haltestellen. Da haben Sie gelächelt.', 'New Pier was eleven stops ago. You were smiling.'],
      ['hero', 'Um zwölf ist Anmeldeschluss.', 'Enrolment closes at noon.'],
      ['piet', 'Jetzt ist es zehn vor. Da drüben steht einer mit Besen. Der hat einen Stempel.', 'It’s ten to. There’s a man with a broom over there. He’s got a stamp.'],
    ],
    then: [{ scene: 'the-stamp' }],
  },
  {
    id: 'the-stamp', moment: 'call', title: ['Der Stempel', 'The stamp'],
    lines: [
      ['reimers', 'Oberstufe, Berufsklasse oder Abendklasse?', 'Upper year, trade class or evening class?'],
      ['hero', 'Ich wollte eigentlich auf die …', 'I actually wanted to go to …'],
      ['reimers', 'Das wollten alle. Achtzehn?', 'So did everyone. Eighteen?'],
      ['hero', 'Neunzehn.', 'Nineteen.'],
      ['reimers', 'Gut. Unter achtzehn nehmen wir nicht, über sechzig nur mit Attest. Spielst du Fußball?', 'Good. We take nobody under eighteen, and over sixty only with a doctor’s note. Play football?'],
      ['hero', 'Ja.', 'Yes.'],
      ['reimers', 'Das hat hier noch keiner so schnell gesagt.', 'Nobody has ever said that so quickly here.'],
    ],
    choices: [
      { text: ['Stempeln. Aber nur für ein Jahr.', 'Stamp it. But only for a year.'], then: [{ flag: 'one-year' }, { marks: 5 }], lines: [['reimers', 'Ein Jahr. Das sagt Hinnerk auch immer. Hinnerk ist sechsundvierzig.', 'One year. That’s what Hinnerk always says. Hinnerk is forty-six.']] },
      { text: ['Stempeln. Wo ist der Ball?', 'Stamp it. Where’s the ball?'], then: [{ flag: 'ball-first' }, { mood: 5 }], lines: [['reimers', 'Im Tor. Seit Juni. Keiner wollte derjenige sein, der ihn holt.', 'In the goal. Since June. Nobody wanted to be the one to fetch it.']] },
    ],
  },
  {
    id: 'first-training', moment: 'partStart', must: true, once: true, when: { year: 1, part: 'autumn', here: ['hinnerk', 'kaan'] }, title: ['Fünfzehn Mann und eine Uhr', 'Fifteen men and a clock'],
    lines: [
      ['tell', 'Der Platz liegt in der Schleife. Alle sieben Minuten fährt eine Bahn um ihn herum.', 'The pitch lies inside the loop. Every seven minutes a tram drives round it.'],
      ['hinnerk', 'Ich bin der Kapitän. Hat keiner gewählt. Ich war zuerst da.', 'I’m the captain. Nobody voted. I was here first.'],
      ['kaan', 'Ich spiele links. Ich mache das allein, ihr könnt zuschauen.', 'I play on the left. I do it on my own, you’re free to watch.'],
      ['ole', 'Sag dem Langen da, er steht im Weg.', 'Tell the tall one he’s in the way.'],
      ['arne', 'Sag dem Kurzen, ich stehe hier seit dem Frühjahr.', 'Tell the short one I’ve been standing here since spring.'],
      ['hero', 'Ihr seht gleich aus.', 'You two look the same.'],
      ['bashir', 'Falsch.', 'Wrong.'],
      ['hinnerk', 'Wir haben noch nie ein Turnier gewonnen. Ich will eins. Ein kleines reicht.', 'We have never won a tournament. I want one. A small one will do.'],
    ],
    choices: [
      { text: ['„Dieses Jahr. Versprochen.“', '“This year. Promise.”'], then: [{ promise: 'hinnerk-cup', to: 'hinnerk' }, { trust: 'hinnerk', by: 6 }], lines: [['hinnerk', 'Das hat noch keiner gesagt. Und die anderen waren nüchtern.', 'Nobody has ever said that. And the others were sober.']] },
      { text: ['„Erst mal ein Spiel.“', '“Let’s win one match first.”'], then: [{ grow: 'MID', key: 'stamina', by: 1 }, { trust: 'bashir', by: 4 }], lines: [['bashir', 'Vernünftig.', 'Sensible.']] },
    ],
  },
  {
    id: 'the-gate', moment: 'beforeCup', must: true, once: true, when: { year: 1, part: 'autumn' }, title: ['Am falschen Tor', 'At the wrong gate'],
    lines: [
      ['tell', 'Das Turnier wird an der Neuen Mole ausgelost. Glas, Beton, ein Springbrunnen mit Vereinslogo.', 'The draw takes place at New Pier. Glass, concrete, a fountain with the college crest in it.'],
      ['voigt', 'Du bist Brandt. Oder wie auch immer du dich schreibst. Auf deinem Spind stand ein Name, und dann kam keiner.', 'You’re the one with the locker. It had a name on it, and then nobody came.'],
      ['hero', 'Ich bin in der Bahn eingeschlafen.', 'I fell asleep on the tram.'],
      ['voigt', 'Ich halte seit vier Jahren jeden Ball, der hier ankommt. Man muss nur wach sein.', 'For four years I’ve saved every ball that came my way. You only have to be awake.'],
      ['piet', 'Meiner fährt in sechs Minuten. Ich will nicht drängen.', 'Mine leaves in six minutes. No pressure.'],
    ],
    choices: [
      { text: ['Hand geben. „Dann sehen wir uns am Ball.“', 'Shake hands. “See you at the ball, then.”'], then: [{ respect: 8 }], lines: [['voigt', 'Kalte Hände. Gut. Warme hat man, wenn man nicht gehalten hat.', 'Cold hands. Good. Warm hands mean you haven’t saved anything.']] },
      { text: ['„Jeden Ball. Bis jetzt.“', '“Every ball. So far.”'], then: [{ friction: 10 }, { mood: 4 }], lines: [['voigt', 'Bis jetzt. Das schreibe ich mir auf.', 'So far. I’ll write that down.'], ['emil', 'Ich auch.', 'So will I.']] },
    ],
  },
  {
    id: 'hall-winter', moment: 'partStart', must: true, once: true, when: { year: 1, part: 'winter' }, title: ['Fünf reichen', 'Five will do'],
    lines: [
      ['reimers', 'Im Winter wird in der Halle gespielt. Fünf gegen fünf. Das ist gut, denn fünf haben wir meistens.', 'In winter we play indoors. Five a side. That’s good, because five is what we usually have.'],
      ['luca', 'Bin ich zu spät?', 'Am I late?'],
      ['reimers', 'Das Training war gestern.', 'Training was yesterday.'],
      ['luca', 'Ah. Dann bin ich einen Tag zu früh für das nächste.', 'Ah. Then I’m a day early for the next one.'],
      ['gustl', 'In der Halle habe ich 2008 beinahe getroffen. Der Pfosten war neu gestrichen.', 'I nearly scored indoors in 2008. The post had just been painted.'],
    ],
    choices: [
      { text: ['Gustl für dieses Jahr vier Einsätze versprechen', 'Promise Gustl four games this year'], then: [{ promise: 'gustl-goal', to: 'gustl' }], lines: [['gustl', 'Vier? Da muss ich meine Ausreden ja strecken.', 'Four? I’ll have to ration my excuses.']] },
      { text: ['Luca einen Wecker schenken', 'Give Luca an alarm clock'], then: [{ trust: 'luca', by: 8 }, { flag: 'alarm' }], lines: [['luca', 'Der geht ja eine Stunde vor!', 'This is an hour fast!'], ['hero', 'Ja.', 'Yes.']] },
    ],
  },
  {
    id: 'mud-letter', moment: 'partStart', must: true, once: true, when: { year: 1, part: 'spring' }, title: ['Ein Brief, dreimal gelesen', 'A letter, read three times'],
    lines: [
      ['jupp', 'Post für den Direktor. Vom Schulamt. Die schreiben sonst nur, wenn einer stirbt oder baut.', 'Letter for the principal. From the education office. They only write when somebody dies or builds.'],
      ['quast', 'Danke, Herr Kolbe. Das ist nichts.', 'Thank you, Mr Kolbe. It’s nothing.'],
      ['tell', 'Quast liest. Quast liest noch einmal. Dann setzt er die Brille auf und liest richtig.', 'Quast reads. Quast reads again. Then he puts on his glasses and reads properly.'],
      ['emil', 'Dreimal. Bei nichts.', 'Three times. For nothing.'],
      ['quast', 'Nach Paragraf 12 der Hausordnung bitte ich Sie, jetzt Fußball zu spielen.', 'Under section 12 of the house rules, I must ask you all to go and play football now.'],
    ],
    choices: [
      { text: ['Emil nachforschen lassen', 'Let Emil look into it'], then: [{ flag: 'dug' }, { trust: 'emil', by: 6 }, { marks: -4 }], lines: [['emil', 'Ich brauche drei Tage, eine Lupe und jemanden, der Quast ablenkt.', 'I’ll need three days, a magnifying glass and somebody to distract Quast.']] },
      { text: ['Quast in Ruhe lassen', 'Leave Quast alone'], then: [{ flag: 'left-quast' }, { marks: 6 }], lines: [['quast', 'Sie sind ein angenehmer Mensch. Fallen Sie hier nicht unangenehm auf.', 'You are a pleasant person. Do try not to stand out for it.']] },
    ],
  },
  {
    id: 'chalk-summer', moment: 'partStart', must: true, once: true, when: { year: 1, part: 'summer' }, title: ['Acht Schulen, ein Baum', 'Eight schools, one bracket'],
    lines: [
      ['reimers', 'Das Sommerturnier. Acht Schulen. Wer verliert, spielt weiter um die Plätze. Nach Hause fährt keiner früher, die Brötchen sind bezahlt.', 'The summer tournament. Eight schools. Losers play on for the places. Nobody goes home early, the rolls are paid for.'],
      ['hero', 'Haben Sie da mal gespielt?', 'Did you ever play in it?'],
      ['reimers', 'Montag.', 'Monday.'],
      ['hero', 'Es ist Dienstag.', 'It’s Tuesday.'],
      ['reimers', 'Eben.', 'Exactly.'],
      ['tell', 'An der Wand im Geräteraum hängt ein Foto von 1974. Elf Mann, zehn lachen.', 'On the wall of the equipment room hangs a photo from 1974. Eleven men, ten of them laughing.'],
    ],
    choices: [
      { text: ['Nach dem elften fragen', 'Ask about the eleventh'], then: [{ flag: 'asked-1974' }, { trust: 'hinnerk', by: 3 }], lines: [['reimers', 'Der hatte den Ball. Mehr muss man nicht wissen.', 'He had the ball. That’s all you need to know.']] },
      { text: ['Das Foto gerade rücken und gehen', 'Straighten the photo and leave'], then: [{ flag: 'straightened' }, { strength: 6 }], lines: [['tell', 'Am nächsten Morgen ist der Platz gewässert. Zum ersten Mal seit Jahren.', 'The next morning the pitch has been watered. For the first time in years.']] },
    ],
  },
  {
    id: 'end-one', moment: 'yearEnd', must: true, once: true, when: { year: 1 }, title: ['Anmeldeschluss', 'Enrolment closes'],
    lines: [
      ['tell', 'Letzter Schultag. Die Neue Mole hat dir geschrieben: Ein Platz ist frei geworden.', 'Last day of school. New Pier has written to you: a place has come up.'],
      ['piet', 'Ich halte da. Ich halte überall. Man muss nur drücken.', 'I stop there. I stop everywhere. You just have to press the button.'],
      ['momo', 'Ich sag nichts. Ich habe aber elf Brötchen gebacken und keine zehn.', 'I’m not saying anything. But I baked eleven rolls, not ten.'],
    ],
    choices: [
      { text: ['Den Brief in den Papierkorb', 'Put the letter in the bin'], then: [{ flag: 'stayed' }, { mood: 8 }, { trust: 'momo', by: 6 }, { trust: 'piet', by: 4 }], lines: [['reimers', 'Papier kommt in die blaue Tonne.', 'Paper goes in the blue one.']] },
      { text: ['Den Brief einstecken. Man weiß nie.', 'Pocket the letter. You never know.'], then: [{ flag: 'kept-letter' }, { respect: 4 }, { trust: 'momo', by: -5 }], lines: [['momo', 'Aha. Dann ist das elfte für die Möwe.', 'I see. Then the eleventh is for the gull.']] },
    ],
  },
  // --- Year two: The List ---
  {
    id: 'the-list', moment: 'yearStart', must: true, once: true, when: { year: 2 }, title: ['Die Liste', 'The list'],
    lines: [
      ['quast', 'Ich habe die Herren zusammengerufen, weil es ohnehin in der Zeitung steht. Das Schulamt führt eine Liste.', 'I have called you together, gentlemen, because it will be in the paper anyway. The education office keeps a list.'],
      ['wanja', 'Gute Liste?', 'Good list?'],
      ['quast', 'Schulen mit geringer Auslastung am Ende langer Linien.', 'Schools with low enrolment at the end of long lines.'],
      ['piet', 'Davon gibt es genau eine.', 'There is exactly one of those.'],
      ['quast', 'Es ist eine kurze Liste.', 'It is a short list.'],
      ['gustl', 'Und die Kantine?', 'And the canteen?'],
      ['quast', 'Die Kantine liegt im Gebäude, Herr Wrede.', 'The canteen is in the building, Mr Wrede.'],
      ['tell', 'So still war es hier noch nie. Sogar die Bahn bremst leiser.', 'It has never been this quiet here. Even the tram brakes more softly.'],
    ],
    then: [{ scene: 'nils-arrives' }],
  },
  {
    id: 'nils-arrives', moment: 'call', title: ['Der Koffer', 'The suitcase'],
    lines: [
      ['tell', 'Aus der Bahn steigt ein sehr großer junger Mann mit einem sehr kleinen Koffer.', 'A very tall young man gets off the tram with a very small suitcase.'],
      ['nils', 'Okafor. Nils. Achte Schule. Wo soll ich mich nicht hinsetzen?', 'Okafor. Nils. Eighth school. Where should I not sit?'],
      ['hero', 'Wir werden vielleicht geschlossen.', 'We might be closing.'],
      ['nils', 'Das sagen sie immer, wenn ich komme.', 'They always say that when I turn up.'],
    ],
    choices: [
      { text: ['Ihm deinen Spind geben', 'Give him your locker'], then: [{ trust: 'nils', by: 14 }, { flag: 'nils-locker' }], lines: [['nils', 'Ich brauche keinen. Ich habe den Koffer. Danke. Welche Nummer?', 'I don’t need one. I’ve got the suitcase. Thanks. Which number?']] },
      { text: ['Ihm den Ball zuspielen', 'Pass him the ball'], then: [{ trust: 'nils', by: 5 }, { link: ['hero', 'nils'], by: 0.2 }], lines: [['tell', 'Der Ball kommt zurück. Hart, flach, genau auf den Fuß. Arne räuspert sich.', 'The ball comes back. Hard, low, right to your foot. Arne clears his throat.']] },
    ],
  },
  {
    id: 'kaan-courted', moment: 'partStart', must: true, once: true, when: { year: 2, part: 'winter', here: ['kaan'] }, title: ['Ein Angebot mit Parkplatz', 'An offer with a parking space'],
    lines: [
      ['kaan', 'Die Neue Mole hat angerufen. Die haben einen eigenen Friseur. Ich wäre quasi Kunde.', 'New Pier rang. They’ve got their own barber. I’d be, like, a customer.'],
      ['emil', 'Und was hast du gesagt?', 'And what did you say?'],
      ['kaan', 'Dass ich überlege. Das sagt man so. Sie haben übrigens auch eine Tribüne. Mit Leuten drauf.', 'That I’d think about it. That’s what you say. They also have a stand, by the way. With people on it.'],
    ],
    choices: [
      { text: ['„Dann spielst du. Von Anfang an.“', '“Then you’ll play. From the start.”'], then: [{ promise: 'kaan-starts', to: 'kaan' }, { flag: 'kaan-asked' }, { trust: 'kaan', by: 6 }], lines: [['kaan', 'Zweimal. Ich zähle mit.', 'Twice. I’ll be counting.']] },
      { text: ['„Reisende soll man nicht aufhalten.“', '“Never hold up a passenger.”'], then: [{ flag: 'kaan-asked' }, { trust: 'kaan', by: -14 }, { marks: 4 }], lines: [['kaan', 'Das war jetzt der Satz vom Piet.', 'That’s Piet’s line.'], ['piet', 'Ich meine das aber anders.', 'I mean it differently, though.']] },
      { text: ['Dir von ihm die Haare schneiden lassen', 'Let him cut your hair'], then: [{ flag: 'kaan-asked' }, { trust: 'kaan', by: 12 }, { strength: -5 }], lines: [['kaan', 'Siehst du? Die Mole hat einen Friseur. Ihr habt mich.', 'See? New Pier’s got a barber. You’ve got me.']] },
    ],
  },
  {
    id: 'kaan-goes', moment: 'partStart', must: true, once: true, when: { year: 2, part: 'spring', here: ['kaan'], flag: 'kaan-asked', trust: { kaan: [0, 49] } }, title: ['Der leere Haken links', 'The empty hook on the left'],
    lines: [
      ['tell', 'Kaans Haken ist leer. Darunter liegt ein Kamm.', 'Kaan’s hook is empty. Under it lies a comb.'],
      ['kaan', 'Ich wollte nicht schreiben. Die Neue Mole. Ab heute. Den Kamm könnt ihr behalten, bei euch ist er nötiger.', 'I didn’t want to write. New Pier. As of today. Keep the comb, you lot need it more.'],
      ['ole', 'Sag ihm, er fehlt jetzt schon.', 'Tell him he’s missed already.'],
      ['kaan', 'Das darfst du mir selber sagen, Ole. Ich bin nicht dein Bruder.', 'You can tell me yourself, Ole. I’m not your brother.'],
    ],
    then: [{ leaves: 'kaan', why: 'poached' }, { mood: -8 }, { friction: 6 }],
  },
  {
    id: 'kaan-stays', moment: 'partStart', must: true, once: true, when: { year: 2, part: 'spring', here: ['kaan'], flag: 'kaan-asked', trust: { kaan: [50, 100] } }, title: ['Der volle Haken links', 'The full hook on the left'],
    lines: [
      ['kaan', 'Ich hab an der Mole abgesagt.', 'I turned New Pier down.'],
      ['hero', 'Warum?', 'Why?'],
      ['kaan', 'Ich war probeweise da. Ich hab drei Mann ausgespielt. Der Trainer hat gesagt: effizienter. Hier hat Gustl geklatscht.', 'I went for a trial. I beat three men. The coach said: more efficient. Here, Gustl clapped.'],
      ['gustl', 'Ich klatsche bei allem. Aber da war’s ehrlich.', 'I clap at everything. But I meant that one.'],
    ],
    then: [{ tame: 'kaan' }, { trust: 'kaan', by: 8 }, { mood: 5 }, { flag: 'kaan-stayed' }],
  },
  {
    id: 'the-front-page', moment: 'partStart', must: true, once: true, when: { year: 2, part: 'summer' }, title: ['Seite eins', 'Page one'],
    lines: [
      ['emil', 'Ich hab den ganzen Brief vom Schulamt. Sie zählen die Fahrgäste. Sie zählen falsch.', 'I’ve got the whole letter from the education office. They’re counting passengers. They’re counting wrong.'],
      ['piet', 'Natürlich zählen sie falsch. Der Zähler sitzt an der Tür, die klemmt.', 'Of course they are. The counter’s on the door that sticks.'],
      ['emil', 'Wenn ich das drucke, kriegt Quast Ärger. Wenn nicht, kriegen wir keinen. Nur keine Schule mehr.', 'If I print it, Quast is in trouble. If I don’t, nobody is. We just won’t have a school.'],
      ['quast', 'Ich stehe übrigens in der Tür.', 'I am standing in the doorway, by the way.'],
    ],
    choices: [
      { text: ['Drucken. Seite eins.', 'Print it. Page one.'], then: [{ flag: 'printed' }, { trust: 'emil', by: 8 }, { marks: -8 }, { mood: 6 }], lines: [['quast', 'Auf Seite eins ist ein Komma falsch. Ich habe es angestrichen. Sonst stimmt es.', 'There is a comma wrong on page one. I have marked it. Otherwise it is correct.']] },
      { text: ['Quast die Zahlen geben und ihn machen lassen', 'Give Quast the figures and let him handle it'], then: [{ flag: 'quast-trusted' }, { marks: 10 }, { trust: 'emil', by: -4 }], lines: [['quast', 'Ich werde einen Brief schreiben. Einen sehr langen.', 'I shall write a letter. A very long one.']] },
    ],
  },
  {
    id: 'end-two', moment: 'yearEnd', must: true, once: true, when: { year: 2 }, title: ['Noch ein Jahr', 'One more year'],
    lines: [
      ['quast', 'Das Schulamt hat entschieden.', 'The education office has reached a decision.'],
      ['tell', 'Er faltet den Brief auseinander. Er faltet ihn wieder zusammen. Er faltet ihn auseinander.', 'He unfolds the letter. He folds it up again. He unfolds it.'],
      ['quast', 'Man wird uns weiter beobachten. Ein Jahr.', 'They will go on observing us. One year.'],
      ['hinnerk', 'Ist das gut?', 'Is that good?'],
      ['quast', 'Herr Voss, so gute Nachrichten hatte ich zuletzt 1998.', 'Mr Voss, the last time I had news this good was 1998.'],
      ['hero', 'Was war 1998?', 'What happened in 1998?'],
      ['quast', 'Nichts. Das war ja das Schöne.', 'Nothing. That was the beauty of it.'],
    ],
    then: [{ mood: 8 }],
  },
  {
    id: 'brothers-one', moment: 'beforeCup', once: true, weight: 3, when: { year: [1, 2], part: ['winter', 'spring'] }, title: ['Nachricht für meinen Bruder', 'Message for my brother'],
    lines: [
      ['ole', 'Sag Arne, er soll den Ball früher spielen.', 'Tell Arne to release the ball earlier.'],
      ['arne', 'Sag Ole, ich spiele ihn früher, wenn er früher da ist.', 'Tell Ole I’ll release it earlier when he gets there earlier.'],
      ['hero', 'Worum ging es bei euch eigentlich?', 'What was it about, with you two?'],
      ['ole', 'Um eine Leiter.', 'A ladder.'],
      ['arne', 'Sag ihm, es war meine Leiter.', 'Tell him it was my ladder.'],
    ],
    choices: [
      { text: ['Alles wörtlich ausrichten', 'Pass it all on, word for word'], then: [{ trust: 'ole', by: 5 }, { trust: 'arne', by: 5 }, { strength: -4 }, { flag: 'word-for-word' }], lines: [['tell', 'Es dauert zwei Stunden. Am Ende weißt du viel über Leitern.', 'It takes two hours. By the end you know a lot about ladders.']] },
      { text: ['Falsch ausrichten: „Er sagt, du spielst gut.“', 'Get it wrong: “He says you’re playing well.”'], then: [{ link: ['ole', 'arne'], by: 0.25 }, { flag: 'white-lie' }], lines: [['arne', 'Das hat er gesagt?', 'He said that?'], ['hero', 'Ungefähr.', 'More or less.']] },
    ],
  },
  {
    id: 'brothers-two', moment: 'afterCup', once: true, must: true, when: { year: [2, 5], flag: 'white-lie' }, title: ['Die Leiter', 'The ladder'],
    lines: [
      ['arne', 'Ole. Hast du gesagt, dass ich gut spiele?', 'Ole. Did you say I was playing well?'],
      ['tell', 'Es sind die ersten Worte seit vier Jahren. Momo lässt ein Blech fallen.', 'They are the first words in four years. Momo drops a baking tray.'],
      ['ole', 'Nein. Aber du spielst gut.', 'No. But you are.'],
      ['arne', 'Die Leiter steht bei Vater im Keller.', 'The ladder’s in Dad’s cellar.'],
      ['ole', 'Ich weiß. Ich hab sie hingestellt.', 'I know. I put it there.'],
    ],
    then: [{ link: ['ole', 'arne'], by: 0.5 }, { trust: 'ole', by: 8 }, { trust: 'arne', by: 8 }, { tame: 'ole' }, { flag: 'brothers-talk' }],
  },
];
