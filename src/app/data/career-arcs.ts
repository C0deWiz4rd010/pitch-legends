import type { Pair } from '../core/career/people-log';
import type { ArcId } from '../core/career/story-arcs';

export interface ArcText {
  title: Pair;
  ask: readonly Pair[]; yes: Pair; no: Pair;
  /** What was agreed, in plain words and without a joke. */
  deal: Pair;
  on: Record<'kept' | 'broken' | 'gone' | 'ignored', readonly Pair[]>;
  /** Something that happens weeks later, when somebody remembers. */
  later: Record<'kept' | 'broken' | 'refused', readonly Pair[]>;
}

/**
 * {name} is the man, {other} the second one in the story, {n} how often, {w} the number of matches there are for it. `gone` is told when he has left
 * us, everything else under `on` while he is still here. In the farewell `kept` and `broken` come later than his last season, `refused` during it.
 */
export const ARC_TEXT: Record<ArcId, ArcText> = {
  note: {
    title: ['Der Zettel im Fach', 'The note in your pigeonhole'],
    ask: [['In deinem Fach liegt ein Zettel, zweimal gefaltet. Darauf steht: „{n} Spiele von Anfang an. Dann frage ich nie wieder.“ Unterschrift: {name}.', 'There is a note in your pigeonhole, folded twice. It says: “{n} starts. Then I’ll never ask again.” Signed: {name}.'], ['{name} steht draußen und tut, als würde er seine Schuhe binden. Seit zehn Minuten. Dann schiebt er einen Zettel unter der Tür durch. Darauf steht nur: „{n}-mal?“', '{name} is outside pretending to tie his boots. He has been at it for ten minutes. Then he pushes a note under the door. All it says is: “{n} times?”']],
    yes: ['Versprochen. {n} der nächsten {w} Spiele.', 'You have my word. {n} of the next {w} matches.'],
    no: ['Jetzt noch nicht. Ich sage es dir lieber gleich.', 'Not yet. I would rather tell you now.'],
    deal: ['{name} steht in {n} der nächsten {w} Spiele in der Startelf', '{name} starts {n} of the next {w} matches'],
    on: {
      kept: [['{name} hat den Zettel zurückgeholt. Er klebt jetzt in seinem Spind, und darunter steht: „Hat geklappt.“', '{name} has taken his note back. It is taped inside his locker now, and below it: “It worked.”'], ['{name} hat den Stift zurückgebracht, mit dem er den Zettel geschrieben hat. Es war deiner.', '{name} has returned the pen he wrote the note with. It was yours.']],
      broken: [['Im Fach liegt wieder ein Zettel von {name}. Diesmal ist er leer.', 'There is another note from {name} in your pigeonhole. This one is blank.'], ['{name} hat den Zettel abgeholt. Er hat nur die Zahl durchgestrichen.', '{name} has collected his note. All he did was cross out the number.']],
      gone: [['{name} ist weg. Den Zettel hat er mitgenommen, den Stift hat er dagelassen.', '{name} has gone. He took the note and left the pen.'], ['{name} ist weg. In seinem Spind klebt noch ein Zettel: „Ist schon gut.“', '{name} has gone. There is still a note in his locker: “Never mind.”']],
      ignored: [['Der Zettel ist nicht mehr im Fach. {name} hat ihn wieder geholt und nichts gesagt.', 'The note has gone from your pigeonhole. {name} took it back and said nothing.']],
    },
    later: {
      kept: [['{name} zeigt den Jüngeren, wie man einen Zettel faltet. Zweimal, das ist wichtig.', '{name} shows the youngsters how to fold a note. Twice, that matters.'], ['Der Zettel von {name} hängt jetzt in einem Rahmen. Der Rahmen war teurer als seine Schuhe.', '{name}’s note hangs in a frame now. The frame cost more than his boots.']],
      broken: [['{name} grüßt. Mehr nicht.', '{name} nods. Nothing more.'], ['{name} faltet in der Pause Papier. Es werden jetzt Flieger.', '{name} folds paper during the break. They are planes now.']],
      refused: [['{name} war heute der Letzte auf dem Platz. Er hat das Licht ausgemacht und nichts gesagt.', '{name} was last off the pitch today. He turned out the lights and said nothing.'], ['{name} war heute eine Stunde vor allen anderen da. Er sagt, sein Wecker gehe vor.', '{name} was here an hour before everyone else today. He says his alarm clock runs fast.']],
    },
  },
  farewell: {
    title: ['Der letzte Haken', 'The last hook'],
    ask: [['{name} ist {age}. Er legt dir seinen Schlüssel auf den Tisch. „Im Sommer höre ich auf, dann brauche ich den nicht mehr. Bis dahin will ich noch {n}-mal hören, wie mein Name über den Platz geht.“', '{name} is {age}. He puts his key on your desk. “I’m stopping in the summer, then I won’t need it. Until then I want to hear my name over the speakers {n} more times.”'], ['„Im Sommer ist Schluss“, sagt {name}. „{n}-mal noch von Anfang an. Ich frage nicht für mich. Ich frage für meinen Vater, der hat die Karten schon.“', '“I’m done in the summer,” says {name}. “{n} more starts. I’m not asking for myself. I’m asking for my father, he has already bought the tickets.”']],
    yes: ['Du hörst ihn {n}-mal. Behalte den Schlüssel so lange.', 'You will hear it {n} times. Keep the key until then.'],
    no: ['Ich stelle auf, wer gerade gut ist. Auch im letzten Jahr.', 'I pick whoever is in form. Even in a final season.'],
    deal: ['{name} steht in {n} der nächsten {w} Spiele in der Startelf. Nach der Saison hört er auf', '{name} starts {n} of the next {w} matches. He retires after the season'],
    on: {
      kept: [['{n}-mal sein Name. Der Sprecher ist jetzt heiser. Den Schlüssel will {name} im Sommer selbst ans Brett hängen.', 'His name, {n} times. The announcer has lost his voice. {name} wants to hang the key on the board himself in the summer.'], ['{name} hat seine {n} Spiele. Sein Vater hat alle Karten aufgehoben und fragt, ob noch eine dazukommt.', '{name} has his {n} matches. His father kept every ticket and is asking whether there will be one more.']],
      broken: [['Der Schlüssel von {name} liegt auf deinem Tisch. Bis zum Sommer klopft er jetzt an.', '{name}’s key is on your desk. Until the summer he is going to knock.'], ['{name} hat seinem Vater die Karten wieder abgenommen. Er sagt, es sei zu windig zum Zuschauen.', '{name} has taken the tickets back from his father. He says it is too windy to watch.']],
      gone: [['{name} hängt seinen Schlüssel jetzt anderswo auf. Sein Haken am Brett ist frei, aber keiner nimmt ihn.', '{name} hangs his key somewhere else now. His hook on the board is free, but nobody takes it.'], ['{name} ist weg. Sein Vater hat die Karten umgetauscht und sich dafür entschuldigt.', '{name} has gone. His father exchanged the tickets and apologised for it.']],
      ignored: [['{name} hat den Schlüssel wieder eingesteckt. „War nur eine Frage“, sagt er.', '{name} has put the key back in his pocket. “I was only asking,” he says.']],
    },
    later: {
      kept: [['Bei den Heimspielen sitzen {name} und sein Vater jetzt in Reihe drei. Beide wissen alles besser.', '{name} and his father sit in row three at the home games now. They both know better.'], ['Der Haken von {name} bleibt frei. Sogar der Putzmann wischt darum herum.', '{name}’s hook stays empty. Even the cleaner works around it.']],
      broken: [['{name} war in der Stadt. Zum Platz kam er nicht.', '{name} was in town. He did not come to the ground.'], ['Auf dem Brett hängt ein Schlüssel zu viel. Er gehört {name}. Abgeholt hat ihn keiner.', 'There is one key too many on the board. It is {name}’s. Nobody has come for it.']],
      refused: [['{name} trainiert, als hätte er noch zehn Jahre. Vielleicht ist das seine Antwort.', '{name} trains as if he had ten years left. Perhaps that is his answer.'], ['{name} war heute im Training schneller als die Jungen. Er hat es nicht erwähnt. Zweimal.', '{name} was quicker than the youngsters in training today. He did not mention it. Twice.']],
    },
  },
  feud: {
    title: ['Zwei Stühle', 'Two chairs'],
    ask: [['{name} und {other} reden nicht mehr miteinander. Es ging um einen Stuhl. {name} sagt: „Stell uns {n}-mal zusammen auf. Entweder es hilft, oder wir brauchen einen zweiten Stuhl.“', '{name} and {other} are not speaking. It was about a chair. {name} says: “Play us together {n} times. Either it helps or we need a second chair.”'], ['{name} lässt ausrichten, dass {other} den Ball auch mal abgeben könnte. {other} lässt ausrichten, dass er das gehört hat. Beide stehen vor dir, und es gibt nur einen Stuhl.', '{name} would like it passed on that {other} might release the ball now and then. {other} would like it passed on that he heard. They are both standing in front of you, and there is only one chair.']],
    yes: ['{n}-mal zusammen, von Anfang an. Und den Stuhl nehme ich.', '{n} starts together. And I am taking the chair.'],
    no: ['Klärt das selbst. Ihr seid erwachsen.', 'Sort it out yourselves. You are grown men.'],
    deal: ['{name} und {other} stehen in {n} der nächsten {w} Spiele zusammen in der Startelf', '{name} and {other} start {n} of the next {w} matches together'],
    on: {
      kept: [['{name} hat heute auf {other} gewartet. Mit zwei Bechern. Gesagt hat keiner was, das können sie jetzt gemeinsam.', '{name} waited for {other} today. With two cups. Nobody said a word, which is now something they do together.'], ['{name} hat {other} den Ball überlassen. Beim Warmmachen, aber immerhin.', '{name} let {other} have the ball. In the warm-up, but still.']],
      broken: [['{name} sitzt jetzt am anderen Ende der Kabine. {other} hat zwei Stühle und keinen Spaß daran.', '{name} now sits at the far end of the dressing room. {other} has two chairs and no joy of them.'], ['{name} und {other} reden wieder miteinander. Über den Zeugwart.', '{name} and {other} are talking to each other again. Through the kit man.']],
      gone: [['Von {name} und {other} ist nur einer übrig. Er hat den Stuhl stehen lassen.', 'Only one of {name} and {other} is left. He has not moved the chair.'], ['{name} und {other} sind nicht mehr beide hier. Wer noch da ist, sagt, er habe gewonnen. Er sagt es sehr leise.', '{name} and {other} are no longer both here. Whoever is left says he has won. He says it very quietly.']],
      ignored: [['{name} und {other} warten nicht mehr auf dich. Sie warten jetzt getrennt.', '{name} and {other} are no longer waiting for you. They are waiting separately now.']],
    },
    later: {
      kept: [['{name} und {other} streiten wieder. Diesmal darüber, wer angefangen hat, sich zu vertragen.', '{name} and {other} are arguing again. This time about who made peace first.'], ['{name} und {other} wollen im Training jetzt immer in eine Mannschaft. Die anderen haben sich beschwert.', '{name} and {other} always want to be on the same side in training now. The others have complained.']],
      broken: [['{other} hat einen Stuhl verschenkt. Nicht an {name}.', '{other} has given one chair away. Not to {name}.'], ['{name} und {other} haben sich heute die Hand gegeben. Es war ein Versehen.', '{name} and {other} shook hands today. It was an accident.']],
      refused: [['{name} und {other} haben es selbst geklärt. Auf dem Parkplatz, mit Elfmetern.', '{name} and {other} sorted it out themselves. In the car park, with penalties.'], ['{name} und {other} grüßen sich wieder. Abwechselnd.', '{name} and {other} say hello again. They take turns.']],
    },
  },
};
/** Both men of the quarrel have left. */
export const FEUD_BOTH_GONE: Pair = ['{name} und {other} sind beide weg. Der Stuhl steht noch da.', '{name} and {other} have both gone. The chair is still here.'];
