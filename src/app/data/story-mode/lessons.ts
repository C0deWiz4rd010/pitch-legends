import type { Effect } from '../../core/story/scene';
import type { PersonId } from './people';
import type { Pair } from './school-words';

/** After a tournament three people offer to teach the hero something they can do. He takes one. */
export interface Lesson {
  id: string;
  from: PersonId;
  name: Pair;
  says: Pair;
  does: Pair;
  gives: readonly Effect[];
}

export const LESSONS: readonly Lesson[] = [
  { id: 'hinnerk-body', from: 'hinnerk', name: ['Stehen wie ein Kran', 'Stand like a crane'], says: ['Beine breit. Und dann lässt du sie an dir abprallen.', 'Feet apart. Then let them bounce off you.'], does: ['Bodyguard: Ball mit dem Körper abschirmen', 'Bodyguard: shield the ball with your body'], gives: [{ trait: 'hero', id: 'bodyguard' }] },
  { id: 'kaan-curl', from: 'kaan', name: ['Um die Ecke', 'Round the corner'], says: ['Nicht schießen. Drapieren. Er soll liegen, als wäre er so gefallen.', 'Don’t shoot it. Drape it. As if it just happened to fall that way.'], does: ['Bender: 40 % mehr Effet', 'Bender: 40% more curl'], gives: [{ trait: 'hero', id: 'bender' }] },
  { id: 'luca-eye', from: 'luca', name: ['Zwei Züge weiter', 'Two moves ahead'], says: ['Schau nicht, wo er ist. Schau, wo er gleich Ärger bekommt.', 'Don’t look where he is. Look where he is about to be in trouble.'], does: ['Visionär: Steilpässe 2 m weiter', 'Visionary: through balls 2 m longer'], gives: [{ trait: 'hero', id: 'visionary' }] },
  { id: 'bashir-calm', from: 'bashir', name: ['Sendepause', 'Dead air'], says: ['Warten.', 'Wait.'], does: ['Gelassen: 15 % weniger Streuung vor dem Tor', 'Composed: 15% tighter shot spread'], gives: [{ trait: 'hero', id: 'composed' }] },
  { id: 'momo-run', from: 'momo', name: ['Drei Uhr früh', 'Three in the morning'], says: ['Müde ist ein Gefühl. Gefühle kann man später haben.', 'Tired is a feeling. You can have feelings later.'], does: ['Motor und +3 Ausdauer', 'Engine and +3 stamina'], gives: [{ trait: 'hero', id: 'engine' }, { grow: 'hero', key: 'stamina', by: 3 }] },
  { id: 'tammo-touch', from: 'tammo', name: ['Setzlinge tragen', 'Carrying seedlings'], says: ['Der Ball ist eine Tomate. Du willst keine Soße.', 'The ball is a tomato. You don’t want sauce.'], does: ['Samtfuß: +8 auf den ersten Kontakt', 'Velvet touch: +8 first touch'], gives: [{ trait: 'hero', id: 'velvet' }] },
  { id: 'emil-pace', from: 'emil', name: ['Lieferzeit', 'Delivery time'], says: ['Bergab ist leicht. Denk immer, es geht bergab.', 'Downhill is easy. Always think downhill.'], does: ['+5 Tempo', '+5 pace'], gives: [{ grow: 'hero', key: 'pace', by: 5 }] },
  { id: 'gustl-nose', from: 'gustl', name: ['Die Lücke', 'The gap'], says: ['Ich stand immer richtig. Der Ball kam nur nie.', 'I was always in the right place. The ball never came.'], does: ['+5 Schuss', '+5 shooting'], gives: [{ grow: 'hero', key: 'shooting', by: 5 }] },
  { id: 'piet-nerve', from: 'piet', name: ['Durchsagen', 'Announcements'], says: ['Wenn alle schreien, sprich langsam. Dann halten sie sich fest.', 'When everyone shouts, talk slowly. They’ll hold on.'], does: ['Eiskalt unter Druck', 'Ice cold under pressure'], gives: [{ trait: 'hero', id: 'iceveins' }] },
  { id: 'arne-air', from: 'arne', name: ['Dachlatte', 'Roof batten'], says: ['Spring, bevor du springst. Frag nicht. Spring.', 'Jump before you jump. Don’t ask. Jump.'], does: ['Turm: +10 in der Luft', 'Skyscraper: +10 in the air'], gives: [{ trait: 'hero', id: 'skyscraper' }] },
  { id: 'ole-shot', from: 'ole', name: ['Gerüst und Hammer', 'Scaffold and hammer'], says: ['Mein Bruder sagt, mit Gefühl. Also mit Wucht.', 'My brother says with feeling. So: with force.'], does: ['Kanone: Schüsse 2,5 m/s härter', 'Cannon: shots 2.5 m/s harder'], gives: [{ trait: 'hero', id: 'cannon' }] },
  { id: 'jupp-ways', from: 'jupp', name: ['Die kurze Runde', 'The short round'], says: ['Man muss nicht laufen, wo ein Zaun offen ist.', 'No need to run where a fence is open.'], does: ['Erholung: im Stehen kommt Kraft doppelt so schnell zurück', 'Quick recovery: stamina returns twice as fast when standing'], gives: [{ trait: 'hero', id: 'recovery' }] },
  { id: 'onno-weight', from: 'onno', name: ['Kühlschrank, dritter Stock', 'Fridge, third floor'], says: ['Nicht heben. Überzeugen.', 'Don’t lift it. Convince it.'], does: ['+6 Physis', '+6 physical'], gives: [{ grow: 'hero', key: 'physical', by: 6 }] },
  { id: 'nils-pass', from: 'nils', name: ['Acht Schulen', 'Eight schools'], says: ['Jede spielt anders. Der einfache Pass geht überall.', 'They all play differently. The simple pass works everywhere.'], does: ['+5 Passen', '+5 passing'], gives: [{ grow: 'hero', key: 'passing', by: 5 }] },
];
export const lessonOf = (id: string): Lesson | undefined => LESSONS.find((lesson) => lesson.id === id);
