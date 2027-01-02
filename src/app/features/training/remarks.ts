import { Line } from '../dashboard/remarks';

/** What the kit man mutters while he hangs up the bibs. He has washed every shirt of this club and knows who sweats and who does not. */
export const KITMAN = {
  empty: [
    ['Die Leine ist leer. Die Jungs sind es auch.', 'The line is empty. So are the lads.'],
    ['Drei Leibchen, drei Einheiten. Mehr wasch ich nicht.', 'Three bibs, three sessions. I am not washing more.'],
    ['Sag mir, was ihr übt, dann such ich die Hütchen.', 'Tell me what you practise and I will find the cones.'],
    ['Letzte Woche hing hier nur meine Socke.', 'Last week there was only my sock up here.'],
    ['Ohne Plan pumpe ich keinen einzigen Ball auf.', 'No plan, no pumped-up balls.'],
  ],
  missing: [
    ['Schönes Leibchen. Und wer zieht es an?', 'Nice bib. And who is wearing it?'],
    ['Da fehlt noch jemand. Ich spring nicht ein.', 'Somebody is missing. I am not filling in.'],
    ['Ein Leibchen ohne Mann ist ein Putzlappen.', 'A bib without a man is a cleaning rag.'],
    ['Schreib einen Namen dran, sonst nimmt es der Platzwart.', 'Put a name on it or the groundsman will take it.'],
  ],
  planned: [
    ['Hängt. Jetzt müssen sie nur noch kommen.', 'It hangs. Now they only have to turn up.'],
    ['Die Hütchen stehen. Eins fehlt, das hat der Igel.', 'The cones are out. One is missing, the hedgehog has it.'],
    ['Sieht nach Arbeit aus. Gut, dass ich nur die Wäsche mache.', 'Looks like hard work. Good thing I only do the laundry.'],
    ['Wenn du fertig bist: Ich hab die Pfeife.', 'Whenever you are ready: I have got the whistle.'],
    ['Plan ist gut. Der vom letzten Mal hing auch schief.', 'Good plan. The last one hung crooked as well.'],
  ],
  risky: [
    ['Das zwickt schon beim Zusehen.', 'My hamstring hurts just from looking.'],
    ['Ich leg mal Eis bereit. Nur so.', 'I will get some ice ready. No reason.'],
    ['So hab ich früher auch trainiert. Ganze zwei Wochen.', 'I used to train like that. For two whole weeks.'],
    ['Der Arzt hat schon gefragt, wer es diesmal wird.', 'The doctor already asked who it is going to be.'],
  ],
  tired: [
    ['Die Hälfte schläft im Stehen. Ich hab Decken.', 'Half of them sleep standing up. I have got blankets.'],
    ['Lass sie mal liegen. Der Rasen freut sich auch.', 'Let them rest. The grass would like that, too.'],
    ['Die Socken sind müder als die Spieler. Und das heißt was.', 'The socks are more tired than the players. That says something.'],
    ['Regeneration ist auch ein Wort für Training.', 'Recovery is another word for training.'],
  ],
  done: [
    ['Alles gewaschen. Bis Montag fass ich nichts mehr an.', 'All washed. I am not touching a thing until Monday.'],
    ['Woche rum. Zwei Hütchen sind platt, sonst keiner.', 'Week done. Two cones are flat, nobody else is.'],
    ['Feierabend. Wer noch schießt, sucht den Ball selbst.', 'That is it. Whoever still shoots fetches his own ball.'],
    ['Die Leibchen trocknen. Die Spieler auch.', 'The bibs are drying. So are the players.'],
  ],
  cup: [
    ['Mittwoch Pokal. Da bleibt das Waschbrett trocken.', 'Cup on Wednesday. The washboard stays dry.'],
    ['Zwei Spiele in einer Woche. Meine Maschine hat nur eine Trommel.', 'Two matches in a week. My machine has only one drum.'],
    ['Pokalwoche: Wer heute rennt, humpelt Samstag.', 'Cup week: run today, limp on Saturday.'],
    ['Vor dem Pokal leg ich immer frische Schnürsenkel raus.', 'I always lay out new laces before a cup tie.'],
  ],
} satisfies Record<string, readonly Line[]>;

export type KitmanMood = keyof typeof KITMAN;
