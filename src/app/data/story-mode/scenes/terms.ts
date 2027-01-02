import type { Scene } from '../../../core/story/scene';

/** How a term begins when the written story has nothing of its own to say, and scenes that remember earlier decisions. */
export const TERMS: readonly Scene[] = [
  {
    id: 't-two-autumn', moment: 'partStart', must: true, once: true, when: { year: 2, part: 'autumn' }, title: ['Plan gegen Liste', 'Plan against list'],
    lines: [
      ['reimers', 'Gegen eine Liste hilft nur eine Tabelle. Und zwar oben drauf.', 'The only cure for a list is a league table. With us on top of it.'],
      ['luca', 'Wie viele Punkte hätten wir letztes Jahr gebraucht?', 'How many points would we have needed last year?'],
      ['reimers', 'Einundzwanzig im Jahr. Dann ist man eine Stufe weiter. Dann kennt man uns.', 'Twenty-one in a year. Then you’re one step up. Then they know who we are.'],
    ],
    choices: [
      { text: ['Die Zahl an die Kabinentür schreiben', 'Write the number on the changing-room door'], then: [{ mood: 5 }, { grow: 'ATT', key: 'shooting', by: 1 }], lines: [['ole', 'Sag ihm, die Eins ist schief.', 'Tell him the one is crooked.']] },
      { text: ['Ein Training mehr pro Woche', 'One more session a week'], then: [{ grow: 'all', key: 'stamina', by: 1 }, { strength: -6 }, { marks: -3 }], lines: [['gustl', 'Wann soll ich da essen?', 'When am I supposed to eat?']] },
    ],
  },
  {
    id: 't-three-autumn', moment: 'partStart', must: true, once: true, when: { year: 3, part: 'autumn' }, title: ['Koffer, Bus, Ball', 'Suitcase, bus, ball'],
    lines: [
      ['tell', 'Alles, was die Schule besitzt, passt in den Gepäckraum: neun Bälle, ein Skelett, ein Topf.', 'Everything the school owns fits into the luggage hold: nine balls, a skeleton, a saucepan.'],
      ['piet', 'Bitte anschnallen. In der Bahn sage ich das nie. Es fühlt sich an wie Misstrauen.', 'Please fasten your seat belts. I never say that on the tram. It feels like mistrust.'],
    ],
    choices: [
      { text: ['Jeder bekommt einen festen Platz', 'Everybody gets a fixed seat'], then: [{ trust: 'nils', by: 8 }, { marks: 4 }], lines: [['nils', 'Platz 15. Mit meinem Namen.', 'Seat 15. With my name on it.']], when: { here: ['nils'] } },
      { text: ['Freie Platzwahl und Gesang', 'Sit where you like, and sing'], then: [{ mood: 8 }], lines: [['tell', 'Nach vierzig Kilometern steigt der Fahrlehrer aus, der nur mitfuhr, um Piet zu prüfen.', 'After twenty-five miles the examiner, who only came along to test Piet, gets off.']] },
    ],
  },
  {
    id: 't-four-autumn', moment: 'partStart', must: true, once: true, when: { year: 4, part: 'autumn' }, title: ['Die erste Woche Gras', 'The first week of grass'],
    lines: [
      ['tammo', 'Siehst du das?', 'Can you see that?'],
      ['hero', 'Nein.', 'No.'],
      ['tammo', 'Näher.', 'Closer.'],
      ['tell', 'Ein Halm. Einer. Tammo hat ihm einen Zaun gebaut.', 'A blade. One. Tammo has built a fence round it.'],
    ],
    choices: [
      { text: ['Dem Halm einen Namen geben', 'Give the blade a name'], then: [{ trust: 'tammo', by: 10 }, { mood: 4 }], lines: [['tammo', '„Anfang.“ Gut. Das merke ich mir.', '“Start.” Good. I’ll remember that.']] },
      { text: ['Auf dem Nachbarplatz trainieren', 'Train on the pitch next door'], then: [{ grow: 'all', key: 'passing', by: 1 }, { strength: -5 }], lines: [['tell', 'Es ist ein Parkplatz. Eure Pässe werden sehr genau.', 'It is a car park. Your passing gets very accurate.']] },
    ],
  },
  {
    id: 't-four-summer', moment: 'partStart', must: true, once: true, when: { year: 4, part: 'summer' }, title: ['Man kennt uns', 'They know who we are'],
    lines: [
      ['tell', 'In der 9 sitzt ein fremder Mann in einem rot-weißen Schal. Er hat ihn selbst gemacht. Schlecht.', 'On the 9 sits a stranger in a red and cream scarf. He made it himself. Badly.'],
      ['emil', 'Entschuldigung, gehören Sie zu uns?', 'Excuse me, are you with us?'],
      ['tell', '„Seit dem Winter“, sagt er. „Ich wohne gar nicht hier.“', '“Since winter,” he says. “I don’t even live here.”'],
    ],
    choices: [
      { text: ['Ihn in die erste Reihe setzen', 'Put him in the front row'], then: [{ mood: 9 }], lines: [['tell', 'Er bringt beim nächsten Mal sieben Leute mit. Und einen besseren Schal.', 'Next time he brings seven people. And a better scarf.']] },
      { text: ['Ihm einen Ziegel in die Hand drücken', 'Press a brick into his hand'], then: [{ bricks: 2 }], lines: [['tell', 'Er schaut den Ziegel an, dann die Tribüne, dann krempelt er die Ärmel hoch.', 'He looks at the brick, then at the stand, then he rolls up his sleeves.']] },
    ],
  },
  {
    id: 't-five-winter', moment: 'partStart', must: true, once: true, when: { year: 5, part: 'winter' }, title: ['Vier Fahrgäste nach der Brücke', 'Four passengers after the bridge'],
    lines: [
      ['piet', 'Gestern waren es neun. Nach der Brücke. Neun!', 'Nine yesterday. After the bridge. Nine!'],
      ['luca', 'Ich habe die Türen gezählt. Der Zähler klemmt nicht mehr. Onno war da.', 'I checked the doors. The counter isn’t sticking any more. Onno’s been.'],
      ['onno', 'Zählt jetzt auch rückwärts.', 'Counts backwards as well now.'],
    ],
    choices: [
      { text: ['Alle fahren zum Spaß mit', 'Everybody rides along for fun'], then: [{ mood: 7 }, { marks: -3 }, { trust: 'piet', by: 6 }], lines: [['tell', 'Ihr fahrt die Linie viermal ab. Gustl hat Stullen dabei.', 'You ride the line four times. Gustl has brought sandwiches.']] },
      { text: ['Lieber trainieren. Wer gewinnt, füllt die Bahn.', 'Train instead. Winning fills the tram.'], then: [{ grow: 'all', key: 'stamina', by: 1 }, { strength: -6 }], lines: [['piet', 'Auch richtig. Ich halte euch Plätze frei.', 'Also true. I’ll keep you some seats.']] },
    ],
  },
  {
    id: 't-five-spring', moment: 'partStart', must: true, once: true, when: { year: 5, part: 'spring', flag: 'sold' }, title: ['Der Stift liegt noch da', 'The pen is still there'],
    lines: [
      ['tell', 'Der Vertrag hängt an der Wand, wie Gustl gesagt hat. Daneben klebt ein Zettel in Quasts Handschrift.', 'The contract is on the wall, as Gustl said it would be. Next to it is a note in Quast’s handwriting.'],
      ['quast', '„Rücktritt bis zum Frühling möglich. Siehe Kleingedrucktes. Ich habe es dreimal gelesen.“', '“Withdrawal possible until spring. See small print. I have read it three times.”'],
    ],
    choices: [
      { text: ['Zurücktreten und das Geld zurückgeben', 'Withdraw and return the money'], then: [{ flag: 'sold', to: 0 }, { flag: 'tore-up' }, { bricks: -4 }, { mood: 10 }, { trust: 'gustl', by: 6 }], lines: [['gustl', 'Ich hänge stattdessen den Speiseplan hin. Der wird eingehalten.', 'I’ll put up the menu instead. That one gets honoured.']] },
      { text: ['Dabei bleiben', 'Stand by it'], then: [{ grow: 'hero', key: 'pace', by: 2 }, { trust: 'piet', by: 4 }], lines: [['piet', 'Eine gute Fahrt ist auch eine, die weitergeht.', 'A good journey can also be one that goes on.']] },
    ],
  },
  {
    id: 't-five-spring-b', moment: 'partStart', must: true, once: true, when: { year: 5, part: 'spring', no: 'sold' }, title: ['Seite vier der Abschlusszeitung', 'Page four of the leavers’ paper'],
    lines: [
      ['luca', 'Jeder schreibt einen Satz darüber, was er hier gelernt hat. Gustl hat den Speiseplan abgegeben.', 'Everybody writes one sentence about what he has learnt here. Gustl handed in the menu.'],
      ['hero', 'Und Bashir?', 'And Bashir?'],
      ['luca', 'Eine leere Seite. Sie ist sehr gut.', 'A blank page. It’s very good.'],
    ],
    choices: [
      { text: ['„Dass man auch falsch richtig aussteigen kann.“', '“That a wrong stop can be the right one.”'], then: [{ mood: 7 }, { trust: 'luca', by: 6 }], lines: [['luca', 'Das nehme ich als Überschrift.', 'I’ll use that as the headline.']] },
      { text: ['„Wo die Leiter steht.“', '“Where the ladder is.”'], then: [{ link: ['ole', 'arne'], by: 0.2 }, { mood: 4 }], lines: [['tell', 'Ole liest den Satz. Dann liest Arne ihn. Dann putzen sich zwei Männer mit dem Rücken zueinander die Nase.', 'Ole reads the sentence. Then Arne reads it. Then two men blow their noses, back to back.']] },
    ],
  },
  {
    id: 't-five-summer', moment: 'partStart', must: true, once: true, when: { year: 5, part: 'summer', tier: [4, 4] }, title: ['Der Zug zur Endrunde', 'The train to the finals'],
    lines: [
      ['tell', 'Die 9 ist voll. Nicht voll wie im Berufsverkehr. Voll wie ein Fest.', 'The 9 is full. Not rush-hour full. Party full.'],
      ['piet', 'Nach hinten durchgehen! Ich habe das seit zwölf Jahren nicht gesagt!', 'Move down inside! I haven’t said that in twelve years!'],
      ['quast', 'Ich stehe. Freiwillig.', 'I am standing. Voluntarily.'],
    ],
    choices: [
      { text: ['An jeder Haltestelle zurückwinken', 'Wave back at every stop'], then: [{ mood: 9 }], lines: [['tell', 'An der Neuen Mole winkt auch jemand. Ganz kurz.', 'At New Pier somebody waves too. Very briefly.']] },
      { text: ['Noch einmal die Laufwege durchgehen', 'Go through the runs once more'], then: [{ tonic: 'passing', by: 3, group: 'all' }], lines: [['luca', 'Auf der beschlagenen Scheibe. Der halbe Wagen kennt jetzt unseren Eckball.', 'On the steamed-up window. Half the tram knows our corner routine now.']] },
    ],
  },
  {
    id: 't-five-summer-b', moment: 'partStart', must: true, once: true, when: { year: 5, part: 'summer', tier: [1, 3] }, title: ['Der letzte Sommer', 'The last summer'],
    lines: [
      ['tell', 'Kein Landesfinale. Die 9 ist trotzdem voll. Jemand hat das Schild vorn ausgetauscht: „Zum Spiel“.', 'No national final. The 9 is full all the same. Somebody has changed the sign at the front: “To the match”.'],
      ['piet', 'Ich war das nicht. Ich lasse es aber so.', 'That wasn’t me. I’ll leave it, though.'],
      ['quast', 'Ich stehe. Freiwillig.', 'I am standing. Voluntarily.'],
    ],
    choices: [
      { text: ['Jedem Fahrgast die Hand geben', 'Shake every passenger’s hand'], then: [{ mood: 9 }], lines: [['tell', 'Bei der vorletzten Haltestelle bist du durch. Dann fängst du vorn noch einmal an, weil Neue eingestiegen sind.', 'By the last stop but one you are through. Then you start again at the front, because more people have got on.']] },
      { text: ['Noch einmal die Laufwege durchgehen', 'Go through the runs once more'], then: [{ tonic: 'passing', by: 3, group: 'all' }], lines: [['luca', 'Auf der beschlagenen Scheibe. Der halbe Wagen kennt jetzt unseren Eckball.', 'On the steamed-up window. Half the tram knows our corner routine now.']] },
    ],
  },
  {
    id: 't-four-more', moment: 'event', once: true, when: { here: ['piet', 'arne'] }, title: ['Der runde Strafraum', 'The round penalty area'],
    lines: [
      ['reimers', 'Ich habe die Linien neu gezogen. Mit Kalk.', 'I’ve redrawn the lines. With lime.'],
      ['hero', 'Der Strafraum ist rund.', 'The penalty area is round.'],
      ['reimers', 'Der Kalkwagen zieht nach links.', 'The cart pulls to the left.'],
    ],
    choices: [
      { text: ['So lassen und üben', 'Leave it and practise'], then: [{ grow: 'GK', key: 'goalkeeping', by: 1 }, { grow: 'DEF', key: 'defending', by: 1 }], lines: [['piet', 'In einer Schleife muss alles rund sein. Ist nur konsequent.', 'Everything ought to be round inside a loop. It’s only logical.']] },
      { text: ['Mit Arnes Schnur neu ziehen', 'Redraw them with Arne’s string'], then: [{ trust: 'arne', by: 6 }, { strength: -3 }], lines: [['arne', 'Auf den Millimeter. Das Tor steht jetzt übrigens schief.', 'To the millimetre. Which means the goal’s crooked now.']] },
    ],
  },
  {
    id: 't-endless', moment: 'partStart', rest: 25, when: { endless: true }, title: ['Neues Laub, altes Tor', 'New leaves, old goal'],
    lines: [
      ['tell', 'Ein neuer Abschnitt. Auf der Karte sind Schulen, von denen selbst Jupp nie gehört hat.', 'A new term. There are schools on the map that even Jupp has never heard of.'],
      ['jupp', 'Doch. Eine. Die nehmen keine Pakete an.', 'One of them. They don’t accept parcels.'],
    ],
    choices: [
      { text: ['Erst die Beine', 'Legs first'], then: [{ strength: 8 }], lines: [['reimers', 'Vernünftig. Ich erkenne euch nicht wieder.', 'Sensible. I hardly recognise you.']] },
      { text: ['Erst der Ball', 'Ball first'], then: [{ grow: 'MID', key: 'passing', by: 1 }], lines: [['tammo', 'Aber nicht auf der linken Seite. Da schläft der Rasen.', 'But not on the left. The grass is asleep there.']] },
    ],
  },
  // --- Scenes that remember ---
  {
    id: 'r-one-year', moment: 'event', once: true, weight: 4, when: { year: [2, 5], flag: 'one-year' }, title: ['Ein Jahr, sagte er', 'One year, he said'],
    lines: [
      ['reimers', 'Ich habe deinen Anmeldebogen gefunden. Da steht: „Nur für ein Jahr.“', 'I’ve found your enrolment form. It says: “One year only.”'],
      ['hero', 'Steht da auch, welches?', 'Does it say which one?'],
      ['reimers', 'Nein. Das habe ich offen gelassen. Mache ich bei allen.', 'No. I left that blank. I do that with everybody.'],
    ],
    choices: [
      { text: ['Ihn zerreißen', 'Tear it up'], then: [{ mood: 7 }], lines: [['reimers', 'Blaue Tonne.', 'Blue bin.']] },
      { text: ['Ihn rahmen lassen', 'Have it framed'], then: [{ marks: 5 }, { trust: 'onno', by: 4 }], lines: [['onno', 'Der Rahmen ist aus einem Fenster. Das Fenster ist jetzt offen.', 'The frame’s from a window. The window’s open now.']] },
    ],
  },
  {
    id: 'r-ball-first', moment: 'event', once: true, weight: 4, when: { year: [2, 5], flag: 'ball-first' }, title: ['Der Ball vom ersten Tag', 'The ball from day one'],
    lines: [
      ['tell', 'In Reimers’ Büro liegt ein alter Ball im Regal. Platt, mit Datum.', 'On a shelf in Reimers’ office lies an old ball. Flat, with a date on it.'],
      ['reimers', 'Den hast du damals geholt. Ich hebe Sachen auf, das ist mein Beruf.', 'You fetched that one, back then. I keep things. It’s my job.'],
    ],
    choices: [
      { text: ['Aufpumpen und spielen', 'Pump it up and play'], then: [{ grow: 'hero', key: 'dribbling', by: 2 }], lines: [['tell', 'Er eiert. Wer den beherrscht, beherrscht alles.', 'It wobbles. Master that one and you can master anything.']] },
      { text: ['Liegen lassen', 'Leave it on the shelf'], then: [{ mood: 6 }], lines: [['tell', 'Am Abend ist das Regal leer. Hinter dem Schuppen hört man jemanden einen Ball gegen die Wand schießen, immer gleich fest.', 'In the evening the shelf is empty. Behind the shed somebody is kicking a ball against the wall, always equally hard.']] },
    ],
  },
  {
    id: 'r-hooks', moment: 'event', once: true, weight: 6, when: { year: [1, 2], seen: 'the-gate' }, title: ['Vier Haken', 'Four hooks'],
    lines: [
      ['tell', 'Am Tor in der Schleife sitzen vier leere Haken. Reimers hat eine Ölkanne dabei.', 'On the goal in the loop there are four empty hooks. Reimers has brought an oil can.'],
      ['hero', 'Wofür sind die?', 'What are they for?'],
      ['reimers', 'Für ein Netz.', 'For a net.'],
      ['hero', 'Wir haben keins.', 'We haven’t got one.'],
      ['reimers', 'Eben. Darum rosten sie.', 'Quite. That’s why they rust.'],
    ],
    choices: [
      { text: ['Ihm die Kanne halten', 'Hold the can for him'], then: [{ mood: 5 }, { grow: 'GK', key: 'goalkeeping', by: 1 }], lines: [['tell', 'Beim vierten Haken sagt er: „Der Junge war pünktlich.“ Mehr kommt nicht.', 'At the fourth hook he says: “That lad was punctual.” Nothing more follows.']] },
      { text: ['Ein neues Netz vorschlagen', 'Suggest buying a new net'], then: [{ bricks: 1 }, { mood: -2 }], lines: [['reimers', 'Nein. Aber das Geld nehme ich für die Wand.', 'No. But I’ll take the money for the wall.']] },
    ],
  },
  {
    id: 'r-dug', moment: 'event', once: true, weight: 6, when: { year: [1, 2], flag: 'dug' }, title: ['Luca hat etwas', 'Luca has got something'],
    lines: [
      ['luca', 'Der Brief an Quast. Es ging um uns. „Auslastung prüfen“, steht da. Und ein Stempel, der nach Ernst aussieht.', 'The letter to Quast. It was about us. “Review enrolment,” it says. And a stamp that looks serious.'],
      ['hero', 'Weiß es noch jemand?', 'Does anybody else know?'],
      ['luca', 'Jupp. Jupp weiß alles, was wiegt.', 'Jupp. Jupp knows everything that weighs something.'],
    ],
    choices: [
      { text: ['Es der Mannschaft sagen', 'Tell the team'], then: [{ mood: -4 }, { grow: 'all', key: 'stamina', by: 1 }, { trust: 'luca', by: 5 }], lines: [['tammo', 'Dann müssen wir wohl gut werden.', 'Then I suppose we’ll have to get good.']] },
      { text: ['Erst mal für sich behalten', 'Keep it quiet for now'], then: [{ trust: 'luca', by: 2 }, { marks: 5 }], lines: [['luca', 'Ein Journalist, der schweigt. Ich bekomme Ausschlag.', 'A journalist keeping quiet. I’m coming out in a rash.']] },
    ],
  },
  {
    id: 'r-left-quast', moment: 'event', once: true, weight: 6, when: { year: [1, 3], flag: 'left-quast' }, title: ['Kekse beim Direktor', 'Biscuits with the principal'],
    lines: [
      ['quast', 'Sie haben damals nicht gefragt. Wegen des Briefes. Das ist mir aufgefallen.', 'You did not ask at the time. About the letter. I noticed.'],
      ['quast', 'Nehmen Sie einen Keks. Es sind zwei da. Ich hatte mit mir gerechnet.', 'Have a biscuit. There are two. I had been counting on myself.'],
    ],
    choices: [
      { text: ['Jetzt fragen', 'Ask now'], then: [{ marks: 6 }, { bricks: 1 }], lines: [['quast', 'Sie prüfen uns. Ich wollte, dass Sie in Ruhe verlieren können. Gewinnen natürlich auch.', 'They are reviewing us. I wanted you to be able to lose in peace. Or win, of course.']] },
      { text: ['Den Keks nehmen und schweigen', 'Take the biscuit and say nothing'], then: [{ marks: 10 }], lines: [['tell', 'Es ist ein sehr gutes Schweigen. Mit Rosinen.', 'It is a very good silence. With raisins.']] },
    ],
  },
  {
    id: 'r-1974-asked', moment: 'event', once: true, weight: 5, when: { year: [1, 3], flag: 'asked-1974' }, title: ['Der elfte Mann', 'The eleventh man'],
    lines: [
      ['tell', 'Das Foto von 1974 hängt jetzt in der Kabine. Jemand hat unter den elften Mann einen Pfeil gemalt und „Trainer“ geschrieben.', 'The photo from 1974 now hangs in the changing room. Under the eleventh man somebody has drawn an arrow and written “Coach”.'],
      ['reimers', 'Wer war das?', 'Who did that?'],
      ['bashir', 'Ich.', 'Me.'],
    ],
    then: [{ mood: 6 }, { trust: 'bashir', by: 5 }],
  },
  {
    id: 'r-straightened', moment: 'event', once: true, weight: 5, when: { year: [1, 3], flag: 'straightened' }, title: ['Gerade gehängt', 'Hung straight'],
    lines: [
      ['reimers', 'Du hast das Bild gerade gehängt. Und nicht gefragt.', 'You straightened the picture. And didn’t ask.'],
      ['reimers', 'Ich habe noch eins. Da bin ich von hinten drauf. Willst du es sehen?', 'I’ve got another one. It shows me from behind. Do you want to see it?'],
    ],
    choices: [
      { text: ['Ja', 'Yes'], then: [{ tonic: 'shooting', by: 4, group: 'ATT' }, { mood: 3 }], lines: [['reimers', 'Da siehst du, wie man anläuft. Dass ich dann stehen blieb, sieht man nicht.', 'It shows you how to run up. What it doesn’t show is that I stopped.']] },
      { text: ['„Wenn Sie so weit sind.“', '“When you’re ready.”'], then: [{ strength: 8 }, { mood: 4 }], lines: [['reimers', 'Fragt mich nicht, wann.', 'Don’t ask me when.']] },
    ],
  },
  {
    id: 'r-alarm', moment: 'event', once: true, weight: 5, when: { year: [1, 3], flag: 'alarm' }, title: ['Eine Stunde vor', 'An hour fast'],
    lines: [
      ['emil', 'Der Wecker ist genial. Ich bin jetzt immer pünktlich. Ich stelle ihn nur jeden Abend eine Stunde zurück, weil er vorgeht.', 'The alarm clock’s brilliant. I’m always on time now. I just put it back an hour every evening because it’s fast.'],
      ['luca', 'Sag nichts.', 'Don’t say anything.'],
    ],
    choices: [
      { text: ['Es ihm erklären', 'Explain it to him'], then: [{ trust: 'emil', by: 3 }, { marks: 3 }], lines: [['emil', 'Dann bin ich ja gar nicht pünktlich. Ich bin nur früher zu spät.', 'So I’m not on time at all. I’m just late early.']] },
      { text: ['Den Wecker heimlich verstellen', 'Secretly reset the clock'], then: [{ trust: 'emil', by: 7 }, { mood: 4 }], lines: [['tell', 'Emil ist zwei Stunden zu früh da. Er hat in der Zeit den Platz gekehrt.', 'Emil turns up two hours early. He has used the time to sweep the pitch.']] },
    ],
  },
  {
    id: 'r-stayed', moment: 'event', once: true, weight: 4, when: { year: [2, 3], flag: 'stayed' }, title: ['Aus der blauen Tonne', 'From the blue bin'],
    lines: [
      ['onno', 'Ich habe einen Brief gefunden. Von der Mole an dich. Ich lese keine fremde Post. Jupp schon.', 'I’ve found a letter. From New Pier, to you. I don’t read other people’s post. Jupp does.'],
      ['jupp', 'Man hat dir einen Platz angeboten, und du hast nichts gesagt.', 'They offered you a place, and you never said.'],
    ],
    choices: [
      { text: ['„War nicht wichtig.“', '“It wasn’t important.”'], then: [{ mood: 8 }, { trust: 'jupp', by: 5 }], lines: [['jupp', 'Ich hätte ihn sonst verloren. Zum ersten Mal in zwanzig Jahren.', 'Otherwise I’d have lost it. For the first time in twenty years.']] },
      { text: ['Einen Flieger daraus falten', 'Fold it into a paper plane'], then: [{ mood: 6 }, { trust: 'onno', by: 4 }], lines: [['tell', 'Er fliegt über die Gleise und landet im Fundbüro.', 'It sails across the tracks and lands in lost property.']] },
    ],
  },
  {
    id: 'r-kept-letter', moment: 'event', once: true, weight: 5, when: { year: [2, 3], flag: 'kept-letter' }, title: ['Der Brief in der Jacke', 'The letter in your jacket'],
    lines: [
      ['tell', 'Ole hat Jacken gewaschen. In deiner war ein Brief. Er hängt jetzt an der Leine, gut lesbar.', 'Ole has washed the jackets. There was a letter in yours. It now hangs on the line, perfectly legible.'],
      ['ole', 'Sag ihm, dass ich nichts gelesen habe. Du. Dir, meine ich.', 'Tell him I didn’t read anything. You. I mean you.'],
    ],
    choices: [
      { text: ['Ihn vor allen zerreißen', 'Tear it up in front of everyone'], then: [{ mood: 7 }, { trust: 'ole', by: 5 }], lines: [['ole', 'Der war noch nass.', 'It was still wet.']] },
      { text: ['Erklären, warum du ihn behalten hast', 'Explain why you kept it'], then: [{ trust: 'ole', by: 8 }, { trust: 'piet', by: 5 }], lines: [['hero', 'Damit ich jeden Tag weiß, dass ich auch hätte fahren können.', 'So that every day I know I could have gone.']] },
    ],
  },
  {
    id: 'r-nils-locker', moment: 'event', once: true, weight: 5, when: { year: [2, 4], flag: 'nils-locker', here: ['nils'] }, title: ['Spind 9', 'Locker 9'],
    lines: [
      ['tell', 'In dem Spind, den du Nils gegeben hast, hängt jetzt etwas. Ein Kalender.', 'Something is hanging in the locker you gave Nils. A calendar.'],
      ['nils', 'Der gilt für zwei Jahre. War im Angebot.', 'It’s good for two years. It was on offer.'],
    ],
    then: [{ trust: 'nils', by: 10 }, { mood: 3 }],
  },
  {
    id: 'r-kaan-stayed', moment: 'event', once: true, weight: 4, when: { year: [2, 4], flag: 'kaan-stayed', here: ['kaan'] }, title: ['Ein Plakat mit links', 'A poster with a left side'],
    lines: [
      ['kaan', 'Ich habe ein eigenes gemacht. Alle drauf. Ich stehe links, klar. Aber neben Gustl.', 'I’ve made our own. Everybody’s on it. I’m on the left, obviously. But next to Gustl.'],
      ['gustl', 'Er hat mir Haare gemalt.', 'He’s painted me some hair.'],
    ],
    choices: [
      { text: ['Überall aufhängen', 'Put it up everywhere'], then: [{ bricks: 1 }, { mood: 6 }, { marks: -3 }], lines: [['tell', 'Zum nächsten Training kommen vier Leute. Einer wollte nur wissen, wer der mit den Haaren ist.', 'Four people turn up at the next session. One only wanted to know who the man with the hair was.']] },
      { text: ['Eins an die Neue Mole schicken', 'Send one to New Pier'], then: [{ friction: 5 }, { respect: 5 }, { trust: 'kaan', by: 6 }], lines: [['voigt', 'Es hängt. Ich habe gesagt, das ist zur Abschreckung.', 'It’s up. I said it was a warning.']] },
    ],
  },
  {
    id: 'r-printed', moment: 'event', once: true, weight: 6, when: { year: [2, 4], flag: 'printed' }, title: ['Leserbriefe', 'Letters to the editor'],
    lines: [
      ['jupp', 'Ein ganzer Sack. Alle an die Zeitung. Ich habe ihn getragen, als wäre er aus Glas.', 'A whole sack. All for the paper. I carried it as if it were glass.'],
      ['luca', '„Ich fahre seit vierzig Jahren mit der 9 und wurde nie gezählt.“ Davon habe ich sechzig Stück.', '“I have ridden the 9 for forty years and have never once been counted.” I’ve got sixty of those.'],
    ],
    choices: [
      { text: ['Alle beantworten', 'Answer every one'], then: [{ trust: 'luca', by: 8 }, { marks: 5 }, { strength: -4 }], lines: [['paper', 'DIE REDAKTION DANKT. DIE REDAKTION IST MÜDE.', 'THE EDITOR SAYS THANK YOU. THE EDITOR IS TIRED.']] },
      { text: ['Sie Quast auf den Tisch legen', 'Put them on Quast’s desk'], then: [{ marks: 8 }, { mood: 4 }], lines: [['quast', 'Ich habe sie alle dreimal gelesen. Ich bin seit Dienstag hier.', 'I have read every one of them three times. I have been here since Tuesday.']] },
    ],
  },
  {
    id: 'r-quast-trusted', moment: 'event', once: true, weight: 6, when: { year: [2, 4], flag: 'quast-trusted' }, title: ['Der sehr lange Brief', 'The very long letter'],
    lines: [
      ['quast', 'Vierzehn Seiten. Auf Seite elf wurde ich persönlich.', 'Fourteen pages. On page eleven I became personal.'],
      ['hero', 'Was steht da?', 'What does it say?'],
      ['quast', '„Ich bitte Sie.“', '“I ask you.”'],
    ],
    choices: [
      { text: ['Alle unterschreiben', 'Everybody signs'], then: [{ marks: 6 }, { mood: 6 }], lines: [['tell', 'Ganz unten ist auch ein Fußabdruck. Das war die Möwe. Arne hat den Fuß gehalten.', 'At the bottom there is also a footprint. That is the gull. Arne held the foot.']] },
      { text: ['Ihn persönlich abgeben', 'Deliver it by hand'], then: [{ grow: 'hero', key: 'stamina', by: 1 }, { bricks: 1 }], lines: [['tell', 'Der Beamte liest Seite elf. Er holt euch einen Ziegel aus dem Keller. Es war ein Muster.', 'The official reads page eleven. He fetches you a brick from the cellar. It was a sample.']] },
    ],
  },
  {
    id: 'r-pit', moment: 'event', once: true, weight: 8, when: { year: 3, flag: 'pit' }, title: ['Licht in der Grube', 'Light in the pit'],
    lines: [
      ['tell', 'Halb elf, Baugrube, vier gegen vier. Plötzlich geht oben ein Scheinwerfer an.', 'Half past ten, the pit, four against four. Suddenly a floodlight goes on above you.'],
      ['tell', '„Ich bin der Bauleiter“, sagt eine Stimme. „Wer hat in meiner Grube links hinten so eine Lücke?“', '“I’m the site manager,” says a voice. “Who’s leaving that gap at left back in my pit?”'],
    ],
    choices: [
      { text: ['Ihn mitspielen lassen', 'Let him join in'], then: [{ bricks: 2 }, { grow: 'MID', key: 'dribbling', by: 1 }], lines: [['tell', 'Er spielt mit Helm und köpft besser als jeder von euch.', 'He plays in his hard hat and heads better than any of you.']] },
      { text: ['Weglaufen', 'Run'], then: [{ grow: 'all', key: 'pace', by: 1 }, { marks: -3 }], lines: [['bashir', 'Ich.', 'Me.'], ['hero', 'Was, du?', 'What, you?'], ['bashir', 'Lücke.', 'Gap.']] },
    ],
  },
  {
    id: 'r-pier', moment: 'event', once: true, weight: 8, when: { year: 3, flag: 'asked-pier' }, title: ['Dienstags, sechs Uhr', 'Tuesdays, six o’clock'],
    lines: [
      ['tell', 'Der Kunstrasen ist weich wie ein Teppich. Ihr zieht unwillkürlich die Schuhe aus.', 'The turf is as soft as a carpet. Without thinking you all take off your shoes.'],
      ['voigt', 'Die Heizung geht erst um acht an. Außer heute. Da hat jemand den falschen Knopf gedrückt.', 'The heating doesn’t come on until eight. Except today. Somebody pressed the wrong button.'],
    ],
    choices: [
      { text: ['Ihn zum Mitspielen einladen', 'Ask him to play'], then: [{ respect: 12 }, { grow: 'ATT', key: 'shooting', by: 1 }], lines: [['voigt', 'Zehn Minuten.', 'Ten minutes.'], ['tell', 'Es werden neunzig.', 'It turns into ninety.']] },
      { text: ['Den Platz sauberer verlassen, als er war', 'Leave the pitch cleaner than you found it'], then: [{ respect: 8 }, { marks: 5 }], lines: [['voigt', 'Ihr habt ihn gekämmt.', 'You’ve combed it.']] },
    ],
  },
  {
    id: 'r-yards', moment: 'event', once: true, weight: 8, when: { year: 3, flag: 'backyards' }, title: ['Hof 27', 'Yard 27'],
    lines: [
      ['tell', 'Hof 27. Wäscheleinen als Abseitslinie, Fenster als Publikum.', 'Yard 27. Washing lines for offside, windows for an audience.'],
      ['jupp', 'Im dritten Stock wohnt der alte Ferber. Er war Schiedsrichter. Man hört es noch.', 'Old Ferber lives on the third floor. Used to be a referee. Still shouts like one.'],
    ],
    choices: [
      { text: ['Ihn pfeifen lassen', 'Let him referee'], then: [{ mood: 7 }, { tonic: 'passing', by: 3, group: 'all' }], lines: [['tell', 'Er pfeift aus dem Fenster und zeigt Karten. Herz Sieben heißt Gelb.', 'He whistles from the window and shows cards. The seven of hearts means yellow.']] },
      { text: ['Die Wäsche als Mauer benutzen', 'Use the washing as a wall'], then: [{ grow: 'hero', key: 'shooting', by: 2 }, { mood: 2 }], lines: [['tell', 'Ein Hemd hält besser als erwartet. Bashir nickt ihm zu.', 'One shirt defends better than expected. Bashir gives it a nod.']] },
    ],
  },
  {
    id: 'r-kept-back', moment: 'event', once: true, weight: 5, when: { year: [3, 5], flag: 'kept-back', here: ['hinnerk'] }, title: ['Ein Buch im Kran', 'A book in the crane'],
    lines: [
      ['tell', 'In Hinnerks Kran liegt ein Geschichtsbuch. Aufgeschlagen, mit Eigelb.', 'There is a history book in Hinnerk’s crane. Open, with egg on it.'],
      ['hinnerk', 'Nur so. Ist spannend, wenn man weiß, wie es ausgeht.', 'Just because. It’s gripping when you know how it ends.'],
    ],
    choices: [
      { text: ['Ihn abfragen', 'Test him on it'], then: [{ trust: 'hinnerk', by: 10 }, { marks: 5 }], lines: [['hinnerk', 'Achtzehnhundert … da war es kalt.', 'Eighteen hundred and … it was cold.']] },
      { text: ['So tun, als hättest du nichts gesehen', 'Pretend you saw nothing'], then: [{ trust: 'hinnerk', by: 4 }, { mood: 2 }], lines: [['hinnerk', 'Gut. Aber wer hat denn nun gewonnen?', 'Good. But who won in the end?']] },
    ],
  },
  {
    id: 'r-reimers-shot', moment: 'event', once: true, weight: 6, when: { year: [3, 5], flag: 'reimers-shot' }, title: ['Reimers übt', 'Reimers is practising'],
    lines: [
      ['tell', 'Sechs Uhr früh. Reimers, allein, elf Meter. Er trifft den Besen, den er ins Tor gestellt hat.', 'Six in the morning. Reimers, alone, twelve yards out. He hits the broom he has stood in goal.'],
      ['reimers', 'Ich bin siebzig. Ich werde besser.', 'I’m seventy. I’m getting better.'],
    ],
    choices: [
      { text: ['Ins Tor gehen', 'Go in goal'], then: [{ mood: 8 }, { strength: -2 }], lines: [['reimers', 'Nicht absichtlich durchlassen!', 'Don’t let them in on purpose!'], ['hero', 'Mache ich nicht.', 'I’m not.']] },
      { text: ['Dir seinen Anlauf abschauen', 'Copy his run-up'], then: [{ grow: 'hero', key: 'shooting', by: 2 }], lines: [['reimers', 'Kurz. Und nicht denken. Gedacht habe ich fünfzig Jahre.', 'Short. And don’t think. I’ve done fifty years of thinking.']] },
    ],
  },
  {
    id: 'r-reimers-quiet', moment: 'event', once: true, weight: 6, when: { year: [3, 5], flag: 'reimers-quiet' }, title: ['Spind 11 ist leer', 'Locker 11 is empty'],
    lines: [
      ['reimers', 'Seit du die Schuhe hast, ist da Platz. Ich wusste gar nicht, wie tief der ist.', 'Since you took the boots there’s room in there. I never knew how deep it was.'],
      ['hero', 'Was kommt hinein?', 'What’s going in?'],
      ['reimers', 'Nichts. Ich mache ihn ab und zu auf.', 'Nothing. I just open it now and then.'],
    ],
    then: [{ mood: 7 }, { strength: 4 }],
  },
  {
    id: 'r-captain', moment: 'event', once: true, weight: 7, when: { year: [4, 5], flag: 'captain', gone: ['hinnerk'] }, title: ['Post vom Kran', 'Post from the crane'],
    lines: [
      ['jupp', 'Eine Karte. Von Hinnerk. Er hat sie mir gegeben, damit ich sie einwerfe und dir dann bringe.', 'A postcard. From Hinnerk. He gave it to me so I could post it and then bring it to you.'],
      ['hinnerk', '„Kapitän sein heißt: zuletzt duschen. Mehr ist es nicht. Mehr ist es wirklich nicht. H.“', '“Being captain means showering last. That’s all it is. That really is all it is. H.”'],
    ],
    choices: [
      { text: ['Zuletzt duschen', 'Shower last'], then: [{ trust: 'arne', by: 4 }, { trust: 'ole', by: 4 }, { trust: 'bashir', by: 4 }, { strength: -2 }], lines: [['tell', 'Das Wasser ist kalt. Alle haben gewartet, ob du es sagst. Du sagst nichts.', 'The water is cold. They all waited to see if you would say so. You say nothing.']] },
      { text: ['Ihm zurückschreiben', 'Write back'], then: [{ mood: 7 }], lines: [['jupp', 'Bringe ich hin. Er sitzt ja nur vierzig Meter über mir.', 'I’ll take it. He’s only forty metres above me.']] },
    ],
  },
  {
    id: 'r-pen-back', moment: 'event', once: true, weight: 6, when: { year: [4, 5], flag: 'pen-back' }, title: ['Der Mann kommt wegen des Klemmbretts', 'The man comes back for his clipboard'],
    lines: [
      ['tell', 'Der Mann vom Verein holt sein Klemmbrett. Er schaut dem Training zu. Er setzt sich.', 'The man from the club has come for his clipboard. He watches training. He sits down.'],
      ['gustl', 'Kantine ist links.', 'Canteen’s on the left.'],
    ],
    choices: [
      { text: ['Ihm einen Teller Linsen hinstellen', 'Put a plate of lentils in front of him'], then: [{ mood: 5 }, { bricks: 2 }], lines: [['tell', 'Er schreibt etwas auf und reißt es wieder ab. Dann isst er auf. Beim Abschied fehlt ihm das Klemmbrett schon wieder.', 'He writes something down and tears it off again. Then he finishes his plate. When he leaves, the clipboard is missing again.']] },
      { text: ['Ihn nach Tipps fragen', 'Ask him for advice'], then: [{ grow: 'ATT', key: 'shooting', by: 1 }, { grow: 'MID', key: 'passing', by: 1 }], lines: [['tell', 'Er hat viele. Drei davon stimmen.', 'He has a lot of it. Three pieces are right.']] },
    ],
  },
  {
    id: 'r-bakery-here', moment: 'event', once: true, weight: 7, when: { year: [4, 5], flag: 'bakery-here', here: ['momo'] }, title: ['Ofen vorn, Fenster zur 9', 'Oven in front, window on the 9'],
    lines: [
      ['tell', 'Um vier brennt Licht im Wartehäuschen. Um fünf steht eine Schlange bis zum Elfmeterpunkt.', 'At four there is a light in the shelter. At five the queue reaches the penalty spot.'],
      ['momo', 'Ich schlafe nicht mehr im Stehen. Ich habe jetzt einen Stuhl.', 'I don’t sleep standing up any more. I’ve got a chair now.'],
    ],
    then: [{ trust: 'momo', by: 8 }, { strength: 12 }, { bricks: 1 }],
  },
  {
    id: 'r-bakery-uptown', moment: 'event', once: true, weight: 7, when: { year: [4, 5], flag: 'bakery-uptown', gone: ['momo'] }, title: ['Ein Paket, noch warm', 'A parcel, still warm'],
    lines: [
      ['jupp', 'Eilsendung. Ich bin gerannt. Es duftet durch die Pappe.', 'Express delivery. I ran. You can smell it through the cardboard.'],
      ['momo', '„Elf. Eins ist immer für den, der gerade fehlt. M.“', '“Eleven. One is always for whoever’s missing. M.”'],
    ],
    then: [{ strength: 8 }, { mood: 6 }],
  },
  {
    id: 'r-quast', moment: 'event', once: true, weight: 6, when: { year: 5, flag: 'quast-stood-up' }, title: ['Paragraf 2', 'Section 2'],
    lines: [
      ['quast', 'Seit ich den ersten Paragrafen erfunden habe, schlafe ich schlecht und gut.', 'Since I invented Section 1 I have been sleeping badly, and well.'],
      ['hero', 'Gibt es einen zweiten?', 'Is there a second one?'],
      ['quast', '„Wer hier aussteigt, darf bleiben.“ Er ist noch im Entwurf.', '“Whoever gets off here may stay.” It is still in draft.'],
    ],
    choices: [
      { text: ['Ihn groß über die Tür malen', 'Paint it in big letters over the door'], then: [{ mood: 8 }, { marks: -2 }], lines: [['quast', 'Die Leerzeichen sind unregelmäßig. Lassen Sie es so.', 'The spacing is uneven. Leave it as it is.']] },
      { text: ['Ihn abstimmen lassen', 'Put it to the vote'], then: [{ marks: 8 }, { mood: 3 }], lines: [['tell', 'Einstimmig. Eine Enthaltung. Bashir hatte nur die Hand nicht frei.', 'Unanimous. One abstention. Bashir just did not have a hand free.']] },
    ],
  },
  {
    id: 'r-everyone', moment: 'event', once: true, weight: 6, when: { year: 5, flag: 'call-everyone' }, title: ['Jupps Adressbuch', 'Jupp’s address book'],
    lines: [
      ['jupp', 'Ich habe allen geschrieben, die je hier waren. Zweihundertvier Karten. Ich habe sie auch selbst zugestellt.', 'I wrote to everyone who was ever here. Two hundred and four cards. I delivered them myself too.'],
      ['hero', 'Und wie viele kommen?', 'And how many are coming?'],
      ['jupp', 'Da fragst du den Falschen. Ich bringe nur hin.', 'You’re asking the wrong man. I only do delivery.'],
    ],
    choices: [
      { text: ['Zweihundert Stühle suchen', 'Look for two hundred chairs'], then: [{ bricks: 2 }, { strength: -5 }], lines: [['onno', 'Ich habe hundertsechzig. Frag nicht, wo gerade keiner sitzen kann.', 'I’ve got a hundred and sixty. Don’t ask where nobody can sit down right now.']] },
      { text: ['Ein Ehemaligentraining machen', 'Hold an old boys’ session'], then: [{ grow: 'all', key: 'passing', by: 1 }, { mood: 4 }], lines: [['tell', 'Ein Siebzigjähriger tunnelt Luca. Luca verbeugt sich.', 'A seventy-year-old nutmegs Luca. Luca bows.']] },
    ],
  },
  {
    id: 'r-only-us', moment: 'event', once: true, weight: 6, when: { year: 5, flag: 'only-us' }, title: ['Die, die da sind', 'The ones who are here'],
    lines: [
      ['tell', 'Gustl hat ein Schild gemacht. „Anwesend“ steht darauf. Er hat es sich umgehängt.', 'Gustl has made a sign. It says “Present”. He is wearing it round his neck.'],
      ['gustl', 'Fünfzehn Jahre Abendklasse. Ich kann nicht viel. Aber das kann ich.', 'Fifteen years of evening class. I can’t do much. But this I can do.'],
    ],
    then: [{ trust: 'gustl', by: 8 }, { mood: 7 }],
  },
  {
    id: 'r-studied', moment: 'event', once: true, weight: 5, when: { year: [1, 3], flag: 'studied-voigt' }, title: ['Standfuß', 'Standing foot'],
    lines: [
      ['hero', 'Voigt schaut auf den Standfuß. Ich stelle ihn nach rechts und schieße nach links.', 'Voigt watches the standing foot. I’ll point it right and shoot left.'],
      ['luca', 'Das geht anatomisch nur einmal.', 'Anatomically, that only works once.'],
    ],
    choices: [
      { text: ['Üben, bis es zweimal geht', 'Practise until it works twice'], then: [{ grow: 'hero', key: 'shooting', by: 2 }, { strength: -5 }], lines: [['tell', 'Es geht jetzt viermal. Treppen gehen gerade nicht.', 'It now works four times. Stairs do not, for the moment.']] },
      { text: ['Es der ganzen Mannschaft zeigen', 'Show the whole team'], then: [{ grow: 'ATT', key: 'shooting', by: 1 }, { grow: 'MID', key: 'shooting', by: 1 }], lines: [['gustl', 'Ich habe zwei Standfüße.', 'I’ve got two standing feet.']] },
    ],
  },
  {
    id: 'r-roll', moment: 'event', once: true, weight: 5, when: { year: [1, 5], flag: 'roll-shared' }, title: ['Ein Besteller in Blau', 'A customer in blue'],
    lines: [
      ['tell', 'Vor der Bäckerei steht Voigt und liest den Aushang. Es ist die Liste der Allergene.', 'Voigt is standing outside the bakery, reading the notice. It is the list of allergens.'],
      ['voigt', 'Ich bin zufällig zu weit gefahren.', 'I happened to miss my stop.'],
    ],
    choices: [
      { text: ['Ihm eine Tüte mitgeben', 'Give him a bag to take home'], then: [{ respect: 8 }], lines: [['voigt', 'Für die Mannschaft. Die Abwehr hat ein Recht darauf.', 'For the team. The defence has a right to them.']] },
      { text: ['„Kommst du mit rein?“', '“Coming in?”'], then: [{ respect: 4 }, { mood: 5 }], lines: [['tell', 'Er schaut durch die Scheibe. Drinnen sitzt Reimers. Voigt nimmt die nächste Bahn.', 'He looks through the window. Reimers is sitting inside. Voigt takes the next tram.']] },
    ],
  },
  {
    id: 'r-hook', moment: 'event', once: true, weight: 6, when: { year: [2, 5], flag: 'hook-free', gone: ['kaan'] }, title: ['Der Haken wird abgestaubt', 'The hook gets dusted'],
    lines: [
      ['tell', 'Reimers staubt Kaans Haken ab. Er tut es jede Woche, wenn er glaubt, dass keiner da ist.', 'Reimers dusts Kaan’s hook. He does it every week when he thinks nobody is there.'],
      ['reimers', 'Haken rosten, wenn nichts dranhängt.', 'Hooks rust when nothing hangs on them.'],
    ],
    then: [{ mood: 5 }],
  },
  {
    id: 'r-sorry', moment: 'event', once: true, weight: 6, when: { flag: 'sorry-voigt' }, title: ['Ein Handschuh in der Post', 'A glove in the post'],
    lines: [
      ['jupp', 'Kein Absender. Ein Torwarthandschuh. Der linke.', 'No sender. One goalkeeper’s glove. The left one.'],
      ['luca', 'Mit Zettel: „Den rechten gibt es, wenn ihr mich schlagt.“', 'With a note: “You’ll get the right one when you beat me.”'],
    ],
    then: [{ respect: 6 }, { grow: 'GK', key: 'goalkeeping', by: 1 }, { mood: 4 }],
  },
  {
    id: 'r-tore-up', moment: 'event', once: true, weight: 9, when: { year: 5, flag: 'tore-up' }, title: ['Der Speiseplan hängt', 'The menu is up'],
    lines: [
      ['tell', 'Wo der Vertrag hing, hängt jetzt: Montag Linsen, Dienstag Linsen, Mittwoch Überraschung.', 'Where the contract used to hang it now says: Monday lentils, Tuesday lentils, Wednesday surprise.'],
      ['gustl', 'Mittwoch sind es Linsen.', 'Wednesday’s lentils.'],
    ],
    then: [{ strength: 8 }, { mood: 6 }],
  },
];
