import type { RivalCause } from '../core/career/personal-rivals';

type Pair = readonly [de: string, en: string];

/** {name} is the rival, {ours} the man of ours it happened to, {n} a number. */
export const RIVAL_TEXT: Record<RivalCause, { news: readonly Pair[]; before: readonly Pair[] }> = {
  brace: {
    news: [['{name} hat uns {n} Tore eingeschenkt und danach das Trikot getauscht. Mit unserem Torwart.', '{name} put {n} past us and then swapped shirts. With our goalkeeper.'], ['{n} Tore von {name}. Den Namen merken wir uns.', '{n} goals from {name}. We will remember the name.']],
    before: [['Beim letzten Mal hat er uns {n}-mal überwunden.', 'Last time he beat us {n} times.'], ['{ours} hat seitdem nachgesehen, wohin er schießt.', '{ours} has since looked up where he puts them.']],
  },
  late: {
    news: [['{name}, Minute {n}. Die Hälfte saß schon im Bus.', '{name}, minute {n}. Half of us were already on the bus.'], ['In Minute {n} kam {name}. Danach kam nichts mehr.', 'In minute {n} came {name}. After that came nothing.']],
    before: [['Minute {n}. Mehr muss man nicht sagen.', 'Minute {n}. That is all anyone needs to say.'], ['Diesmal spielen wir bis zum Schluss. Er auch.', 'This time we play to the end. So does he.']],
  },
  wall: {
    news: [['{name} hat {n} Bälle gehalten. Einen davon hat keiner gesehen, auch er nicht.', '{name} saved {n}. One of them nobody saw, himself included.'], ['{n} Paraden. {ours} träumt jetzt von den Handschuhen von {name}.', '{n} saves. {ours} now dreams about {name}’s gloves.']],
    before: [['{n} Paraden im letzten Spiel. {ours} will eine Rechnung begleichen.', '{n} saves last time. {ours} has a score to settle.'], ['Flach, hoch, in die Mitte: haben wir alles schon versucht.', 'Low, high, down the middle: we have tried them all.']],
  },
  spell: {
    news: [['{name} war der beste Mann auf dem Platz. Leider nicht auf unserer Seite.', '{name} was the best man on the pitch. On the wrong side of it.'], ['Gegen {name} hat heute nur die Nachspielzeit geholfen.', 'Only the final whistle was any help against {name} today.']],
    before: [['Letztes Mal war er der Beste auf dem Platz. Er weiß es noch.', 'He was the best man on the pitch last time. He remembers.'], ['{ours} bekommt ihn heute. Er hat ihn sich gewünscht.', '{ours} has him today. He asked for him.']],
  },
};
export const RIVAL_BEATEN: readonly Pair[] = [['Heute nicht, {name}.', 'Not today, {name}.'], ['{name} gab nach dem Abpfiff {ours} die Hand. Lange.', '{name} shook {ours}’s hand after the whistle. For a long time.'], ['{name} blieb stumm. Das ist neu.', '{name} had nothing to say. That is new.']];
export const RIVAL_ENDS: Record<'joined' | 'left', Pair> = {
  joined: ['{name} trägt jetzt unser Trikot. {ours} hat ihm den Spind daneben freigeräumt.', '{name} wears our shirt now. {ours} has cleared the locker next to his.'],
  left: ['{name} spielt nicht mehr in unserer Liga. {ours} tut, als wäre das gut so.', '{name} no longer plays in our league. {ours} pretends to be glad.'],
};
