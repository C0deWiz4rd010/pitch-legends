import type { Scene } from '../../../core/story/scene';

/** More to say about matches: what comes up again and again in five years has to come up differently. */
export const MATCHES_MORE: readonly Scene[] = [
  // --- A score that is settled ---
  {
    id: 'm-revenge', moment: 'after', must: true, once: true, when: { facts: ['revenge'] }, title: ['Alte Rechnung', 'An old bill'],
    lines: [
      ['tell', 'Luca hat die Zeitung vom ersten Spiel gegen {school} mitgebracht. Er legt sie auf den Rasen, neben die Anzeigetafel, und macht ein Foto von beidem.', 'Luca has brought the paper from your first match against {school}. He lays it on the grass beside the scoreboard and takes a picture of both.'],
      ['luca', 'Gleicher Gegner. Gleicher Redakteur. Andere Überschrift.', 'Same opponents. Same editor. Different headline.'],
    ],
    choices: [
      { text: ['Die alte Zeitung {captain} schenken', 'Give the old paper to {captain}'], then: [{ mood: 7 }], lines: [['tell', 'Er faltet sie ordentlich und steckt sie ein. „Hebe ich auf“, sagt er. „Ihr habt das ja auch gemacht.“', 'He folds it neatly and puts it away. “I’ll keep it,” he says. “You did.”']] },
      { text: ['Sie in der Kabine hängen lassen', 'Leave it up in the changing room'], then: [{ grow: 'all', key: 'defending', by: 1 }], lines: [['reimers', 'Gut. Damit keiner vergisst, wie das ging.', 'Good. So that nobody forgets how that went.']] },
    ],
  },
  {
    id: 'm-revenge-b', moment: 'after', weight: 7, rest: 180, when: { facts: ['revenge'], seen: 'm-revenge' }, title: ['Durchgestrichen', 'Crossed out'],
    lines: [
      ['tell', 'In der Kabine hängt ein Zettel mit allen Schulen, die euch beim ersten Mal geschlagen haben. Reimers hat einen sehr kurzen Bleistift.', 'In the changing room hangs a list of every school that beat you the first time. Reimers has a very short pencil.'],
      ['reimers', '{school}.', '{school}.'],
      ['tell', 'Er streicht den Namen durch. Gerade, mit Lineal.', 'He crosses the name out. Straight, with a ruler.'],
    ],
    then: [{ mood: 4 }, { tonic: 'passing', by: 2, group: 'all' }],
  },
  {
    id: 'm-pens-won-b', moment: 'after', weight: 7, rest: 130, when: { facts: ['shootoutWon'] }, title: ['Keiner hat hingeschaut', 'Nobody was looking'],
    lines: [
      ['hinnerk', 'Ich habe die Augen zugemacht.', 'I shut my eyes.'],
      ['momo', 'Ich auch.', 'So did I.'],
      ['arne', 'Ich habe geschossen.', 'I took one.'],
      ['hinnerk', 'Und?', 'And?'],
      ['arne', 'Auch zu.', 'Mine were shut as well.'],
    ],
    then: [{ mood: 5 }, { trust: 'arne', by: 3 }, { trust: 'hinnerk', by: 3 }],
  },
  {
    id: 'm-pens-lost-b', moment: 'after', weight: 7, rest: 130, when: { facts: ['shootoutLost'] }, title: ['Der lange Weg zurück', 'The long walk back'],
    lines: [
      ['tell', 'Vom Punkt bis zum Mittelkreis sind es vierzig Schritte. Ole geht dem letzten Schützen zwanzig davon entgegen.', 'From the spot to the centre circle it is forty steps. Ole walks twenty of them to meet the last man who shot.'],
      ['ole', 'Komm. Zu zweit ist es die Hälfte.', 'Come on. With two of us it’s half as far.'],
    ],
    choices: [
      { text: ['Den anderen sagen, sie sollen auch kommen', 'Tell the others to come as well'], then: [{ mood: 7 }], lines: [['tell', 'Am Ende stehen alle im Strafraum und müssen die ganzen vierzig Schritte wieder zurück. Es dauert, und das ist gut.', 'In the end everybody is standing in the penalty area and has to walk all forty steps back again. It takes a while, and that is a good thing.']] },
      { text: ['Dir merken, wohin der Torwart sprang', 'Remember which way the keeper went'], then: [{ grow: 'hero', key: 'shooting', by: 1 }], lines: [['luca', 'Fünfmal nach links. Das hätte uns jemand vorher sagen können.', 'Five times to his left. Somebody could have told us before.']] },
    ],
  },
  {
    id: 'm-three-won-b', moment: 'after', weight: 7, rest: 150, when: { facts: ['threeWon'] }, title: ['Der Verdacht', 'A suspicion'],
    lines: [
      ['quast', 'Meine Herren, mir liegt eine Anfrage vor. Jemand möchte wissen, ob wir wirklich wir sind.', 'Gentlemen, I have received an enquiry. Somebody wishes to know whether we are really us.'],
      ['luca', 'Was haben Sie geantwortet?', 'What did you reply?'],
      ['quast', 'Dass ich es prüfe.', 'That I am looking into it.'],
    ],
    choices: [
      { text: ['Die Ausweise vorzeigen', 'Show him your papers'], then: [{ marks: 6 }], lines: [['tell', 'Gustls Ausweis ist von 2009. Auf dem Foto hält er einen Löffel.', 'Gustl’s card is from 2009. In the photo he is holding a spoon.']] },
      { text: ['Noch eins gewinnen, zur Sicherheit', 'Win another one, to be on the safe side'], then: [{ mood: 5 }, { tonic: 'stamina', by: 3, group: 'all' }], lines: [['quast', 'Das wäre sehr sachdienlich.', 'That would be most helpful to the enquiry.']] },
    ],
  },
  // --- Before a tournament ---
  {
    id: 'b-detention-b', moment: 'beforeCup', weight: 9, rest: 50, when: { marks: [0, 39] }, title: ['Ein Platz im Lesesaal', 'A seat in the reading room'],
    lines: [
      ['quast', 'Ein Mann. Ein Aufsatz. Zwei Seiten. Thema: „Warum ich heute nicht spiele“.', 'One man. One essay. Two pages. Subject: “Why I am not playing today”.'],
      ['hero', 'Und wenn er schnell schreibt?', 'And if he writes fast?'],
      ['quast', 'Dann lese ich langsam.', 'Then I shall read slowly.'],
    ],
    choices: [
      { text: ['Ihm beim Aufsatz helfen', 'Help him with the essay'], then: [{ marks: 6 }, { strength: -2 }], lines: [['tell', 'Die zweite Seite ist besser als die erste. Quast liest beide zweimal und gibt sie nicht wieder her.', 'The second page is better than the first. Quast reads both of them twice and refuses to give them back.']] },
      { text: ['Ihm den Spielstand ans Fenster malen', 'Draw the score on his window'], then: [{ mood: 5 }], lines: [['quast', 'Spiegelverkehrt. Ich dachte zehn Minuten lang, Sie lägen vorn.', 'Mirror image. For ten minutes I thought you were winning.']] },
    ],
  },
  {
    id: 'b-detention-c', moment: 'beforeCup', weight: 9, rest: 50, when: { marks: [0, 39], here: ['gustl'] }, title: ['Ein erfahrener Schüler', 'An experienced pupil'],
    lines: [
      ['quast', 'Jemand muss nachsitzen. Ich bitte um Verständnis.', 'Somebody has to stay behind. I ask for your understanding.'],
      ['gustl', 'Ich gehe mit rein. Ich kenne den Raum. Man sitzt am besten hinten links, da zieht es nicht.', 'I’ll go in with him. I know the room. Back left is best, no draught there.'],
    ],
    choices: [
      { text: ['Gustl Suppe für beide mitgeben', 'Send Gustl in with soup for two'], then: [{ mood: 4 }, { trust: 'gustl', by: 4 }], lines: [['tell', 'Nach einer Stunde essen drei Leute Suppe. Quast hat seinen eigenen Löffel dabei.', 'After an hour three people are eating soup. Quast has brought his own spoon.']] },
      { text: ['Danach zusammen lernen', 'Study together afterwards'], then: [{ marks: 8 }, { mood: -1 }], lines: [['gustl', 'Seite vierzehn kann ich auswendig. Ab Seite fünfzehn war ich nie.', 'I know page fourteen by heart. I’ve never been to page fifteen.']] },
    ],
  },
  {
    id: 'b-lineup', moment: 'beforeCup', rest: 120, when: { no: 'site' }, title: ['Aufstellung auf dem Fahrschein', 'Line-up on a tram ticket'],
    lines: [
      ['tell', 'Reimers hat die Aufstellung auf einen Fahrschein geschrieben. Piet hat ihn entwertet, aus Gewohnheit. Das Loch ist im Mittelfeld.', 'Reimers has written the line-up on a tram ticket. Piet punched it, out of habit. The hole is in midfield.'],
      ['bashir', 'Das bin ich.', 'That’s me.'],
    ],
    choices: [
      { text: ['Das Loch stopfen: enger stehen', 'Plug the hole: stand closer'], then: [{ tonic: 'defending', by: 3, group: 'all' }, { trust: 'bashir', by: 3 }], lines: [['tell', 'Ihr rückt zusammen, erst auf dem Papier, dann in der Bahn, dann auf dem Platz.', 'You move closer together, first on paper, then on the tram, then on the pitch.']] },
      { text: ['Durch das Loch spielen', 'Play through the hole'], then: [{ tonic: 'passing', by: 3, group: 'all' }], lines: [['luca', 'Man sieht durch das Loch genau das Tor. Das kann kein Zufall sein.', 'You can see the goal right through it. That can’t be a coincidence.']] },
    ],
  },
  {
    id: 'b-levels', moment: 'beforeCup', rest: 130, title: ['Wasserstände und Gegner', 'Water levels and opponents'],
    lines: [
      ['tell', 'Bashir liest die Gegner vor wie im Radio: Name, Höhe, steigend oder fallend.', 'Bashir reads out the opponents as he does on the radio: name, height, rising or falling.'],
      ['emil', 'Bei fallend muss ich immer an mich denken.', 'When he says falling I always think of me.'],
    ],
    choices: [
      { text: ['Bis zum Ende zuhören', 'Listen to the end'], then: [{ tonic: 'passing', by: 3, group: 'MID' }, { strength: 3 }], lines: [['tell', 'Drei schlafen ein. Die anderen wissen jetzt alles.', 'Three men fall asleep. The others know everything now.']] },
      { text: ['Ihn bitten, uns auch vorzulesen', 'Ask him to read us as well'], then: [{ mood: 5 }, { trust: 'bashir', by: 4 }], lines: [['bashir', 'Endstation. Seit Herbst steigend.', 'Last Stop. Rising since autumn.']] },
    ],
  },
  {
    id: 'b-soup', moment: 'beforeCup', rest: 130, title: ['Die Suppe davor', 'The soup beforehand'],
    lines: [
      ['gustl', 'Vor einem Turnier koche ich leicht. Erbsen, Speck, Wurst, Brot.', 'Before a tournament I cook light. Peas, bacon, sausage, bread.'],
      ['hinnerk', 'Was ist daran leicht?', 'What’s light about that?'],
      ['gustl', 'Die Erbsen.', 'The peas.'],
    ],
    choices: [
      { text: ['Nachschlag nehmen', 'Have a second helping'], then: [{ tonic: 'physical', by: 4, group: 'all' }, { trust: 'gustl', by: 3 }], lines: [['tell', 'Im Zweikampf seid ihr heute nicht zu verschieben. Auf Strecken auch nicht.', 'Nobody will shift you in a tackle today. Nor over distance.']] },
      { text: ['Nur die Erbsen essen', 'Eat only the peas'], then: [{ tonic: 'pace', by: 3, group: 'all' }, { mood: -1 }], lines: [['gustl', 'Einundzwanzig Erbsen. Ich habe gezählt. Ich sage nichts.', 'Twenty-one peas. I counted. I’m saying nothing.']] },
    ],
  },
  {
    id: 'b-laces', moment: 'beforeCup', rest: 130, cast: [{}], title: ['Doppelknoten', 'A double knot'],
    lines: [
      ['tell', '{A} bindet sich die Schuhe. Dann bindet er sie noch einmal. Dann sieht er dich an.', '{A} ties his boots. Then he ties them again. Then he looks at you.'],
      ['A', 'Wenn ich aufhöre, geht es los.', 'If I stop, it starts.'],
    ],
    choices: [
      { text: ['Dich daneben setzen und auch binden', 'Sit down next to him and tie yours'], then: [{ trust: 'A', by: 8 }, { mood: 2 }], lines: [['tell', 'Nach fünf Minuten sitzen elf Männer auf der Bank und binden Schuhe. Keiner hat Angst. Alle haben zu tun.', 'Five minutes later eleven men are sitting on the bench tying their boots. Nobody is afraid. Everybody is busy.']] },
      { text: ['Ihm einen Auftrag geben', 'Give him a job'], then: [{ trust: 'A', by: 4 }, { tonic: 'defending', by: 2, group: 'all' }], lines: [['hero', 'Du holst den ersten Ball. Nur den. Danach sehen wir weiter.', 'You win the first ball. Just that one. Then we’ll see.']] },
    ],
  },
  {
    id: 'm-first-point', moment: 'after', weight: 3, rest: 120, when: { facts: ['lost', 'heroScored'], notFacts: ['bigLoss'], no: 'seen-consolation' }, title: ['Eins zählt', 'One counts'],
    lines: [
      ['jupp', 'Verloren, ja. Aber deins war drin. Ich habe es gesehen und eingetragen.', 'Lost, yes. But yours went in. I saw it and signed for it.'],
      ['hero', 'Wo eingetragen?', 'Signed where?'],
      ['jupp', 'Bei den Zustellungen. Oben rechts, am Torwart vorbei.', 'Under deliveries. Top right, past the keeper.'],
    ],
    then: [{ mood: 3 }, { trust: 'jupp', by: 4 }, { flag: 'seen-consolation' }],
  },
  // --- Friendlies and the cage ---
  {
    id: 'm-friendly-b', moment: 'after', weight: 1.6, rest: 90, when: { facts: ['friendly'] }, title: ['Trikottausch', 'Swapping shirts'],
    lines: [
      ['tell', '{captain} will das Trikot tauschen. Deins hat ein Loch am Ellbogen. Seins ist gebügelt.', '{captain} wants to swap shirts. Yours has a hole at the elbow. His has been ironed.'],
      ['gustl', 'Da gewinnt einer von euch sehr deutlich.', 'One of you is winning that by a distance.'],
    ],
    choices: [
      { text: ['Tauschen', 'Swap'], then: [{ mood: 5 }], lines: [['tell', 'Eine Woche später kommt ein Päckchen. Dein Trikot, gestopft, mit einem kleinen Zettel: „Jetzt ist es fair.“', 'A week later a small parcel arrives. Your shirt, darned, with a note: “Now it’s fair.”']] },
      { text: ['Lieber noch zehn Minuten spielen', 'Play another ten minutes instead'], then: [{ grow: 'MID', key: 'dribbling', by: 1 }, { strength: -3 }], lines: [['tell', 'Ohne Schiedsrichter, ohne Torwart, ohne Ergebnis. Um sechs ruft jemandes Großvater zum Essen.', 'No referee, no keeper, no score. At six somebody’s grandfather calls them in to eat.']] },
    ],
  },
  {
    id: 'm-friendly-c', moment: 'after', weight: 1.6, rest: 90, when: { facts: ['friendly'], here: ['tammo'] }, title: ['Probe aufs Gras', 'Sampling the grass'],
    lines: [
      ['tell', 'Alle gehen vom Platz. Tammo nicht. Er kniet im Strafraum von {school} und redet leise nach unten.', 'Everybody leaves the pitch. Tammo does not. He is kneeling in {school}’s penalty area, talking quietly to the ground.'],
      ['tammo', 'Nur ein Stück. So groß wie eine Scheibe Brot. Die merken das nicht.', 'Just a piece. The size of a slice of bread. They’ll never notice.'],
    ],
    choices: [
      { text: ['Schmiere stehen', 'Keep a lookout'], then: [{ trust: 'tammo', by: 6 }, { marks: -2 }], lines: [['tell', 'Ihr tragt es abwechselnd nach Hause, in einem Schuhkarton mit Luftlöchern.', 'You take turns carrying it home, in a shoebox with air holes.']] },
      { text: ['Ihren Platzwart fragen', 'Ask their groundsman'], then: [{ marks: 3 }, { trust: 'tammo', by: 3 }], lines: [['tell', 'Die beiden reden eine Stunde über Kalk. Danach hat Tammo zwei Stücke und eine Brieffreundschaft.', 'The two of them talk about lime for an hour. Afterwards Tammo has two pieces and a pen friend.']] },
    ],
  },
  {
    id: 'm-cage-won-b', moment: 'after', weight: 4, rest: 90, when: { facts: ['cage', 'won'] }, title: ['Wer gewinnt, bleibt', 'Winner stays on'],
    lines: [
      ['tell', 'Im Käfig bleibt der Sieger stehen. Das ist die Regel. Draußen warten schon fünf Mann, der älteste ist siebzig.', 'In the cage the winners stay on. That is the rule. Five men are already waiting outside, and the oldest is seventy.'],
      ['hero', 'Wie lange geht das?', 'How long does this go on?'],
      ['tell', '„Bis ihr verliert“, sagt der Siebzigjährige und schnürt sich die Schuhe.', '“Until you lose,” says the seventy-year-old, tying his boots.'],
    ],
    choices: [
      { text: ['Stehen bleiben', 'Stay on'], then: [{ grow: 'ATT', key: 'dribbling', by: 1 }, { strength: -6 }], lines: [['tell', 'Der Siebzigjährige spielt dir den Ball durch die Beine. Zweimal. Beim zweiten Mal entschuldigt er sich.', 'The seventy-year-old puts the ball through your legs. Twice. The second time he apologises.']] },
      { text: ['Den Platz abgeben', 'Give up your place'], then: [{ mood: 5 }, { marks: 2 }], lines: [['tell', 'Ihr setzt euch auf die Mauer und schaut zu. Es ist sehr guter Fußball und niemand schreibt ihn auf.', 'You sit on the wall and watch. It is very good football, and nobody is writing it down.']] },
    ],
  },
  {
    id: 'm-cage-lost-b', moment: 'after', weight: 4, rest: 90, when: { facts: ['cage', 'lost'] }, title: ['Der Ball auf dem Dach', 'The ball on the roof'],
    lines: [
      ['tell', 'Das letzte Gegentor ging durch die Lücke im Gitter und aufs Garagendach. Da liegt es noch.', 'The last one you let in went through the gap in the fence and onto the garage roof. It is still up there.'],
      ['hinnerk', 'Ich bin Kranführer. Ich hole euch alles von jedem Dach.', 'I drive a crane. I can get you anything off any roof.'],
      ['luca', 'Auch das Ergebnis?', 'The score too?'],
    ],
    choices: [
      { text: ['Hinnerk machen lassen', 'Leave it to Hinnerk'], then: [{ mood: 5 }, { trust: 'hinnerk', by: 4 }], lines: [['tell', 'Er kommt mit drei Bällen zurück. Zwei davon sind von 1988.', 'He comes back with three balls. Two of them are from 1988.']] },
      { text: ['Den Ball liegen lassen', 'Leave the ball up there'], then: [{ grow: 'DEF', key: 'defending', by: 1 }], lines: [['tell', 'Ihr geht jeden Tag daran vorbei. Keiner sagt etwas. Die Lücke macht ihr danach immer früher zu.', 'You walk past it every day. Nobody mentions it. After that you close the gap sooner every time.']] },
    ],
  },
  // --- Won ---
  {
    id: 'm-big-win-b', moment: 'after', weight: 4, rest: 110, when: { facts: ['bigWin'], flag: 'brothers-talk' }, title: ['Mehr als genug', 'More than enough'],
    lines: [
      ['ole', 'Dein Pass war gut.', 'Your pass was good.'],
      ['arne', 'Ich weiß.', 'I know.'],
      ['ole', 'Ich wollte es nur selbst sagen.', 'I just wanted to say it myself.'],
      ['tell', 'Gustl setzt sich zwischen die beiden, aus Gewohnheit. Dann steht er wieder auf.', 'Gustl sits down between the two of them, out of habit. Then he gets up again.'],
    ],
    then: [{ mood: 5 }, { link: ['ole', 'arne'], by: 0.1 }],
  },
  {
    id: 'm-big-win-c', moment: 'after', weight: 4, rest: 110, when: { facts: ['bigWin'] }, title: ['Die Tafel reicht nicht', 'Not enough scoreboard'],
    lines: [
      ['onno', 'Die Tafel klemmt. Ab drei Toren klemmt die. Hat bei uns nie einer gemerkt.', 'The scoreboard’s stuck. It sticks after three goals. Nobody here ever had cause to notice.'],
      ['tell', 'Er steigt mit dem Schraubenzieher hinauf und hält die richtige Zahl mit der Hand fest, bis alle sie fotografiert haben.', 'He climbs up with a screwdriver and holds the right number in place by hand until everybody has photographed it.'],
    ],
    choices: [
      { text: ['Ihm die Leiter halten', 'Hold the ladder for him'], then: [{ trust: 'onno', by: 5 }, { mood: 3 }], lines: [['onno', 'Ich mache Platz für zweistellig. Man weiß ja nie.', 'I’ll make room for double figures. You never know.']] },
      { text: ['{school} beim Umziehen in Ruhe lassen', 'Leave {school} in peace to get changed'], then: [{ marks: 4 }, { mood: 2 }], lines: [['tell', 'Du schließt ihre Kabinentür von außen ganz leise. Von innen sagt jemand danke.', 'You close their changing-room door from outside, very quietly. From inside somebody says thank you.']] },
    ],
  },
  {
    id: 'm-brothers-b', moment: 'after', weight: 1.5, rest: 140, when: { facts: ['brothers', 'won'], flag: 'brothers-talk' }, title: ['Absprache', 'By arrangement'],
    lines: [
      ['luca', 'Ole auf Arne, Arne auf Ole. Zufall?', 'Ole to Arne, Arne to Ole. Coincidence?'],
      ['ole', 'Absprache.', 'We arranged it.'],
      ['arne', 'Beim Frühstück.', 'Over breakfast.'],
      ['tell', 'Luca streicht das Wort „Wunder“ aus seinem Block und schreibt „Frühstück“.', 'Luca crosses out the word “miracle” in his notebook and writes “breakfast”.'],
    ],
    then: [{ link: ['ole', 'arne'], by: 0.1 }, { mood: 3 }],
  },
  {
    id: 'm-clean-b', moment: 'after', weight: 2, rest: 110, when: { facts: ['cleanSheet'], notFacts: ['lost'] }, title: ['Sauberes Hemd', 'A clean shirt'],
    lines: [
      ['piet', 'Mein Trikot ist sauber. Ich weiß nicht, ob ich mich freuen oder entschuldigen soll.', 'My shirt’s clean. I don’t know whether to be pleased or to apologise.'],
      ['arne', 'Meins nicht.', 'Mine isn’t.'],
      ['tell', 'Er zeigt den linken Ärmel, den rechten Ärmel und dann, nach kurzem Überlegen, den Rücken.', 'He shows the left sleeve, the right sleeve and then, after some thought, the back.'],
    ],
    then: [{ trust: 'arne', by: 3 }, { grow: 'DEF', key: 'defending', by: 1 }],
  },
  {
    id: 'm-clean-c', moment: 'after', weight: 2, rest: 110, when: { facts: ['cleanSheet', 'won'], here: ['onno'] }, title: ['Der zweite Mann', 'The second man'],
    lines: [
      ['tell', 'Onno hat das ganze Spiel über Piets Trinkflasche gehalten. Jetzt merkt er, dass sie leer ist.', 'Onno held Piet’s water bottle for the whole match. Now he notices that it is empty.'],
      ['onno', 'Das war ich. Ich war aufgeregt.', 'That was me. I was nervous.'],
      ['piet', 'Ich auch. Ich habe nur dein Gesicht gesehen und gedacht: Einer muss ruhig bleiben.', 'So was I. I just saw your face and thought: one of us has to stay calm.'],
    ],
    then: [{ trust: 'onno', by: 4 }, { trust: 'piet', by: 3 }, { grow: 'GK', key: 'goalkeeping', by: 1 }],
  },
  {
    id: 'm-late-b', moment: 'after', weight: 5, rest: 120, when: { facts: ['lateWinner'] }, title: ['Der Mann am Ausgang', 'The man by the exit'],
    lines: [
      ['tell', 'Ein Zuschauer war schon am Tor draußen. Beim Jubel ist er umgedreht. Jetzt steht er vor dir, außer Atem.', 'One spectator was already out of the gate. When he heard the cheering he turned round. Now he is standing in front of you, out of breath.'],
      ['tell', '„Wie ging er rein?“, fragt er.', '“How did it go in?” he asks.'],
    ],
    choices: [
      { text: ['Es ihm vormachen', 'Show him'], then: [{ mood: 7 }, { strength: -2 }], lines: [['tell', 'Ihr stellt alles nach, mit Gegnern. Beim dritten Mal spielt er den Torwart und lässt ihn absichtlich durch.', 'You act out the whole thing, opponents included. The third time he plays the keeper and lets it in on purpose.']] },
      { text: ['„Spät.“', '“Late.”'], then: [{ tonic: 'stamina', by: 3, group: 'all' }], lines: [['tell', 'Er lacht, setzt sich auf die leere Tribüne und bleibt, bis Reimers ihn hinausfegt.', 'He laughs, sits down in the empty stand and stays until Reimers sweeps him out.']] },
    ],
  },
  {
    id: 'm-two-b', moment: 'after', weight: 4, rest: 110, when: { facts: ['heroTwice'] }, title: ['Ein Ball zum Mitnehmen', 'A ball to take home'],
    lines: [
      ['reimers', 'Wer bei uns zwei macht, darf den Ball behalten.', 'If you score two for us, you keep the ball.'],
      ['hero', 'Seit wann?', 'Since when?'],
      ['reimers', 'Hat lange keiner gefragt.', 'It’s been a while since anybody asked.'],
    ],
    choices: [
      { text: ['Den Ball behalten', 'Keep the ball'], then: [{ grow: 'hero', key: 'dribbling', by: 1 }], lines: [['tell', 'Er schläft in der Bahn auf deinem Schoß. Zwei Leute stehen auf, damit er sitzen kann.', 'It rides home on your lap. Two people give up their seats for it.']] },
      { text: ['Ihn in den Ballsack zurücklegen', 'Put it back in the sack'], then: [{ mood: 6 }], lines: [['tell', 'Am nächsten Tag steht dein Name drauf. In Reimers’ Schrift, mit dem Datum.', 'The next day your name is on it. In Reimers’ handwriting, with the date.']] },
    ],
  },
  // --- Drawn ---
  {
    id: 'm-draw-b', moment: 'after', weight: 2, rest: 80, when: { facts: ['drawn'] }, title: ['Geteilt durch zwei', 'Divided by two'],
    lines: [
      ['quast', 'Ein Unentschieden. Mathematisch betrachtet hat jeder die Hälfte.', 'A draw. Mathematically speaking, each side has half.'],
      ['gustl', 'Die Hälfte wovon?', 'Half of what?'],
      ['tell', 'Quast öffnet den Mund. Dann geht er ins Lehrerzimmer und kommt an diesem Tag nicht mehr heraus.', 'Quast opens his mouth. Then he goes into the staff room and does not come out again that day.'],
    ],
    then: [{ marks: 2 }, { mood: 3 }],
  },
  {
    id: 'm-draw-c', moment: 'after', weight: 2, rest: 80, when: { facts: ['drawn'] }, title: ['Was fehlte', 'What was missing'],
    lines: [
      ['luca', 'Was hat gefehlt?', 'What was missing?'],
      ['bashir', 'Eins.', 'One.'],
      ['luca', 'Ein Tor? Ein Mann? Ein Plan?', 'One goal? One man? One plan?'],
    ],
    choices: [
      { text: ['Ein Tor', 'One goal'], then: [{ grow: 'ATT', key: 'shooting', by: 1 }], lines: [['tell', 'Bashir hebt einen Finger und zeigt aufs Tor. Ihr schießt, bis man den Ball nicht mehr sieht.', 'Bashir raises one finger and points at the goal. You shoot until you cannot see the ball any more.']] },
      { text: ['Ein Plan', 'One plan'], then: [{ tonic: 'passing', by: 3, group: 'all' }], lines: [['tell', 'Er nimmt Luca den Stift weg und zeichnet eine einzige Linie. Alle schauen sie an. Sie stimmt.', 'He takes Luca’s pencil and draws a single line. Everybody looks at it. It is right.']] },
    ],
  },
  // --- Lost ---
  {
    id: 'm-heavy-b', moment: 'after', weight: 7, rest: 110, when: { facts: ['bigLoss'] }, title: ['Mitgezählt', 'Keeping count'],
    lines: [
      ['emil', 'Ich habe die ersten drei verpasst. Waren die schön?', 'I missed the first three. Were they good ones?'],
      ['tell', 'Keiner antwortet. Dann fängt Tammo an zu lachen, und weil Tammo nie lacht, lachen alle.', 'Nobody answers. Then Tammo starts laughing, and because Tammo never laughs, everybody does.'],
    ],
    choices: [
      { text: ['Ihm jedes Tor genau beschreiben', 'Describe every goal to him in detail'], then: [{ grow: 'DEF', key: 'defending', by: 1 }, { mood: 3 }], lines: [['tell', 'Beim Beschreiben merkt ihr, dass es dreimal dasselbe Tor war. Arne holt Kreide.', 'In describing them you notice that it was the same goal three times. Arne goes to get some chalk.']] },
      { text: ['Alle zusammen den Platz fegen', 'Sweep the pitch together'], then: [{ mood: 8 }, { strength: -2 }], lines: [['tell', 'Als ihr fertig seid, sieht der Platz aus, als hätte das Spiel nie stattgefunden.', 'When you have finished, the pitch looks as if the match had never happened.']] },
    ],
  },
  {
    id: 'm-heavy-c', moment: 'after', weight: 7, rest: 110, when: { facts: ['bigLoss'], flag: 'brothers-talk' }, title: ['Zu weit weg', 'Too far off'],
    lines: [
      ['arne', 'Ich stand zu weit weg.', 'I was standing too far off.'],
      ['ole', 'Ich auch.', 'So was I.'],
      ['arne', 'Von mir oder vom Gegner?', 'From me or from them?'],
      ['tell', 'Sie gehen noch einmal hinaus, in Socken, und stellen sich nebeneinander auf. Dann machen sie einen Schritt aufeinander zu.', 'They go back out, in their socks, and line up side by side. Then they each take one step closer.'],
    ],
    then: [{ link: ['ole', 'arne'], by: 0.1 }, { grow: 'DEF', key: 'defending', by: 1 }],
  },
  {
    id: 'm-close-loss-b', moment: 'after', weight: 2, rest: 90, when: { facts: ['lost'], notFacts: ['bigLoss', 'shootoutLost'] }, title: ['Hände in den Taschen', 'Hands in pockets'],
    lines: [
      ['tell', '{captain} gibt jedem von euch die Hand. Bei Hinnerk dauert es länger, weil Hinnerk nicht loslässt.', '{captain} shakes everybody’s hand. Hinnerk’s takes longer, because Hinnerk does not let go.'],
      ['hinnerk', 'Wir kommen wieder.', 'We’ll be back.'],
      ['tell', '{captain} nickt. Er schaut dabei auf seine Hand.', '{captain} nods. He is looking at his hand.'],
    ],
    then: [{ trust: 'hinnerk', by: 3 }, { mood: 3 }],
  },
  {
    id: 'm-close-loss-c', moment: 'after', weight: 2, rest: 90, when: { facts: ['lost'], notFacts: ['bigLoss', 'shootoutLost'], here: ['momo'] }, title: ['Teig', 'Dough'],
    lines: [
      ['momo', 'Teig fällt auch zusammen. Beim ersten Mal. Man knetet ihn noch mal durch und lässt ihn in Ruhe.', 'Dough collapses too. First time round. You knead it again and leave it alone.'],
      ['hero', 'Und dann?', 'And then?'],
      ['tell', 'Momo ist eingeschlafen, den Kopf an deiner Schulter. Ihr bleibt alle sitzen, bis er aufwacht.', 'Momo has fallen asleep with his head on your shoulder. You all stay where you are until he wakes up.'],
    ],
    then: [{ trust: 'momo', by: 4 }, { strength: 4 }],
  },
  {
    id: 'm-close-loss-d', moment: 'after', weight: 2, rest: 90, when: { facts: ['lost'], notFacts: ['bigLoss', 'shootoutLost'] }, title: ['Grund Nummer neun', 'Reason number nine'],
    lines: [
      ['gustl', 'Schräge Sonne.', 'Low sun.'],
      ['luca', 'Es war bewölkt.', 'It was overcast.'],
      ['gustl', 'Eben. Man hat sie nicht kommen sehen.', 'Exactly. You couldn’t see it coming.'],
    ],
    choices: [
      { text: ['Den Grund aufschreiben', 'Write the reason down'], then: [{ mood: 6 }, { trust: 'gustl', by: 3 }], lines: [['tell', 'Gustl diktiert, du schreibst. Nach einer Stunde habt ihr zwei Seiten und gar nicht mehr verloren.', 'Gustl dictates, you write. After an hour you have two pages and have not really lost at all.']] },
      { text: ['Den echten Grund suchen', 'Look for the real one'], then: [{ grow: 'MID', key: 'passing', by: 1 }, { mood: -1 }], lines: [['tell', 'Ihr geht das Spiel auf dem leeren Platz ab, Schritt für Schritt. An einer Stelle bleiben alle stehen.', 'You walk through the match on the empty pitch, step by step. At one spot everybody stops.']] },
    ],
  },
  {
    id: 'm-three-lost-b', moment: 'after', weight: 7, rest: 140, when: { facts: ['threeLost'] }, title: ['Der Mann mit dem Besen', 'The man with the broom'],
    lines: [
      ['tell', 'Nach der dritten Niederlage in Folge fegt Reimers die Kabine. Er fegt auch da, wo ihr sitzt.', 'After the third defeat in a row Reimers sweeps the changing room. He also sweeps where you are sitting.'],
      ['reimers', 'Füße hoch. Das Alte muss raus.', 'Feet up. Out with the old.'],
    ],
    choices: [
      { text: ['Die Füße heben', 'Lift your feet'], then: [{ mood: 9 }], lines: [['tell', 'Er fegt drei Spiele zusammen, kehrt sie auf die Schaufel und trägt sie hinaus. Man sieht sie natürlich nicht. Aber die Schaufel hält er sehr vorsichtig.', 'He sweeps up three matches, gets them on the shovel and carries them outside. You cannot see them, of course. But he holds the shovel very carefully.']] },
      { text: ['Den zweiten Besen nehmen', 'Take the other broom'], then: [{ grow: 'all', key: 'stamina', by: 1 }, { mood: 4 }], lines: [['tell', 'Ihr fegt die Kabine, den Gang, die Treppe und dann aus Versehen den halben Bahnsteig.', 'You sweep the changing room, the corridor, the stairs and then, by accident, half the tram platform.']] },
    ],
  },
  {
    id: 'm-blank-b', moment: 'after', weight: 1.6, rest: 90, when: { facts: ['heroBlank', 'lost'] }, title: ['Der linke Schuh', 'The left boot'],
    lines: [
      ['hinnerk', 'Zeig mal deinen Schuh.', 'Show me your boot.'],
      ['tell', 'Er dreht ihn um, klopft zweimal drauf und gibt ihn dir zurück.', 'He turns it over, taps it twice and hands it back.'],
      ['hero', 'Was war damit?', 'What was wrong with it?'],
      ['hinnerk', 'Nichts. Aber jetzt hat einer nachgesehen.', 'Nothing. But now somebody’s looked.'],
    ],
    then: [{ tonic: 'shooting', by: 4, group: 'ATT' }, { trust: 'hinnerk', by: 3 }],
  },
  {
    id: 'm-conceded-b', moment: 'after', weight: 2, rest: 110, when: { facts: ['conceded3'], notFacts: ['bigLoss'] }, title: ['Türen schließen selbsttätig', 'Doors close automatically'],
    lines: [
      ['piet', 'In der Bahn sage ich: Zurückbleiben, bitte. Und die Leute bleiben zurück.', 'On the tram I say: stand clear of the doors, please. And people stand clear.'],
      ['arne', 'Und auf dem Platz?', 'And on the pitch?'],
      ['piet', 'Habe ich es heute dreimal gesagt. Mindestens.', 'Today I said it three times. At least.'],
    ],
    choices: [
      { text: ['Üben, dass die Abwehr auf Piet hört', 'Teach the defence to listen to Piet'], then: [{ grow: 'DEF', key: 'defending', by: 1 }, { trust: 'piet', by: 3 }], lines: [['tell', 'Er bringt das Mikrofon aus der 9 mit. Auf der anderen Straßenseite bleiben auch alle stehen.', 'He brings the microphone from the 9. Across the road everybody stops as well.']] },
      { text: ['Die Mitte dichter machen', 'Tighten up in the middle'], then: [{ grow: 'MID', key: 'defending', by: 1 }], lines: [['tell', 'Bashir zieht mit der Hacke einen Strich quer über den Platz. Wer drübergeht, muss ihm vorher etwas erzählen. Keiner geht drüber.', 'Bashir draws a line across the pitch with his heel. Anybody who crosses it has to tell him something first. Nobody crosses it.']] },
    ],
  },
  {
    id: 'm-held-b', moment: 'after', weight: 5, rest: 140, when: { facts: ['vsRival', 'heldByRival'], endless: false, respect: [25, 100] }, title: ['Notizen', 'Notes'],
    lines: [
      ['tell', 'Voigt sitzt nach dem Spiel auf der Treppe und schreibt etwas in ein kleines Heft. Er deckt es nicht ab.', 'After the match Voigt is sitting on the steps, writing in a small book. He does not cover it up.'],
      ['hero', 'Steht da was über mich?', 'Anything about me in there?'],
      ['voigt', 'Eine halbe Seite. Letztes Mal war es eine Zeile.', 'Half a page. Last time it was one line.'],
    ],
    then: [{ respect: 5 }, { grow: 'hero', key: 'shooting', by: 1 }],
  },
  {
    id: 'm-rival-lost-b', moment: 'after', weight: 3, rest: 120, when: { facts: ['vsRival', 'lost'], endless: false }, title: ['Der vergessene Schal', 'The forgotten scarf'],
    lines: [
      ['tell', 'Einer von der Mole hat seinen Schal auf eurer Bank vergessen. Voigt kommt zurück, um ihn zu holen. Die anderen sind schon fort.', 'One of the New Pier men has left his scarf on your bench. Voigt comes back to fetch it. The others have already gone.'],
      ['gustl', 'Kaffee?', 'Coffee?'],
      ['voigt', 'Ich bin im Dienst.', 'I’m on duty.'],
      ['tell', 'Er trinkt ihn im Stehen. Die Tasse spült er selbst und stellt sie an den richtigen Platz.', 'He drinks it standing up. He rinses the mug himself and puts it back exactly where it belongs.'],
    ],
    then: [{ respect: 4 }, { friction: -3 }, { mood: 2 }],
  },
  {
    id: 'm-rival-won-b', moment: 'after', weight: 4, rest: 90, when: { facts: ['won', 'vsRival'], endless: false, seen: 'm-rival-beaten' }, title: ['Ein Bericht weniger', 'One report less'],
    lines: [
      ['voigt', 'Ich muss nach jedem Spiel einen Bericht schreiben. Nach Siegen schreibt ihn der Trainer.', 'I have to write a report after every match. When we win, the coach writes it.'],
      ['hero', 'Und was schreibst du?', 'So what do you write?'],
      ['tell', 'Er hält dir das Blatt hin. Es steht ein Satz darauf. Darunter hat er Platz gelassen, falls ihr etwas ergänzen wollt.', 'He holds the sheet out to you. There is one sentence on it. He has left room underneath in case you want to add anything.'],
    ],
    choices: [
      { text: ['„War knapp“ dazuschreiben', 'Add “It was close”'], then: [{ respect: 8 }], lines: [['voigt', 'War es nicht.', 'It wasn’t.'], ['tell', 'Er lässt es trotzdem stehen.', 'He leaves it in all the same.']] },
      { text: ['Alle unterschreiben lassen', 'Have everybody sign it'], then: [{ mood: 7 }, { friction: 4 }], lines: [['tell', 'Ein paar Tage später hängt es in der Mole am Brett. Jemand hat die Unterschriften nachgezählt.', 'A few days later it is on the board at New Pier. Somebody has counted the signatures.']] },
    ],
  },
  // --- After a tournament ---
  {
    id: 'c-trophy-b', moment: 'afterCup', weight: 6, rest: 110, when: { facts: ['trophy'] }, title: ['Gravur', 'Engraving'],
    lines: [
      ['onno', 'Ich habe den Namen reingemacht. Mit dem Nagel. Ging schnell.', 'I’ve put the name on. With a nail. Didn’t take long.'],
      ['quast', 'Da steht „Enstation“.', 'It says “Last Sop”.'],
      ['onno', 'Ich sag ja. Ging schnell.', 'Like I said. Didn’t take long.'],
    ],
    choices: [
      { text: ['So lassen', 'Leave it'], then: [{ mood: 9 }], lines: [['tell', 'Quast leiht sich eine Lupe und sieht ihn sich lange an. Dann stellt er ihn so hin, dass man es lesen kann.', 'Quast borrows a magnifying glass and studies it at length. Then he turns the cup so that everybody can read it.']] },
      { text: ['Den Buchstaben nachtragen', 'Squeeze the letter in'], then: [{ marks: 5 }, { trust: 'onno', by: 4 }], lines: [['tell', 'Der fehlende Buchstabe steht jetzt ganz klein darüber, mit einem Pfeil. Es sieht aus wie eine Korrektur in einem Aufsatz.', 'The missing letter now sits above the rest, very small, with an arrow. It looks like a correction in an essay.']] },
    ],
  },
  {
    id: 'c-trophy-c', moment: 'afterCup', weight: 6, rest: 110, when: { facts: ['trophy'], no: 'site' }, title: ['Ein Platz in der 9', 'A seat on the 9'],
    lines: [
      ['tell', 'Auf der Heimfahrt steigt ein alter Mann zu. Der einzige freie Platz ist der, auf dem der Pokal steht.', 'On the way home an old man gets on. The only free seat is the one the cup is standing on.'],
      ['piet', 'Meine Herren. Einer von Ihnen.', 'Gentlemen. One of you.'],
      ['tell', 'Ihr steht alle gleichzeitig auf. Der alte Mann setzt sich neben den Pokal und legt ihm in der Kurve den Arm um.', 'You all get up at once. The old man sits down next to the cup and puts an arm round it on the bend.'],
    ],
    then: [{ mood: 10 }, { trust: 'piet', by: 4 }],
  },
  {
    id: 'c-second-b', moment: 'afterCup', weight: 5, rest: 100, when: { facts: ['secondPlace'] }, title: ['Der Händedruck danach', 'The handshake afterwards'],
    lines: [
      ['reimers', 'Wisst ihr, was ich 1974 falsch gemacht habe?', 'Do you know what I did wrong in 1974?'],
      ['hero', 'Verschossen?', 'Missed?'],
      ['reimers', 'Nicht zur Siegerehrung gegangen. Ihr wart heute da. Alle. In einer Reihe.', 'Didn’t go to the prize-giving. You were there today. All of you. In a line.'],
    ],
    choices: [
      { text: ['Ihm deine Medaille geben', 'Give him your medal'], then: [{ mood: 7 }, { grow: 'hero', key: 'stamina', by: 1 }], lines: [['tell', 'Er will sie nicht. Am nächsten Morgen hat sein Schlüsselbund einen Anhänger mehr.', 'He won’t have it. By next morning there is something new hanging on his key ring.']] },
      { text: ['Ihn nach dem Rest fragen', 'Ask him about the rest'], then: [{ marks: 3 }, { mood: 5 }], lines: [['tell', 'Er erzählt es auf dem ganzen Heimweg. Keiner steigt aus, obwohl drei längst zu Hause wären.', 'He tells it all the way home. Nobody gets off, although three of you passed your front doors long ago.']] },
    ],
  },
  {
    id: 'c-last-b', moment: 'afterCup', weight: 6, rest: 100, when: { facts: ['lastPlace'] }, title: ['Die ersten von hinten', 'First from the back'],
    lines: [
      ['quast', 'Das Turnier war hervorragend organisiert. Wir waren pünktlich, vollzählig und als Erste fertig.', 'The tournament was superbly organised. We were on time, complete in number and the first to finish.'],
      ['luca', 'Das ist die freundlichste Beschreibung von Letzter, die ich je gehört habe.', 'That’s the kindest description of last place I’ve ever heard.'],
    ],
    choices: [
      { text: ['Bleiben und das Endspiel ansehen', 'Stay and watch the final'], then: [{ grow: 'all', key: 'passing', by: 1 }], lines: [['tell', 'Ihr sitzt in einer Reihe auf dem Zaun und redet neunzig Minuten kein Wort. Danach reden alle durcheinander.', 'You sit in a row on the fence and do not say a word for ninety minutes. Afterwards everybody talks at once.']] },
      { text: ['Der Turnierleitung beim Aufräumen helfen', 'Help the organisers clear up'], then: [{ bricks: 2 }, { marks: 3 }], lines: [['tell', 'Ihr tragt Bänke, bis es dunkel ist. Der Mann an der Kasse drückt euch etwas in die Hand: zwei Ziegel, mit Schleife.', 'You carry benches until dark. The man from the cash desk presses something into your hands: two bricks, with a ribbon.']] },
    ],
  },
  {
    id: 'c-third-b', moment: 'afterCup', weight: 1.4, rest: 110, when: { notFacts: ['trophy', 'secondPlace', 'lastPlace'] }, title: ['Platz auf dem Foto', 'A place in the photo'],
    lines: [
      ['tell', 'Der Fotograf der großen Zeitung macht das Siegerfoto. Ihr lauft genau dahinter mit den Taschen durchs Bild.', 'The photographer from the big paper is taking the winners’ picture. You walk through the background with your bags.'],
      ['kaan', 'Ich habe in die Kamera geschaut. Nur falls.', 'I looked into the camera. Just in case.'],
    ],
    choices: [
      { text: ['Die Zeitung morgen kaufen', 'Buy the paper tomorrow'], then: [{ mood: 6 }], lines: [['tell', 'Auf Seite neun sieht man vorn den Sieger und hinten elf Taschen. Kaan hat seine rot eingekreist.', 'On page nine you can see the winners in front and eleven bags behind. Kaan has circled his in red.']] },
      { text: ['Zurückgehen und gratulieren', 'Go back and congratulate them'], then: [{ marks: 4 }, { grow: 'MID', key: 'passing', by: 1 }], lines: [['tell', 'Ihr Spielmacher zeigt Luca den Pass vom zweiten Tor. Sie üben ihn auf dem Parkplatz, bis der Bus hupt.', 'Their playmaker shows Luca the pass that led to the second goal. They practise it in the car park until the coach honks.']] },
    ],
  },
  {
    id: 'c-third-c', moment: 'afterCup', weight: 1.4, rest: 110, when: { notFacts: ['trophy', 'secondPlace', 'lastPlace'], here: ['jupp'] }, title: ['Empfänger unbekannt', 'Return to sender'],
    lines: [
      ['jupp', 'Ein Paket für „den Sieger des Turniers“. Keine Adresse.', 'A parcel for “the winner of the tournament”. No address.'],
      ['emil', 'Das sind wir nicht.', 'That’s not us.'],
      ['jupp', 'Steht ja nicht drauf, welches.', 'It doesn’t say which tournament.'],
    ],
    choices: [
      { text: ['Aufmachen', 'Open it'], then: [{ marks: -3 }, { strength: 10 }], lines: [['tell', 'Zwölf Dosen Pfirsiche. Ihr esst sie im Stehen, schweigend, wie Diebe.', 'Twelve tins of peaches. You eat them standing up, in silence, like thieves.']] },
      { text: ['Es dem Sieger bringen', 'Take it to the winners'], then: [{ marks: 5 }, { trust: 'jupp', by: 5 }], lines: [['tell', 'Jupp geht zu Fuß, acht Kilometer. Er lässt sich den Empfang bestätigen und kommt sehr aufrecht zurück.', 'Jupp walks there, five miles. He gets a signature and comes back with a very straight back.']] },
    ],
  },
];
