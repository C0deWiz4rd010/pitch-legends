import type { Pair } from '../core/career/people-log';
import type { RivalCause } from '../core/career/personal-rivals';

/**
 * {name} is the rival, {ours} the man of ours it happened to, {n} a number. Lines with {ours} are left out once he has gone, so every list needs
 * enough without him. `fresh` is for the next meeting after the deed, `since` has to stay true for ever: no "last time" there.
 */
export const RIVAL_TEXT: Record<RivalCause, { news: readonly Pair[]; fresh: readonly Pair[]; since: readonly Pair[] }> = {
  brace: {
    news: [
      ['{n} Tore von {name}, und danach tauschte er das Trikot. Mit {ours}.', '{n} goals from {name}, and afterwards he swapped shirts. With {ours}.'],
      ['{n} Tore von {name}. Den Namen merken wir uns.', '{n} goals from {name}. We will remember the name.'],
      ['Wir hatten einen Plan gegen {name}. Er hatte {n} Tore gegen uns.', 'We had a plan against {name}. He had {n} goals against us.'],
      ['{n}-mal {name}. Unser Stadionheft nennt ihn jetzt „der da“.', '{name}, {n} times. Our programme now calls him “that one”.'],
      ['{name}, {n} Tore. {ours} sagt, der Ball habe geflattert. Der Ball sagt nichts.', '{name}, {n} goals. {ours} says the ball swerved. The ball has no comment.'],
      ['{name} traf {n}-mal. Am Ende jubelte er nur noch aus Höflichkeit.', '{name} scored {n}. By the end he was only celebrating to be polite.'],
    ],
    fresh: [
      ['Beim letzten Mal hat er {n}-mal gegen uns getroffen.', 'Last time he scored {n} against us.'],
      ['Letztes Mal {n} Tore. Er will wissen, ob wir wieder so stehen.', 'Last time: {n} goals. He wants to know whether we will be standing like that again.'],
      ['{n} Tore beim letzten Mal. {ours} hat das Video gelöscht.', '{n} goals last time. {ours} has deleted the video.'],
      ['Letztes Mal {n} Tore. Der Stadionsprecher muss seinen Namen nicht mehr üben.', 'Last time: {n} goals. The announcer no longer needs to practise his name.'],
      ['Letztes Mal {n} Tore. Heute stehen wir enger. Auf dem Mannschaftsfoto klappt es schon.', 'Last time: {n} goals. Today we are staying tighter. It already works in the team photo.'],
    ],
    since: [
      ['{ours} hat nachgesehen, wohin er schießt. Überallhin.', '{ours} has looked up where he puts them. Everywhere.'],
      ['{n} Tore in einem Spiel gegen uns. Er erwähnt es gern.', '{n} goals in one match against us. He likes to mention it.'],
      ['Wir haben wieder einen Plan gegen ihn. Es ist der alte.', 'We have a plan against him again. It is the old one.'],
      ['Er trifft gern gegen uns. Wir haben ihn gebeten, sich ein anderes Hobby zu suchen.', 'He likes scoring against us. We have asked him to find another hobby.'],
    ],
  },
  late: {
    news: [
      ['{name}, Minute {n}. Die Hälfte war schon unter der Dusche.', '{name}, minute {n}. Half of us were already in the shower.'],
      ['In Minute {n} schlug {name} zu. Danach kam nichts mehr.', '{name} struck in minute {n}. Nothing came after that.'],
      ['Bis Minute {n} war es ein ordentliches Spiel. Dann traf {name}.', 'Until minute {n} it was a decent match. Then {name} scored.'],
      ['{name}, Minute {n}. {ours} hatte einen Handschuh schon aus.', '{name}, minute {n}. {ours} already had one glove off.'],
      ['Minute {n}, {name}. Unser Zeugwart hat das Radio ausgemacht.', 'Minute {n}, {name}. Our kit man switched off the radio.'],
      ['{name} trifft in Minute {n}. Sogar die Anzeigetafel wollte es nicht glauben.', '{name} scores in minute {n}. Even the scoreboard did not want to believe it.'],
    ],
    fresh: [
      ['Letztes Mal traf er in Minute {n}. Mehr muss man nicht sagen.', 'Last time he scored in minute {n}. That is all anyone needs to say.'],
      ['Beim letzten Mal traf er erst in Minute {n}. Heute will er früher Feierabend.', 'Last time he did not score until minute {n}. Today he wants to get home early.'],
      ['Letztes Mal Minute {n}. {ours} lässt die Handschuhe heute bis zum Duschen an.', 'Last time: minute {n}. {ours} is keeping his gloves on until the shower.'],
    ],
    since: [
      ['Minute {n}. Die Zahl sagt in der Kabine keiner mehr laut.', 'Minute {n}. Nobody in the dressing room says that number aloud any more.'],
      ['Wir spielen heute bis zum Schluss. Er auch.', 'We will play to the end today. So will he.'],
      ['Ab Minute 80 schauen alle auf ihn. Vorher schaut er auf die Uhr.', 'From minute 80 everyone watches him. Before that he watches the clock.'],
    ],
  },
  wall: {
    news: [
      ['{name} hat {n} Bälle gehalten. Einen davon hat keiner gesehen, auch er nicht.', '{name} saved {n}. One of them nobody saw, himself included.'],
      ['{n} Paraden. {ours} träumt jetzt von den Handschuhen von {name}.', '{n} saves. {ours} now dreams about {name}’s gloves.'],
      ['Wir haben {n}-mal bei {name} angeklopft. Er war zu Hause.', 'We knocked on {name}’s door {n} times. He was in.'],
      ['{n} Paraden von {name}. {ours} hat sich am Ende bei ihm entschuldigt.', '{n} saves from {name}. In the end {ours} apologised to him.'],
      ['{name} hielt {n} Bälle. Gegen Ende wirkte er gelangweilt.', '{name} saved {n}. Towards the end he looked bored.'],
      ['{n}-mal stand {name} im Weg. Man könnte meinen, er macht das beruflich.', '{name} got in the way {n} times. You would think he does it for a living.'],
    ],
    fresh: [
      ['{n} Paraden beim letzten Mal. {ours} will eine Rechnung begleichen.', '{n} saves last time. {ours} has a score to settle.'],
      ['Letztes Mal hielt er {n} Bälle. Seitdem suchen wir neue Ecken.', 'Last time he saved {n}. We have been looking for new corners since.'],
      ['Letztes Mal {n} Paraden. Unser Co-Trainer schlägt vor, danebenzuzielen.', 'Last time: {n} saves. Our assistant suggests aiming wide.'],
    ],
    since: [
      ['Flach, hoch, in die Mitte: haben wir bei ihm alles schon versucht.', 'Low, high, down the middle: we have tried them all on him.'],
      ['An ihm sind schon {n} gute Ideen an einem Tag gescheitert.', 'He once stopped {n} good ideas of ours in a single day.'],
      ['{ours} hat ihm die Handschuhe noch nicht verziehen.', '{ours} has not forgiven him for those gloves yet.'],
    ],
  },
  spell: {
    news: [
      ['{name} war der beste Mann auf dem Platz. Leider keiner von uns.', '{name} was the best man on the pitch. Sadly, not one of ours.'],
      ['Gegen {name} half heute nur der Abpfiff.', 'Only the final whistle was any help against {name} today.'],
      ['{name} war überall. {ours} hat ihn trotzdem nicht gefunden.', '{name} was everywhere. {ours} still could not find him.'],
      ['{name} spielte, als gehörte ihm der Platz. Wir haben im Grundbuch nachgesehen.', '{name} played as if he owned the pitch. We have checked the deeds.'],
      ['{ours} sollte {name} beschatten. Gesehen hat er vor allem seinen Rücken.', '{ours} was meant to shadow {name}. What he mostly saw was his back.'],
      ['Alle wollten nach dem Spiel ein Wort mit {name} reden. Wir ein anderes.', 'Everyone wanted a word with {name} afterwards. Ours was a different one.'],
    ],
    fresh: [
      ['Letztes Mal war er der Beste auf dem Platz. Er weiß es noch.', 'He was the best man on the pitch last time. He remembers.'],
      ['Beim letzten Mal war er überall. Heute zählen wir vorher durch.', 'Last time he was everywhere. Today we are doing a head count first.'],
      ['Letztes Mal war er der Beste. {ours} schläft seitdem bei Licht.', 'Last time he was the best of all. {ours} has slept with the light on since.'],
    ],
    since: [
      ['{ours} will ihn heute decken. Darum gebeten hat ihn keiner.', '{ours} wants to mark him today. Nobody asked him to.'],
      ['Man darf ihn nicht aus den Augen lassen. Mitspielen soll man aber auch.', 'You must not take your eyes off him. You are also supposed to play.'],
      ['Er war schon einmal der Beste auf dem Platz, und wir standen auch darauf.', 'He has been the best man on a pitch before, and we were standing on it too.'],
    ],
  },
};

/**
 * What everybody remembers about a rival: seen once when he became one, and from then on again and again. Nothing here may be something one could
 * look up in the match, only what happens around it.
 */
export const RIVAL_HABITS: readonly { id: string; first: Pair; later: readonly Pair[] }[] = [
  { id: 'sandwich', first: ['Nach dem Abpfiff aß er im Mittelkreis ein Käsebrot.', 'After the whistle he ate a cheese sandwich in the centre circle.'], later: [['Das Käsebrot hat er wieder dabei.', 'He has brought the cheese sandwich again.'], ['Er fragt, ob der Mittelkreis nach dem Spiel frei ist. Wegen des Käsebrots.', 'He is asking whether the centre circle is free afterwards. For the sandwich.']] },
  { id: 'posts', first: ['Danach bedankte er sich bei beiden Pfosten.', 'Afterwards he thanked both posts.'], later: [['Die Pfosten hat er schon begrüßt.', 'He has already said hello to the posts.'], ['Den Pfosten hat er wieder die Hand gegeben. Der Latte nicht.', 'He has shaken hands with the posts again. Not with the bar.']] },
  { id: 'uncle', first: ['Sein Onkel saß in unserem Block und klatschte höflich.', 'His uncle sat among our fans and clapped politely.'], later: [['Sein Onkel sitzt wieder in unserem Block. Er hat Freunde mitgebracht.', 'His uncle is sitting among our fans again. He has brought friends.'], ['Sein Onkel trägt jetzt unseren Schal. Ihm sei kalt, sagt er.', 'His uncle wears our scarf now. He says he was cold.']] },
  { id: 'notebook', first: ['Hinterher schrieb er etwas in ein kleines Heft.', 'Afterwards he wrote something in a small notebook.'], later: [['Das kleine Heft ist wieder dabei. Es ist dicker geworden.', 'The small notebook is back. It has grown thicker.'], ['In seinem kleinen Heft haben wir jetzt ein eigenes Kapitel.', 'We now have a chapter of our own in his small notebook.']] },
  { id: 'folding', first: ['Hinterher zeigte er unserem Zeugwart, wie man Trikots faltet.', 'Afterwards he showed our kit man how to fold a shirt.'], later: [['Unser Zeugwart faltet die Trikots jetzt so, wie er es ihm gezeigt hat.', 'Our kit man now folds the shirts the way he showed him.'], ['Er hat wieder nach unserem Zeugwart gefragt. Es geht um Socken.', 'He has asked for our kit man again. It is about socks.']] },
  { id: 'tune', first: ['Dabei pfiff er die ganze Zeit ein Kinderlied.', 'He was whistling a nursery rhyme the whole time.'], later: [['Er pfeift wieder das Kinderlied. Unsere Bank summt schon mit.', 'He is whistling the nursery rhyme again. Our bench is humming along.'], ['Das Kinderlied hat jetzt eine zweite Strophe.', 'The nursery rhyme has a second verse now.']] },
  { id: 'sorry', first: ['Entschuldigt hat er sich auch, bei jedem einzeln.', 'He did apologise, to each of us in turn.'], later: [['Er hat sich schon mal vorsorglich entschuldigt.', 'He has apologised in advance.'], ['Er entschuldigt sich wieder bei allen. Angefangen hat er beim Busfahrer.', 'He is apologising to everyone again. He started with the bus driver.']] },
  { id: 'names', first: ['Unsere Namen hat er sich nicht gemerkt.', 'He did not catch our names.'], later: [['Er nennt uns weiter „die anderen“.', 'He still calls us “the other lot”.'], ['Unsere Namen kennt er immer noch nicht. Die Schuhgrößen schon.', 'He still does not know our names. He knows our shoe sizes.']] },
  { id: 'postcard', first: ['Er versprach uns eine Postkarte.', 'He promised us a postcard.'], later: [['Die Postkarte kam an. Vorn das Meer, hinten das Ergebnis.', 'The postcard arrived. The sea on the front, the score on the back.'], ['Die nächste Postkarte hat er schon frankiert.', 'He has already put a stamp on the next postcard.']] },
  { id: 'weather', first: ['Nach dem Spiel gefragt, sprach er lange über das Wetter.', 'Asked about the match, he talked about the weather at length.'], later: [['Nach uns gefragt, sprach er wieder über das Wetter.', 'Asked about us, he talked about the weather again.'], ['Mit dem Wetter hat er bisher übrigens immer recht gehabt.', 'He has been right about the weather so far, by the way.']] },
  { id: 'boots', first: ['Seine Schuhe waren danach noch sauber.', 'His boots were still clean afterwards.'], later: [['Seine Schuhe glänzen schon wieder. Das ist Absicht.', 'His boots are shining again. He does it on purpose.'], ['Diesmal hat er seiner ganzen Mannschaft die Schuhe geputzt.', 'This time he has polished his whole team’s boots.']] },
  { id: 'nap', first: ['In der Halbzeit soll er geschlafen haben.', 'They say he slept through half-time.'], later: [['In der Halbzeit will er wieder schlafen. Das Kissen ist dabei.', 'He plans to sleep through half-time again. He has brought the pillow.'], ['Sein Kissen hat jetzt eine eigene Rückennummer.', 'His pillow has a shirt number of its own now.']] },
];

/** When it took a second deed: the first one was this season in week {w}, or the season before. */
export const RIVAL_SECOND: Record<'week' | 'season', Pair> = { week: ['In Woche {w} war er es auch schon.', 'It was him in week {w}, too.'], season: ['Letzte Saison war er es auch schon.', 'It was him last season, too.'] };

export const RIVAL_TITLES: Record<'named' | 'again' | 'beaten' | 'quits' | 'joined' | 'left', Pair> = {
  named: ['Ein Name zum Merken', 'A name to remember'],
  again: ['Schon wieder er', 'Him again'],
  beaten: ['Diesmal nicht', 'Not this time'],
  quits: ['Quitt', 'Even'],
  joined: ['Ein neuer Kollege', 'A new colleague'],
  left: ['Weg ist er', 'Gone'],
};
export const RIVAL_ENDS: Record<'beaten' | 'quits' | 'joined' | 'left', readonly Pair[]> = {
  beaten: [
    ['Heute nicht, {name}.', 'Not today, {name}.'],
    ['{name} gab nach dem Abpfiff {ours} die Hand. Lange.', '{name} shook {ours}’s hand after the whistle. For a long time.'],
    ['{name} blieb stumm. Das ist neu.', '{name} had nothing to say. That is new.'],
    ['Von {name} war heute wenig zu sehen. Wir haben gern hingeschaut.', 'There was not much to see of {name} today. We enjoyed watching it.'],
    ['Gewonnen, und zwar gegen {name}. In der Kabine wurde gesungen, leider laut.', 'A win, and against {name} too. There was singing in the dressing room, unfortunately loud.'],
    ['{name} ging als Erster in die Kabine. {ours} hielt ihm die Tür auf.', '{name} was first down the tunnel. {ours} held the door for him.'],
  ],
  quits: [
    ['{name} und wir sind quitt. Beide Seiten tun, als hätten sie nicht mitgezählt.', '{name} and we are even. Both sides pretend not to have counted.'],
    ['Wieder gewonnen. {ours} grüßt {name} jetzt sogar.', 'Another win. {ours} even says hello to {name} now.'],
    ['Noch ein Sieg, und {name} nickte uns zu. Mehr Frieden wird es nicht.', 'One more win, and {name} gave us a nod. It will not get more peaceful than that.'],
  ],
  joined: [
    ['Ausgerechnet {name} trägt jetzt unser Trikot. {ours} hat ihm den Spind daneben freigeräumt.', '{name}, of all people, wears our shirt now. {ours} has cleared the locker next to his.'],
    ['{name} sitzt jetzt in unserer Kabine. Das Trikot steht ihm. Das ärgert manche.', '{name} sits in our dressing room now. The shirt suits him. Some find that annoying.'],
  ],
  left: [
    ['Von {name} hört man nichts mehr. Wir tun, als wäre das gut so.', 'Nobody hears from {name} any more. We pretend to be glad.'],
    ['{name} steht in keinem Kader mehr. {ours} hat zweimal nachgesehen.', '{name} is not in any squad now. {ours} has checked twice.'],
  ],
};
