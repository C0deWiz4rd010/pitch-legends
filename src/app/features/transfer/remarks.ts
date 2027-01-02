import { Line } from '../dashboard/remarks';

/** What the landlady says over the counter. She has seen more deals than any sporting director and says one sentence to each. */
export const LANDLADY = {
  waiting: [
    ['Da will einer was von dir. Der Kaffee ist schon der zweite.', 'Somebody wants something from you. He is on his second coffee.'],
    ['Lass die Herren nicht ewig sitzen. Die essen nichts.', 'Do not keep the gentlemen waiting. They never order food.'],
    ['Das Angebot liegt unterm Zuckerstreuer.', 'The offer is under the sugar.'],
    ['Erst rechnen, dann nicken. Andersrum hatten wir schon.', 'Count first, nod second. We have seen it the other way round.'],
    ['Der am Fenster schreibt Zahlen auf die Serviette. Über dich.', 'The one by the window writes figures on a napkin. About you.'],
  ],
  poor: [
    ['Für dich heute Leitungswasser. Hab deinen Zettel gesehen.', 'Tap water for you today. I have seen your bill.'],
    ['Anschreiben geht einmal. Das war letzte Saison.', 'You can run a tab once. That was last season.'],
    ['Ablösefrei ist auch ein Gericht.', 'Free transfer is a dish as well.'],
    ['Wer kein Geld hat, braucht gute Augen.', 'No money? Then you need good eyes.'],
    ['Du zählst die Münzen jetzt zum dritten Mal. Es werden nicht mehr.', 'That is the third time you count those coins. There are no more of them.'],
  ],
  rich: [
    ['So viel Geld in der Tasche, und dann ein kleiner Kaffee.', 'All that money in your pocket, and then a small coffee.'],
    ['Teuer ist nicht dasselbe wie gut. Gilt auch für den Kuchen.', 'Expensive is not the same as good. That goes for the cake, too.'],
    ['Die Berater sind heute freundlich. Pass auf.', 'The agents are friendly today. Be careful.'],
    ['Wer viel bietet, bezahlt auch die Runde.', 'Whoever bids high also pays the round.'],
    ['Nimm dir Zeit. Die Karte ist lang.', 'Take your time. The menu is long.'],
  ],
  market: [
    ['Such dir einen aus. Umtausch ist schwierig.', 'Pick one. Returns are difficult.'],
    ['Mein Mann wollte auch immer einen Zehner. Ich hab ihn trotzdem geheiratet.', 'My husband always wanted a number ten. I married him anyway.'],
    ['Der Dritte von oben war früher schneller. Waren wir alle.', 'The third one down used to be quicker. So did we all.'],
    ['Hier wurde schon ein Torwart gegen einen Rasenmäher getauscht.', 'A goalkeeper was once swapped for a lawnmower at this table.'],
    ['Frag den Scout. Der sieht nichts, aber er weiß viel.', 'Ask the scout. He sees nothing, but he knows a lot.'],
    ['Was auf der Tafel steht, ist geschätzt. Wie beim Hackbraten.', 'What is on the board is a guess. Same as the meat loaf.'],
  ],
  wishes: [
    ['Wünschen kostet nichts. Der Rest schon.', 'Wishing is free. The rest is not.'],
    ['Die Liste ist schon wieder länger geworden. Dein Geldbeutel nicht.', 'The list has grown again. Your purse has not.'],
    ['Von diesen Namen hast du letzte Woche auch geredet.', 'You talked about these names last week as well.'],
    ['Steck den Zettel ein, sonst liest ihn der Nebentisch.', 'Put that list away or the next table will read it.'],
  ],
  quiet: [
    ['Heute ruft keiner an. Ich hab extra leise gespült.', 'Nobody has called today. I even washed up quietly.'],
    ['Ruhig heute. Der Automat hat mehr Umsatz als du.', 'Quiet today. The slot machine does more business than you.'],
    ['Kein Angebot, kein Ärger. Auch mal schön.', 'No offers, no trouble. Nice for a change.'],
    ['Wenn du jemanden verkaufen willst, musst du es auch sagen.', 'If you want to sell somebody, you have to say so.'],
  ],
  contracts: [
    ['Verträge bitte nicht auf die nasse Stelle legen.', 'Please keep the contracts off the wet patch.'],
    ['Den Stift will ich aber wiederhaben.', 'I do want that pen back.'],
    ['Lies das Kleingedruckte. Da steht meistens das Große.', 'Read the small print. That is where the big things are.'],
    ['Zwei Jahre sind schnell um. Frag meinen Pachtvertrag.', 'Two years are over quickly. Ask my lease.'],
  ],
  expiring: [
    ['Bei einem von denen läuft die Uhr ab. Ich hör sie bis in die Küche.', 'The clock is running out on one of them. I can hear it in the kitchen.'],
    ['Wer geht, ohne dass du was sagst, kostet am meisten.', 'The one who leaves without a word costs the most.'],
    ['Red mit dem Jungen, bevor es ein anderer tut.', 'Talk to the lad before somebody else does.'],
    ['Auslaufen lassen ist auch ein Plan. Nur kein guter.', 'Letting it run out is a plan as well. Just not a good one.'],
  ],
} satisfies Record<string, readonly Line[]>;
