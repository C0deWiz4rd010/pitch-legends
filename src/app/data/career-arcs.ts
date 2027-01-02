import type { ArcId, ArcStage } from '../core/career/story-arcs';

type Pair = readonly [de: string, en: string];
export interface ArcText { title: Pair; ask: readonly Pair[]; yes: Pair; no: Pair; on: Partial<Record<ArcStage, Pair>>; /** Something the man says later, when he remembers. */ later: Partial<Record<'kept' | 'broken' | 'refused', Pair>> }

/** {name} is the man, {other} the second one in the story, {n} how often, {w} the number of matches there are for it. */
export const ARC_TEXT: Record<ArcId, ArcText> = {
  note: {
    title: ['Der Zettel im Spind', 'The note in the locker'],
    ask: [['In deinem Fach liegt ein Zettel, zweimal gefaltet. Darauf steht: „{n} Spiele von Anfang an. Dann frage ich nie wieder.“ Unterschrift: {name}.', 'There is a note in your pigeonhole, folded twice. It says: “{n} starts. Then I’ll never ask again.” Signed: {name}.'], ['{name} steht draußen und tut, als würde er seine Schuhe binden. Seit zehn Minuten.', '{name} is outside pretending to tie his boots. He has been at it for ten minutes.']],
    yes: ['Versprochen. {n} der nächsten {w} Spiele.', 'You have my word. {n} of the next {w} matches.'],
    no: ['Jetzt noch nicht. Ich sage es dir lieber gleich.', 'Not yet. I would rather tell you now.'],
    on: {
      kept: ['{name} hat den Zettel zurückgeholt. Er klebt jetzt in seinem Spind, und darunter steht: „Hat geklappt.“', '{name} has taken his note back. It is taped inside his locker now, and below it: “It worked.”'],
      broken: ['Im Fach liegt wieder ein Zettel. Diesmal ist er leer.', 'There is another note in your pigeonhole. This one is blank.'],
      gone: ['{name} ist weg. Den Zettel hat er mitgenommen, den Stift hat er dagelassen.', '{name} has gone. He took the note and left the pen.'],
    },
    later: { kept: ['{name} faltet der neuen Nummer 30 einen Zettel vor. Zweimal, das ist wichtig.', '{name} shows the new number 30 how to fold a note. Twice, that matters.'], broken: ['{name} grüßt. Mehr nicht.', '{name} nods. Nothing more.'], refused: ['{name} war heute der Letzte auf dem Platz. Er hat das Licht ausgemacht und nichts gesagt.', '{name} was last off the pitch today. He turned out the lights and said nothing.'] },
  },
  farewell: {
    title: ['Der letzte Haken', 'The last hook'],
    ask: [['{name} ist {age}. Er legt dir seinen Schlüssel auf den Tisch. „Im Sommer brauche ich den nicht mehr. Bis dahin will ich noch {n}-mal hören, wie mein Name über den Platz geht.“', '{name} is {age}. He puts his key on your desk. “I won’t need it after the summer. Until then I want to hear my name over the speakers {n} more times.”'], ['„Ich frage nicht für mich“, sagt {name}. „Ich frage für meinen Vater. Der hat die Karten schon.“', '“I’m not asking for myself,” says {name}. “I’m asking for my father. He has already bought the tickets.”']],
    yes: ['Du hörst ihn {n}-mal. Behalte den Schlüssel so lange.', 'You will hear it {n} times. Keep the key until then.'],
    no: ['Ich stelle auf, wer gerade gut ist. Auch im letzten Jahr.', 'I pick whoever is in form. In a last season too.'],
    on: {
      kept: ['{n}-mal sein Name. Beim letzten Mal ist der Sprecher heiser geworden. {name} hängt den Schlüssel selbst ans Brett.', 'His name, {n} times. At the last one the announcer lost his voice. {name} hangs the key on the board himself.'],
      broken: ['Der Schlüssel von {name} kam mit der Post. Ohne Brief.', '{name}’s key came by post. No letter.'],
      gone: ['{name} hat anderswo aufgehört. Der Haken am Brett ist frei, aber keiner nimmt ihn.', '{name} finished somewhere else. His hook on the board is free, but nobody takes it.'],
    },
    later: { kept: ['Beim Heimspiel sitzen {name} und sein Vater in Reihe drei. Beide wissen alles besser.', '{name} and his father sit in row three at the home game. They both know better.'], broken: ['{name} war in der Stadt. Zum Platz kam er nicht.', '{name} was in town. He did not come to the ground.'], refused: ['{name} trainiert, als hätte er noch zehn Jahre. Vielleicht ist das seine Antwort.', '{name} trains as if he had ten years left. Perhaps that is his answer.'] },
  },
  feud: {
    title: ['Zwei Stühle', 'Two chairs'],
    ask: [['{name} und {other} reden seit dem Trainingslager nicht mehr. Es ging um einen Stuhl. {name} sagt: „Stell uns {n}-mal zusammen auf. Entweder es hilft oder einer geht.“', '{name} and {other} have not spoken since the training camp. It was about a chair. {name} says: “Play us together {n} times. Either it helps or one of us goes.”'], ['{name} lässt ausrichten, dass {other} den Ball auch mal abgeben könnte. {other} lässt ausrichten, dass er das gehört hat. Beide stehen vor dir.', '{name} would like it passed on that {other} might release the ball now and then. {other} would like it passed on that he heard. They are both standing in front of you.']],
    yes: ['{n}-mal zusammen, von Anfang an. Und den Stuhl nehme ich.', '{n} starts together. And I am taking the chair.'],
    no: ['Klärt das selbst. Ihr seid erwachsen.', 'Sort it out yourselves. You are grown men.'],
    on: {
      kept: ['{name} hat heute auf {other} gewartet. Mit zwei Bechern. Gesagt hat keiner was, das können sie jetzt gemeinsam.', '{name} waited for {other} today. With two cups. Nobody said a word, which is now something they do together.'],
      broken: ['{name} sitzt jetzt am anderen Ende der Kabine. {other} hat zwei Stühle und keinen Spaß daran.', '{name} now sits at the far end of the changing room. {other} has two chairs and no joy of them.'],
      gone: ['Von den beiden ist nur einer übrig. Er hat den Stuhl stehen lassen.', 'Only one of the two is left. He has not moved the chair.'],
    },
    later: { kept: ['{name} und {other} streiten wieder. Diesmal darüber, wer angefangen hat, sich zu vertragen.', '{name} and {other} are arguing again. This time about who made peace first.'], broken: ['{other} hat einen Stuhl verschenkt. Nicht an {name}.', '{other} has given one chair away. Not to {name}.'], refused: ['{name} und {other} haben es selbst geklärt. Auf dem Parkplatz, mit Elfmetern.', '{name} and {other} sorted it out themselves. In the car park, with penalties.'] },
  },
};
