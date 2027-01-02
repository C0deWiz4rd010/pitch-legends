import type { Scene } from '../../../core/story/scene';

/**
 * Every summer somebody leaves and leaves something behind. A is the man who goes; he is gone as soon as the answer is given, so what he
 * leaves is never for himself.
 */
const goes = [{ leaves: 'A', why: 'graduated' }] as const;

export const FAREWELLS: readonly Scene[] = [
  {
    id: 'w-boot', moment: 'farewell', cast: [{}], title: ['Ein Schuh', 'One boot'], then: goes,
    lines: [
      ['tell', '{A} hat seinen Spind ausgeräumt. Im Fach liegt nur noch ein Schuh.', '{A} has cleared his locker. All that is left in it is one boot.'],
      ['hero', 'Wo ist der andere?', 'Where’s the other one?'],
      ['A', 'Den habe ich an. Ich gehe ja erst.', 'On my foot. I haven’t left yet.'],
    ],
    choices: [
      { text: ['Den Schuh behalten', 'Keep the boot'], then: [{ grow: 'hero', key: 'shooting', by: 2 }], lines: [['tell', 'Er ist dir zu groß. Im Herbst merkst du, dass man damit besser trifft.', 'It is too big for you. In autumn you notice that it hits the ball better.']] },
      { text: ['Ihm den Schuh hinterherwerfen', 'Throw it after him'], then: [{ mood: 10 }], lines: [['tell', 'Er fängt ihn mit der Brust und spielt ihn zurück. Ihr spielt noch bis zum Dunkelwerden mit einem Schuh.', 'He takes it on his chest and plays it back. You all play on until dark, with a boot.']] },
    ],
  },
  {
    id: 'w-key', moment: 'farewell', cast: [{}], title: ['Der Schlüssel zum Schuppen', 'The key to the shed'], then: goes,
    lines: [
      ['A', 'Hier. Der Schlüssel vom Geräteschuppen. Den hatte ich die ganze Zeit.', 'Here. The key to the equipment shed. I’ve had it all along.'],
      ['hero', 'Wir sind ein Jahr lang über den Zaun geklettert.', 'We’ve been climbing over the fence for a year.'],
      ['A', 'Ich dachte, das gehört zum Training.', 'I thought that was part of training.'],
    ],
    choices: [
      { text: ['Aufschließen', 'Unlock it'], then: [{ bricks: 3 }], lines: [['tell', 'Ein Schlitten, drei Ziegel und ein Zettel: „Bitte abschließen. R.“', 'A sledge, three bricks and a note: “Please lock up. R.”']] },
      { text: ['Weiter über den Zaun klettern', 'Keep climbing the fence'], then: [{ grow: 'all', key: 'physical', by: 1 }], lines: [['reimers', 'Gehört zum Training.', 'Part of training.']] },
    ],
  },
  {
    id: 'w-notebook', moment: 'farewell', cast: [{ group: 'MID' }], title: ['Pässe, die keiner sah', 'Passes nobody saw'], then: goes,
    lines: [
      ['tell', '{A} legt ein Heft auf die Bank. Vierzig Seiten, auf jeder ein Pfeil.', '{A} puts an exercise book on the bench. Forty pages, an arrow on every one.'],
      ['A', 'Das sind die, die ich gesehen und nicht gespielt habe.', 'Those are the ones I saw and didn’t play.'],
    ],
    choices: [
      { text: ['Sie im Mittelfeld nachspielen', 'Have the midfield play them'], then: [{ grow: 'MID', key: 'passing', by: 2 }], lines: [['tell', 'Bis Seite zwölf klappt es. Ab dreizehn steht an jedem Pfeil ein Fragezeichen.', 'It works as far as page twelve. From thirteen on there is a question mark beside every arrow.']] },
      { text: ['Das Heft ins Fundbüro legen', 'Hand the book in at lost property'], then: [{ nextYear: 'find' }], lines: [['reimers', 'Wird getauscht. Kommt im Herbst wieder, sucht euch was aus.', 'We do swaps. Come back in autumn and pick something.']] },
    ],
  },
  {
    id: 'w-scars', moment: 'farewell', cast: [{ group: 'DEF' }], title: ['Wer war das?', 'Who did that?'], then: goes,
    lines: [
      ['tell', '{A} zeigt zum Abschied jede Schramme und nennt den Schuldigen. Bei der letzten zeigt er auf Gustl.', 'By way of goodbye {A} shows every scrape and names the culprit. At the last one he points to Gustl.'],
      ['gustl', 'Der Suppentopf ist von allein umgefallen.', 'The soup pot fell over by itself.'],
    ],
    choices: [
      { text: ['Dir zeigen lassen, wie man danach aufsteht', 'Ask how you get up afterwards'], then: [{ grow: 'DEF', key: 'physical', by: 2 }], lines: [['A', 'Erst fluchen. Dann aufstehen. Andersherum verschwendet man Luft.', 'Swear first. Then get up. The other way round you waste breath.']] },
      { text: ['Ihm eine Suppe ausgeben', 'Buy him a bowl of soup'], then: [{ mood: 9 }], lines: [['tell', 'Gustl trägt sie selbst an den Tisch. Mit beiden Händen und sehr langsam.', 'Gustl carries it to the table himself. With both hands, and very slowly.']] },
    ],
  },
  {
    id: 'w-job', moment: 'farewell', cast: [{}], title: ['Mit Mittagspause', 'Lunch break included'], then: goes,
    lines: [
      ['A', 'Ich habe ab September eine feste Stelle. Mit Mittagspause.', 'I’ve got a steady job from September. Lunch break included.'],
      ['reimers', 'Und was machst du in der Mittagspause?', 'And what will you do in the lunch break?'],
      ['A', 'Aus dem Fenster schauen, ob die 9 kommt.', 'Look out of the window for the 9.'],
    ],
    choices: [
      { text: ['Ihm das Trikot mitgeben', 'Let him keep the shirt'], then: [{ mood: 8 }], lines: [['tell', 'Im Herbst sieht Piet einen Mann im Hemd am Fenster stehen. Darunter schimmert eine Nummer.', 'In autumn Piet sees a man in a white shirt at a window. There is a number showing through it.']] },
      { text: ['Ihn um eine Empfehlung für den Werkraum bitten', 'Ask him to put in a word for the workshop'], then: [{ bricks: 2 }, { nextYear: 'marks' }], lines: [['tell', 'Sein Chef schickt zwei Ziegel und ein Lexikon. Das Lexikon ist vollständig.', 'His boss sends two bricks and an encyclopaedia. The encyclopaedia is complete.']] },
    ],
  },
  {
    id: 'w-report', moment: 'farewell', cast: [{}], title: ['Nicht abgeholt', 'Not collected'], then: goes,
    lines: [
      ['quast', 'Das Zeugnis von {A} liegt seit vierzehn Tagen bei mir. Er geht jeden Morgen daran vorbei.', '{A}’s report has been lying in my office for a fortnight. He walks past it every morning.'],
      ['A', 'Wenn ich es abhole, bin ich fertig.', 'If I collect it, I’m done.'],
    ],
    choices: [
      { text: ['Alle zusammen hingehen', 'All go together'], then: [{ nextYear: 'marks' }, { mood: 4 }], lines: [['tell', 'Quast liest es laut vor, auch die schlechten Fächer. Am Ende klatscht einer, und dann klatscht Quast.', 'Quast reads it aloud, including the bad subjects. At the end somebody claps, and then Quast claps.']] },
      { text: ['Es ihm unter der Tür durchschieben', 'Push it under his door'], then: [{ nextYear: 'find' }], lines: [['tell', 'Am nächsten Morgen liegt etwas unter deiner. Kein Zettel dabei. Die Schrift auf dem Paket kennst du.', 'Next morning there is something under yours. No note. You know the handwriting on the parcel.']] },
    ],
  },
  {
    id: 'w-short', moment: 'farewell', cast: [{}], title: ['Kurz und schmerzlos', 'Short and painless'], then: goes,
    lines: [
      ['tell', '{A} gibt jedem die Hand und geht. Nach zehn Minuten ist er wieder da. Er hat seine Tasse vergessen.', '{A} shakes everybody’s hand and leaves. Ten minutes later he is back. He has forgotten his mug.'],
      ['tell', 'Nach einer Stunde steht er noch einmal da. Diesmal hat er nichts vergessen.', 'An hour later he is back again. This time he has not forgotten anything.'],
    ],
    choices: [
      { text: ['Ihm einen Ball zuspielen', 'Play him a ball'], then: [{ grow: 'all', key: 'passing', by: 1 }], lines: [['tell', 'Es wird ein Kreis, dann zwei Mannschaften, dann Mitternacht.', 'It becomes a circle, then two teams, then midnight.']] },
      { text: ['Die Tasse behalten', 'Keep the mug'], then: [{ mood: 7 }, { strength: 5 }], lines: [['tell', 'Sie steht im Regal bei den Pokalen. Zweite Reihe, aber gespült.', 'It stands on the shelf with the cups. Second row, but washed.']] },
    ],
  },
  {
    id: 'w-gloves', moment: 'farewell', cast: [{ group: 'GK' }], title: ['Handschuhe, gewendet', 'Gloves, inside out'], then: goes,
    lines: [
      ['A', 'Ich war immer der Zweite. Wisst ihr, was man von der Bank aus sieht? Alles.', 'I was always number two. Do you know what you can see from the bench? Everything.'],
      ['hero', 'Und warum sagst du das erst jetzt?', 'And you’re only saying so now?'],
      ['A', 'Hat keiner gefragt. Ihr habt ja immer aufs Tor geschaut.', 'Nobody asked. You were all watching the goal.'],
    ],
    choices: [
      { text: ['Fragen', 'Ask'], then: [{ grow: 'DEF', key: 'defending', by: 1 }, { grow: 'GK', key: 'goalkeeping', by: 2 }], lines: [['tell', 'Er redet zwei Stunden. Danach stehen vier Mann woanders als vorher.', 'He talks for two hours. Afterwards four men are standing somewhere else.']] },
      { text: ['Ihn einmal in Ruhe halten lassen', 'Let him make one save in peace'], then: [{ mood: 10 }], lines: [['tell', 'Alle schießen gleichzeitig. Er hält einen. Er sagt, das war der wichtige.', 'Everybody shoots at once. He saves one. He says it was the important one.']] },
    ],
  },
  {
    id: 'w-front', moment: 'farewell', cast: [{ group: 'ATT' }], title: ['Das letzte Tor', 'The last goal'], then: goes,
    lines: [
      ['tell', '{A} legt sich den Ball auf den Punkt. Leeres Tor, kein Torwart, keine Zuschauer außer euch allen.', '{A} puts the ball on the spot. Empty goal, no keeper, nobody watching except all of you.'],
      ['A', 'Nicht lachen, wenn ich vorbeischieße.', 'No laughing if I miss.'],
      ['tell', 'Er schießt vorbei.', 'He misses.'],
    ],
    choices: [
      { text: ['Nicht lachen', 'Not laugh'], then: [{ grow: 'ATT', key: 'shooting', by: 2 }], lines: [['tell', 'Ihr haltet es vier Sekunden aus. Danach legt er sich den Ball noch zwanzigmal hin, und ihr lernt, wie er trifft, wenn es nicht das letzte ist.', 'You manage four seconds. Then he puts the ball down twenty more times, and you learn how he scores when it is not the last one.']] },
      { text: ['Das Tor verschieben', 'Move the goal'], then: [{ mood: 11 }], lines: [['tell', 'Alle fassen an. Der Ball liegt jetzt drin. Quast trägt ein Tor ein, in die Liste vom nächsten Jahr.', 'Everybody lifts. The ball is in it now. Quast enters one goal in next year’s book.']] },
    ],
  },
  {
    id: 'w-old-hand', moment: 'farewell', weight: 6, cast: [{ written: true }], title: ['Ein blanker Haken', 'A shiny hook'], then: goes,
    lines: [
      ['tell', 'So lange hing die Jacke von {A} an diesem Haken, dass die Farbe ab ist. Heute hängt da nichts.', '{A}’s jacket hung on this hook for so long that the paint has come off. Today there is nothing on it.'],
      ['A', 'Ich bin längst fertig. Mit allen Fächern. Ich habe nur vergessen, es jemandem zu sagen.', 'I finished ages ago. Every subject. I just forgot to tell anybody.'],
      ['quast', 'Mir ist es vor zwei Jahren aufgefallen. Ich habe es für mich behalten.', 'I noticed two years ago. I kept it to myself.'],
    ],
    choices: [
      { text: ['Den Haken frei lassen', 'Leave the hook empty'], then: [{ mood: 10 }], lines: [['tell', 'Im Herbst will ein Neuer seine Jacke daran hängen. Dreizehn Leute räuspern sich.', 'In autumn a new man goes to hang his jacket on it. Thirteen people clear their throats.']] },
      { text: ['Den Haken dem Nächsten geben', 'Give the hook to the next man'], then: [{ nextYear: 'find' }, { mood: 3 }], lines: [['A', 'Gut. Ein Haken will benutzt werden. Und schaut mal in die Jacke vom Nächsten, ich habe ihm was reingetan.', 'Good. A hook wants using. And check the next man’s jacket, I’ve put something in it.']] },
    ],
  },
  {
    id: 'w-letter', moment: 'farewell', weight: 3, cast: [{ written: true }], title: ['Rede, gestrichen', 'Speech, struck out'], then: goes,
    lines: [
      ['tell', '{A} hat eine Rede geschrieben. Er faltet sie auf, schaut drauf, schaut euch an und steckt sie wieder ein.', '{A} has written a speech. He unfolds it, looks at it, looks at you and puts it away again.'],
      ['A', 'Steht nichts drin, was ihr nicht wisst.', 'There’s nothing in it you don’t know.'],
    ],
    choices: [
      { text: ['Ihn zur Bahn bringen, alle', 'Walk him to the tram, all of you'], then: [{ mood: 9 }], lines: [['tell', 'Es sind vierzig Meter. Ihr braucht eine Dreiviertelstunde.', 'It is forty yards. It takes you three quarters of an hour.']] },
      { text: ['Ihm die Rede aus der Jacke ziehen', 'Pull the speech out of his jacket'], then: [{ grow: 'all', key: 'stamina', by: 1 }], lines: [['tell', 'Er rennt. Ihr rennt hinterher, zwei Runden um den Platz, bis keiner mehr kann. Die Rede habt ihr nie gelesen.', 'He runs. You run after him, twice round the pitch, until nobody can go on. You never did read the speech.']] },
    ],
  },
];
