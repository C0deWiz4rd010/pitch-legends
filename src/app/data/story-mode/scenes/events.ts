import type { Scene } from '../../../core/story/scene';

/** Encounters along the way through a term. Each belongs to places of the map and always ends in a decision. */
export const EVENTS: readonly Scene[] = [
  {
    id: 'ev-eel', moment: 'event', at: ['market', 'harbour'], title: ['Aal vom Vortag', 'Yesterday’s eel'],
    lines: [
      ['tiedemann', 'Aal! Frisch wie gestern! Für Sportler die Hälfte, für euch ein Drittel!', 'Eel! Fresh as yesterday! Half price for athletes, a third for you lot!'],
      ['momo', 'Er zwinkert. Der Fisch, meine ich.', 'It’s winking. The fish, I mean.'],
    ],
    choices: [
      { text: ['Für alle kaufen', 'Buy some for everybody'], risk: { odds: 65, good: [{ strength: 14 }, { mood: 4 }], bad: [{ strength: -12 }, { mood: 3 }], goodLines: [['onno', 'Ich spüre Kräfte. Und einen Flossenansatz.', 'I feel strength. And the beginnings of a fin.']], badLines: [['tell', 'Das Training fällt aus. Die Toiletten nicht.', 'Training is cancelled. The toilets are not.']] } },
      { text: ['Lieber mit Tiedemann feilschen lernen', 'Learn to haggle from Tiedemann instead'], then: [{ bricks: 1 }, { marks: -3 }], lines: [['tiedemann', 'Nimm den Ziegel, leg einen Aal drauf, schon ist es ein Angebot!', 'Take a brick, put an eel on it, and there’s your bargain!']] },
    ],
  },
  {
    id: 'ev-gull', moment: 'event', at: ['harbour', 'kiosk'], title: ['Die Möwe', 'The gull'],
    lines: [
      ['tell', 'Eine Möwe sitzt auf dem Ball. Sie sitzt dort, als hätte sie eine Genehmigung.', 'A gull is sitting on the ball. It sits there as if it had a permit.'],
      ['arne', 'Ich mach das. Ich kenne Vögel vom Dach.', 'Leave it to me. I know birds from the roof.'],
    ],
    choices: [
      { text: ['Arne machen lassen', 'Leave it to Arne'], risk: { odds: 60, good: [{ trust: 'arne', by: 8 }, { mood: 5 }], bad: [{ trust: 'arne', by: -3 }, { mood: 9 }], goodLines: [['tell', 'Arne redet leise mit ihr. Sie geht. Sie dreht sich zweimal um.', 'Arne talks to it quietly. It leaves. It looks back twice.']], badLines: [['tell', 'Die Möwe hat jetzt den Ball und Arnes Mütze.', 'The gull now has the ball and Arne’s cap.']] } },
      { text: ['Ohne Ball trainieren', 'Train without a ball'], then: [{ grow: 'all', key: 'stamina', by: 1 }, { mood: -3 }], lines: [['gustl', 'Ohne Ball war ich schon immer gut.', 'Without the ball I was always good.']] },
    ],
  },
  {
    id: 'ev-kiosk', moment: 'event', at: ['kiosk'], title: ['Auf Anschreiben', 'On the slate'],
    lines: [
      ['tell', 'Der Mann am Kiosk legt einen Zettel hin. Er ist lang. Oben steht „Gustl“, darunter auch.', 'The man at the kiosk puts down a slip of paper. It is long. At the top it says “Gustl”, and so it does below.'],
      ['gustl', 'Das sind Zinsen.', 'That’s interest.'],
    ],
    choices: [
      { text: ['Kisten schleppen, bis es quitt ist', 'Carry crates until it is settled'], then: [{ strength: -7 }, { trust: 'gustl', by: 12 }, { grow: 'hero', key: 'physical', by: 1 }], lines: [['gustl', 'Jetzt kann ich ja wieder anfangen.', 'Now I can start again.']] },
      { text: ['Gustl selbst schleppen lassen', 'Let Gustl carry them himself'], then: [{ grow: 'gustl', key: 'physical', by: 3 }, { trust: 'gustl', by: -5 }], lines: [['gustl', 'Ich habe einen Muskel gefunden. Er wusste nichts von mir.', 'I’ve found a muscle. It didn’t know about me.']] },
    ],
  },
  {
    id: 'ev-tomatoes', moment: 'event', at: ['gardens'], title: ['Parzelle 14', 'Plot 14'],
    lines: [
      ['tell', 'Der Ball liegt in Tammos Beet. Tammo steht davor. Er hat eine Schaufel und sagt nichts.', 'The ball is in Tammo’s vegetable bed. Tammo stands in front of it. He has a spade and says nothing.'],
      ['tammo', 'Das war Nummer sieben. Ein Ochsenherz. Fast reif.', 'That was number seven. An oxheart. It was nearly ready.'],
    ],
    choices: [
      { text: ['Die Tomate mit Ehren begraben', 'Bury the tomato with honours'], then: [{ trust: 'tammo', by: 9 }, { mood: 4 }], lines: [['bashir', 'Ruhe.', 'Peace.']] },
      { text: ['Ihm beim Umgraben helfen', 'Help him dig'], then: [{ trust: 'tammo', by: 5 }, { strength: -6 }, { bricks: 1 }], lines: [['tammo', 'Da liegen Ziegel drin. Nimm sie. Sie wachsen nicht.', 'There are bricks in here. Take them. They don’t grow.']] },
    ],
  },
  {
    id: 'ev-tammo-grass', moment: 'event', at: ['gardens', 'park'], once: true, weight: 2, when: { part: ['autumn', 'winter'] }, title: ['Rasen braucht Ruhe', 'Grass needs rest'],
    lines: [
      ['tammo', 'Ihr trampelt. Jeden Tag. Gras ist wie ein müder Mann: Es steht wieder auf, aber man muss es lassen.', 'You trample. Every day. Grass is like a tired man: it gets up again, but you have to let it.'],
      ['hero', 'Wie lange?', 'For how long?'],
      ['tammo', 'Zweimal frei bis zum Sommer. Dann zeige ich euch Grün.', 'Two free periods before summer. Then I’ll show you green.'],
    ],
    choices: [
      { text: ['Zwei Freistunden versprechen', 'Promise two free periods'], then: [{ promise: 'tammo-rest', to: 'tammo' }], lines: [['tammo', 'Ich schreibe es auf ein Schild. Schilder glaubt man.', 'I’ll put it on a sign. People believe signs.']] },
      { text: ['„Wir spielen auch auf Erde.“', '“We play on dirt just fine.”'], then: [{ grow: 'DEF', key: 'physical', by: 1 }, { trust: 'tammo', by: -6 }], lines: [['tammo', 'Dann wascht ihr eure Hosen selbst.', 'Then you wash your own shorts.']] },
    ],
  },
  {
    id: 'ev-organ', moment: 'event', at: ['church'], title: ['Der Organist', 'The organist'],
    lines: [
      ['tell', 'Aus der Kirche dröhnt es. Der Organist übt und lässt dabei kein Pedal aus.', 'A roar comes from the church. The organist is practising and not missing a single pedal.'],
      ['jupp', 'Er sucht einen für den Blasebalg. Der Motor ist hin. Mit den Beinen geht es auch.', 'He needs somebody for the bellows. The motor’s gone. Legs will do.'],
    ],
    choices: [
      { text: ['Zwei Stunden treten', 'Pedal for two hours'], then: [{ grow: 'hero', key: 'stamina', by: 2 }, { strength: -7 }, { mood: 2 }], lines: [['tell', 'Du hast jetzt Waden und eine Meinung zu Bach.', 'You now have calves and an opinion on Bach.']] },
      { text: ['Onno den Motor zeigen', 'Show Onno the motor'], then: [{ trust: 'onno', by: 7 }, { bricks: 1 }], lines: [['onno', 'Läuft. Eine Schraube war übrig. Jetzt pfeift sie im h.', 'It works. There was one screw left. Now it whistles in B.']] },
    ],
  },
  {
    id: 'ev-dog', moment: 'event', at: ['park', 'towers', 'gardens'], title: ['Der Hund der Route 6', 'The dog on round 6'],
    lines: [
      ['jupp', 'Das ist Kanzler. Er mag mich nicht. Er mag überhaupt keinen in Uniform.', 'That’s Chancellor. He doesn’t like me. He doesn’t like anyone in uniform.'],
      ['tell', 'Kanzler sieht das Trikot an. Kanzler fasst einen Entschluss.', 'Chancellor looks at the football shirt. Chancellor reaches a decision.'],
    ],
    choices: [
      { text: ['Rennen', 'Run'], then: [{ grow: 'hero', key: 'pace', by: 2 }, { strength: -8 }], lines: [['emil', 'Persönliche Bestzeit! Für euch beide.', 'Personal best! For both of you.']] },
      { text: ['Stehen bleiben und ein Brötchen hinhalten', 'Stand still and offer a roll'], then: [{ trust: 'jupp', by: 9 }, { mood: 3 }], lines: [['jupp', 'Zwölf Jahre. Zwölf Jahre, und er wollte nur ein Brötchen.', 'Twelve years. Twelve years, and all he wanted was a roll.']] },
    ],
  },
  {
    id: 'ev-jupp-round', moment: 'event', at: ['office', 'towers', 'station'], title: ['Dreihundert Briefkästen', 'Three hundred letterboxes'],
    lines: [
      ['jupp', 'Mir haben sie die 11 noch dazugelegt. Dreihundert Kästen. Bis drei. Dann wäre ich beim Training.', 'They’ve added round 11 to mine. Three hundred boxes. By three. Then I’d make training.'],
    ],
    choices: [
      { text: ['Die Mannschaft verteilt mit', 'The team helps deliver'], then: [{ grow: 'all', key: 'stamina', by: 1 }, { trust: 'jupp', by: 10 }, { strength: -6 }], lines: [['jupp', 'Nur elf Reklamationen. Das ist Rekord.', 'Only eleven complaints. That’s a record.']] },
      { text: ['Ihn heute freistellen', 'Let him off today'], then: [{ trust: 'jupp', by: 4 }], lines: [['jupp', 'Danke. Ich laufe ja sowieso.', 'Thanks. I’m running anyway.']] },
      { text: ['Ihm zwei Turnierspiele versprechen', 'Promise him two tournament matches'], then: [{ promise: 'jupp-plays', to: 'jupp' }], lines: [['jupp', 'Zwei. Ich stelle es mir zu. Einschreiben.', 'Two. I’ll post it to myself. Recorded delivery.']] },
    ],
  },
  {
    id: 'ev-floodlight', moment: 'event', at: ['works', 'depot'], title: ['Onno und der Mast', 'Onno and the mast'],
    lines: [
      ['onno', 'Ich habe einen Flutlichtmast gefunden.', 'I’ve found a floodlight mast.'],
      ['hero', 'Gefunden?', 'Found?'],
      ['onno', 'Er stand so rum. Ziemlich fest, erst.', 'It was just standing around. Quite firmly, at first.'],
    ],
    choices: [
      { text: ['Zerlegen und verbauen', 'Take it apart and use it'], then: [{ bricks: 2 }, { marks: -6 }, { trust: 'onno', by: 4 }], lines: [['tell', 'Drei Straßen weiter wundert sich ein Parkplatz.', 'Three streets away, a car park is puzzled.']] },
      { text: ['Zurückbringen, bevor es dunkel wird', 'Take it back before dark'], then: [{ marks: 8 }, { strength: -6 }], lines: [['onno', 'Leichter war er auf dem Hinweg.', 'It was lighter on the way here.']] },
    ],
  },
  {
    id: 'ev-onno-goal', moment: 'event', at: ['works', 'workshop', 'harbour'], once: true, when: { part: ['autumn', 'winter', 'spring'] }, title: ['Der zweite Torwart', 'The second keeper'],
    lines: [
      ['onno', 'Ich frage nicht gern. Ich frage trotzdem. Einmal. Im richtigen Spiel. Im Tor.', 'I don’t like asking. I’m asking. Once. In a real match. In goal.'],
      ['piet', 'Ich hätte da eine Schicht, die ich tauschen könnte.', 'I’ve got a shift I could swap.'],
    ],
    choices: [
      { text: ['Versprechen', 'Promise it'], then: [{ promise: 'onno-plays', to: 'onno' }, { trust: 'piet', by: 4 }], lines: [['onno', 'Ich werde die Pfosten nachziehen.', 'I’ll tighten the posts.']] },
      { text: ['„Piet ist der Torwart.“', '“Piet’s our keeper.”'], then: [{ trust: 'onno', by: -6 }, { trust: 'piet', by: 8 }], lines: [['onno', 'Stimmt ja. Ich wollte nur wissen, ob ich fragen kann.', 'True. I only wanted to know if I could ask.']] },
    ],
  },
  {
    id: 'ev-piet-shift', moment: 'event', at: ['station', 'depot'], title: ['Der Dienstplan', 'The roster'],
    lines: [
      ['piet', 'Turnierwoche. Ich bin eingeteilt. Spätschicht. Alle Tage.', 'Tournament week. I’m on. Late shift. Every day.'],
      ['hero', 'Kann keiner tauschen?', 'Can nobody swap?'],
      ['piet', 'Doch. Einer. Er will dafür einen Sieg sehen, für den sich das lohnt.', 'One man. In return he wants to see a win that’s worth it.'],
    ],
    choices: [
      { text: ['Einen Turniersieg versprechen', 'Promise him a tournament win'], then: [{ promise: 'piet-win', to: 'piet' }], lines: [['piet', 'Ich richte es aus. Er sitzt auf Platz vier, Fenster.', 'I’ll tell him. He sits in seat four, by the window.']] },
      { text: ['Die Mannschaft putzt dafür den Wagen', 'The team cleans his tram instead'], then: [{ strength: -8 }, { trust: 'piet', by: 9 }], lines: [['tell', 'Unter Sitz 31 findet ihr zwei Schirme und Emils Schulbuch.', 'Under seat 31 you find two umbrellas and Emil’s textbook.']] },
    ],
  },
  {
    id: 'ev-inspector', moment: 'event', at: ['station'], title: ['Fahrkartenkontrolle', 'Tickets, please'],
    lines: [
      ['tell', 'Ein Kontrolleur. Die ganze Mannschaft. Vier Fahrscheine.', 'An inspector. The whole team. Four tickets.'],
      ['luca', 'Rechnerisch sind wir fast gedeckt.', 'Mathematically we’re almost covered.'],
    ],
    choices: [
      { text: ['An der nächsten Haltestelle rennen', 'Run for it at the next stop'], risk: { odds: 60, good: [{ grow: 'all', key: 'pace', by: 1 }, { mood: 5 }], bad: [{ bricks: -1 }, { marks: -5 }], goodLines: [['tell', 'Der Kontrolleur läuft bis zur Brücke mit. Dann klatscht er.', 'The inspector keeps up as far as the bridge. Then he applauds.']], badLines: [['tell', 'Gustl ist sitzen geblieben. Er hat eine Monatskarte und alle eure Namen.', 'Gustl stayed in his seat. He has a monthly pass and all of your names.']] } },
      { text: ['Bezahlen', 'Pay up'], then: [{ bricks: -1 }, { marks: 7 }], lines: [['piet', 'Davon lebe ich, Leute.', 'That’s my wages, lads.']] },
    ],
  },
  {
    id: 'ev-lost-man', moment: 'event', at: ['station', 'harbour'], title: ['Ein Mann mit Stadtplan', 'A man with a street map'],
    lines: [
      ['tell', 'Ein älterer Herr sucht das Theater. Das Theater ist am anderen Ende der Linie. Es beginnt in zehn Minuten.', 'An elderly gentleman is looking for the theatre. The theatre is at the other end of the line. It starts in ten minutes.'],
    ],
    choices: [
      { text: ['Emil und das Lieferrad holen', 'Fetch Emil and the delivery bike'], then: [{ trust: 'emil', by: 8 }, { grow: 'emil', key: 'stamina', by: 2 }], lines: [['emil', 'Er war pünktlich! Ich war pünktlich! Jemand war pünktlich!', 'He was on time! I was on time! Somebody was on time!']] },
      { text: ['Ihn zum Training einladen', 'Invite him to training'], then: [{ mood: 7 }, { marks: -2 }], lines: [['tell', 'Er bleibt zwei Stunden und ruft an den richtigen Stellen „Bravo“.', 'He stays two hours and shouts “Bravo” in all the right places.']] },
    ],
  },
  {
    id: 'ev-exam', moment: 'event', at: ['office', 'library'], title: ['Unangekündigt', 'Unannounced'],
    lines: [
      ['quast', 'Eine kleine Überprüfung. Sie war angekündigt. Der Aushang hing nur nicht.', 'A little test. It was announced. The notice simply was not up.'],
      ['hero', 'Worüber?', 'On what?'],
      ['quast', 'Darüber.', 'On that.'],
    ],
    choices: [
      { text: ['Bei Luca abschreiben', 'Copy from Luca'], risk: { odds: 55, good: [{ marks: 14 }], bad: [{ marks: -10 }, { trust: 'luca', by: -5 }], goodLines: [['luca', 'Du hast auch meinen Namen abgeschrieben.', 'You copied my name as well.'], ['tell', 'Quast hat es bemerkt. Er fand die Handschrift schön.', 'Quast noticed. He liked the handwriting.']], badLines: [['quast', 'Zwei Aufsätze mit demselben Kaffeefleck. Das ist selten.', 'Two essays with the same coffee stain. That is rare.']] } },
      { text: ['Ehrlich raten', 'Guess honestly'], then: [{ marks: 5 }, { mood: 2 }], lines: [['quast', 'Falsch, aber mit Haltung.', 'Wrong, but with conviction.']] },
    ],
  },
  {
    id: 'ev-library', moment: 'event', at: ['library'], title: ['Überfällig seit 1974', 'Overdue since 1974'],
    lines: [
      ['tell', 'In der Bücherei fehlt ein Band: „Der Elfmeter. Eine Einführung“. Entliehen von: K. Reimers.', 'A book is missing from the library: “The Penalty. An Introduction”. Borrowed by: K. Reimers.'],
      ['luca', 'Die Mahngebühr könnte das Dach decken.', 'The fine would pay for a new roof.'],
    ],
    choices: [
      { text: ['Die Gebühr abarbeiten', 'Work off the fine'], then: [{ marks: 10 }, { strength: -4 }], lines: [['tell', 'Ihr sortiert vier Stunden Bücher. Bashir stempelt. Man hört ihn beinahe summen.', 'You shelve books for four hours. Bashir stamps. You can almost hear him hum.']] },
      { text: ['Das Buch suchen und selbst lesen', 'Find the book and read it yourself'], then: [{ grow: 'hero', key: 'shooting', by: 2 }, { marks: -4 }], lines: [['tell', 'Es lag unter dem Werkzeug. Auf Seite 9 steht mit Bleistift: „Einfach schießen!“', 'It was under the tools. On page 9 someone has written in pencil: “Just shoot!”']] },
    ],
  },
  {
    id: 'ev-luca-interview', moment: 'event', at: ['office', 'kiosk', 'library'], title: ['Vier Fragen, eine Antwort', 'Four questions, one answer'],
    lines: [
      ['luca', 'Für die Zeitung: Was war dein schlimmster Pass?', 'For the paper: what was your worst ever pass?'],
      ['hero', 'Der an dich gestern.', 'The one to you yesterday.'],
      ['luca', 'Ich schreibe: „Er denkt noch nach.“', 'I’ll put: “He is still thinking.”'],
    ],
    choices: [
      { text: ['Ihm Mut machen: „Spiel ihn einfach.“', 'Encourage him: “Just play it.”'], then: [{ promise: 'luca-assist', to: 'luca' }], lines: [['luca', 'Ein Tor vorlegen. In diesem Turnier. Ich notiere es, dann ist es wahr.', 'Set up a goal. In this tournament. I’m writing it down, so it’s true.']] },
      { text: ['Über dich selbst plaudern', 'Talk about yourself'], then: [{ mood: 4 }, { trust: 'luca', by: 3 }], lines: [['paper', 'EXKLUSIV: Stürmer schläft auch im Sitzen.', 'EXCLUSIVE: striker can sleep sitting up too.']] },
    ],
  },
  {
    id: 'ev-kaan-window', moment: 'event', at: ['market', 'towers', 'kiosk'], when: { here: ['kaan'] }, title: ['Ein Mann im Schaufenster', 'A man in the window'],
    lines: [
      ['tell', 'Im Fenster des Kaufhauses stehen vier Puppen im Trikot. Die linke winkt.', 'Four dummies in football shirts stand in the department store window. The one on the left waves.'],
      ['kaan', 'Ich mache nur Pause. Hier schauen die Leute wenigstens hin.', 'I’m on my break. At least people look at me in here.'],
    ],
    choices: [
      { text: ['Die ganze Mannschaft stellt sich dazu', 'The whole team joins him'], then: [{ mood: 8 }, { strength: -4 }, { trust: 'kaan', by: 5 }], lines: [['tell', 'Nach einer Stunde kauft jemand Gustls Mütze. Gustl hatte sie noch auf.', 'After an hour somebody buys Gustl’s cap. Gustl was still wearing it.']] },
      { text: ['„Zeig uns lieber die Linie links.“', '“Show us the left wing instead.”'], then: [{ plan: 'wing' }, { trust: 'kaan', by: 3 }], lines: [['kaan', 'Breit stehen. So breit, dass dich die Leute anfassen könnten. Dann rein.', 'Stand wide. So wide that people could touch you. Then cut in.']] },
      { text: ['Ihm zweimal die Startelf versprechen', 'Promise him two starts'], then: [{ promise: 'kaan-starts', to: 'kaan' }], lines: [['tell', 'Er stellt ein Schild ins Fenster: „Komme gleich wieder.“ Dann holt er seine Schuhe.', 'He puts a sign in the window: “Back shortly.” Then he fetches his boots.']] },
    ],
  },
  {
    id: 'ev-emil-late', moment: 'event', at: ['bakery', 'market', 'station'], title: ['Dreizehn Minuten', 'Thirteen minutes'],
    lines: [
      ['emil', 'Entschuldigung! Sieben Pizzen, ein Platten und eine Brücke, die oben war.', 'Sorry! Seven pizzas, a puncture and a bridge that was up.'],
      ['reimers', 'Hier gibt es keine Brücke, die hochgeht.', 'There’s no bridge here that goes up.'],
      ['emil', 'Deswegen hat es ja so gedauert.', 'That’s why it took so long.'],
    ],
    choices: [
      { text: ['„Sei pünktlich, dann beginnst du.“', '“Be on time and you’ll start.”'], then: [{ promise: 'emil-starts', to: 'emil' }], lines: [['emil', 'Pünktlich. Ich schreibe es mir auf die Hand. Auf welche?', 'On time. I’ll write it on my hand. Which one?']] },
      { text: ['Die Pizzen essen', 'Eat the pizzas'], then: [{ strength: 9 }, { trust: 'emil', by: -4 }], lines: [['emil', 'Die waren bestellt!', 'Those were ordered!'], ['bashir', 'Von uns.', 'By us.']] },
    ],
  },
  {
    id: 'ev-momo-dough', moment: 'event', at: ['bakery'], when: { here: ['momo'] }, title: ['Halb vier, Backstube', 'Half past three, bakery'],
    lines: [
      ['momo', 'Kneten ist wie Zweikampf. Nur dass der Teig irgendwann nachgibt.', 'Kneading is like tackling. Except that dough gives in eventually.'],
      ['tell', 'Es ist warm, es riecht gut, und du bist seit achtzehn Stunden wach.', 'It is warm, it smells good, and you have been awake for eighteen hours.'],
    ],
    choices: [
      { text: ['Bis sechs mitkneten', 'Knead until six'], then: [{ grow: 'hero', key: 'physical', by: 2 }, { strength: -5 }, { trust: 'momo', by: 6 }], lines: [['momo', 'Gut. Der hier ist deiner. Man sieht es.', 'Good. This one’s yours. You can tell.']] },
      { text: ['Auf den Mehlsäcken einschlafen', 'Fall asleep on the flour sacks'], then: [{ strength: 12 }, { trust: 'momo', by: 2 }], lines: [['momo', 'Ich habe um ihn herum gebacken.', 'I baked around him.']] },
      { text: ['Wetten: Tor im Turnier, sonst backst du', 'Bet: score in the tournament or bake'], then: [{ promise: 'hero-scores', to: 'momo' }], lines: [['momo', 'Drei Uhr. Schürze ist da. Ich hoffe beides.', 'Three o’clock. There’s an apron. I’m hoping for both.']] },
    ],
  },
  {
    id: 'ev-gustl-plea', moment: 'event', at: ['park', 'kiosk', 'bakery'], title: ['Neunzehn Jahre', 'Nineteen years'],
    lines: [
      ['gustl', 'Weißt du, wie viele Gründe es gibt, warum ein Ball nicht reingeht?', 'Do you know how many reasons there are for a ball not going in?'],
      ['hero', 'Wie viele?', 'How many?'],
      ['gustl', 'Zweihundertelf. Ich suche den zweihundertzwölften nicht. Ich hätte gern die Gelegenheit.', 'Two hundred and eleven. I’m not looking for the two hundred and twelfth. I’d just like the chance.'],
    ],
    when: { no: 'gustl-scored' },
    choices: [
      { text: ['„Du spielst im Turnier.“', '“You’ll play in the tournament.”'], then: [{ promise: 'gustl-plays', to: 'gustl' }], lines: [['gustl', 'Dann ziehe ich die guten Socken an.', 'Then I’ll wear the good socks.']] },
      { text: ['Mit ihm Abschlüsse üben', 'Practise finishing with him'], then: [{ grow: 'gustl', key: 'shooting', by: 3 }, { strength: -3 }, { trust: 'gustl', by: 5 }], lines: [['tell', 'Von dreißig gehen vier rein. Er zählt nur die vier.', 'Four out of thirty go in. He counts only the four.']] },
    ],
  },
  {
    id: 'ev-radio', moment: 'event', at: ['works', 'towers'], title: ['Nachts im Sender', 'The studio at night'],
    lines: [
      ['tell', 'Halb drei, ein Zimmer voller Kork. Bashir sitzt am Mikrofon. „Endstation, zwei Meter zehn, fallend.“ Dann Musik.', 'Half past two, a room lined with cork. Bashir sits at the microphone. “Last Stop, two metres ten, falling.” Then music.'],
      ['hero', 'Hört da jemand zu?', 'Is anybody listening?'],
      ['bashir', 'Schiffe.', 'Ships.'],
    ],
    choices: [
      { text: ['Im Flur Pässe üben, ohne ein Wort', 'Practise passing in the corridor, without a word'], then: [{ link: ['hero', 'bashir'], by: 0.25 }, { trust: 'bashir', by: 7 }, { strength: -4 }], lines: [['tell', 'Nach zwei Stunden weißt du, wo er steht, ohne hinzusehen.', 'After two hours you know where he is without looking.']] },
      { text: ['Dich ans Mikrofon setzen', 'Sit down at the microphone'], then: [{ mood: 6 }, { trust: 'bashir', by: 3 }], lines: [['tell', 'Du sagst die Ergebnisse vom Wochenende durch. Draußen auf dem Fluss hupt jemand. Dann noch einer.', 'You read out the weekend’s results. Out on the river somebody sounds his horn. Then somebody else.']] },
    ],
  },
  {
    id: 'ev-brothers-scaffold', moment: 'event', at: ['towers', 'works', 'church'], when: { no: 'brothers-talk' }, title: ['Gerüst ohne Dach', 'Scaffold without a roof'],
    lines: [
      ['tell', 'Ole baut das Gerüst. Arne deckt das Dach. Auf dieser Baustelle ist die oberste Stufe zwölf Zentimeter zu niedrig.', 'Ole puts up the scaffold. Arne does the roof. On this site the top step is five inches too low.'],
      ['arne', 'Sag ihm, zwölf Zentimeter.', 'Tell him, five inches.'],
      ['ole', 'Sag ihm, er soll wachsen.', 'Tell him to grow.'],
    ],
    choices: [
      { text: ['Dich auf die Stufe stellen und übersetzen', 'Stand on the step and translate'], then: [{ link: ['ole', 'arne'], by: 0.15 }, { strength: -3 }], lines: [['tell', 'Nach einer Stunde reden sie gleichzeitig mit dir. Das ist fast miteinander.', 'After an hour they both talk to you at once. That is almost with each other.']] },
      { text: ['Arne zur Sicherheit festhalten', 'Hold on to Arne, to be safe'], then: [{ trust: 'arne', by: 7 }, { grow: 'arne', key: 'physical', by: 1 }], lines: [['arne', 'Du kannst loslassen. Ich stehe seit zehn Minuten.', 'You can let go. I’ve been standing for ten minutes.']] },
      { text: ['Ole zwölf Zentimeter bauen helfen', 'Help Ole add five inches'], then: [{ trust: 'ole', by: 7 }, { grow: 'ole', key: 'physical', by: 1 }], lines: [['ole', 'Sag ihm nicht, dass ich es war.', 'Don’t tell him it was me.']] },
    ],
  },
  {
    id: 'ev-choir', moment: 'event', at: ['harbour', 'works', 'market'], title: ['Klaasen braucht einen Tenor', 'Klaasen needs a tenor'],
    lines: [
      ['klaasen', 'Unser Tenor hat Schicht. Könnt ihr singen?', 'Our tenor’s on shift. Can any of you sing?'],
      ['emil', 'Wie ein Engel, der zu spät kommt.', 'Like an angel who’s running late.'],
      ['klaasen', 'Reicht. Dafür zeige ich euch, wie man nachsetzt.', 'That’ll do. In return I’ll show you how to press.'],
    ],
    choices: [
      { text: ['Mitsingen und pressen lernen', 'Sing along and learn to press'], then: [{ plan: 'gegenpress' }, { strength: -6 }], lines: [['klaasen', 'Fünf Sekunden nach Ballverlust: alle hin. Auf den Refrain.', 'Five seconds after losing it: everybody in. On the chorus.']] },
      { text: ['Nur mitsingen', 'Just sing along'], then: [{ mood: 8 }], lines: [['tell', 'Am Kai gehen die Fenster auf. Zwei gehen wieder zu.', 'Along the quay the windows open. Two of them close again.']] },
    ],
  },
  {
    id: 'ev-chess', moment: 'event', at: ['park', 'library'], title: ['Schach gegen von Reuth', 'Chess against von Reuth'],
    lines: [
      ['reuth', 'Verzeihung, ist hier noch frei? Ich spiele gern gegen Leute, die man nicht berechnen kann.', 'I beg your pardon, is this seat taken? I enjoy playing people one cannot calculate.'],
      ['hero', 'Ich kenne die Regeln nicht.', 'I don’t know the rules.'],
      ['reuth', 'Eben.', 'Precisely.'],
    ],
    choices: [
      { text: ['Spielen und gut zusehen', 'Play and watch closely'], then: [{ plan: 'possession' }, { mood: -2 }], lines: [['reuth', 'Sie wollen immer den König. Nehmen Sie doch erst einmal das Feld. Danke für die Partie.', 'You always want the king. Do take the board first. Thank you for the game.']] },
      { text: ['Ihm Schulhofregeln beibringen', 'Teach him playground rules'], then: [{ mood: 6 }, { grow: 'MID', key: 'passing', by: 1 }], lines: [['reuth', 'Ich darf also „Meiner!“ rufen, und dann ist er meiner? Faszinierend.', 'So I may shout “Mine!”, and then it is mine? Fascinating.']] },
    ],
  },
  {
    id: 'ev-wall', moment: 'event', at: ['towers', 'cage', 'park'], title: ['Die Wand der Hochhäuser', 'The wall at the towers'],
    lines: [
      ['tell', 'Ein alter Mann schießt einen Ball gegen die Wand. Er kommt jedes Mal auf denselben Fuß zurück.', 'An old man kicks a ball against the wall. Every time it comes back to the same foot.'],
      ['hero', 'Wie machen Sie das?', 'How do you do that?'],
      ['tell', '„Vierzig Jahre“, sagt er. „Die Wand ist inzwischen müde.“', '“Forty years,” he says. “The wall’s tired by now.”'],
    ],
    choices: [
      { text: ['Eine Stunde mit der Wand', 'An hour with the wall'], then: [{ grow: 'hero', key: 'passing', by: 2 }, { strength: -3 }], lines: [['tell', 'Die Wand gewinnt. Aber nur nach Punkten.', 'The wall wins. But only on points.']] },
      { text: ['Ihn zum Training mitnehmen', 'Take him along to training'], then: [{ grow: 'MID', key: 'passing', by: 1 }, { grow: 'DEF', key: 'passing', by: 1 }], lines: [['tell', 'Er sagt den ganzen Nachmittag nur: „Noch mal.“', 'All afternoon he only says: “Again.”']] },
    ],
  },
  {
    id: 'ev-storm-roof', moment: 'event', at: ['church', 'gardens', 'harbour'], when: { part: ['autumn', 'winter'] }, title: ['Das Dach will weg', 'The roof wants to leave'],
    lines: [
      ['tell', 'Sturm. Das Dach der Kabine hebt sich wie ein Deckel. Arne steht schon drauf.', 'A gale. The changing-room roof lifts like a lid. Arne is already standing on it.'],
      ['arne', 'Jemand müsste die andere Seite halten!', 'Somebody has to hold the other side!'],
    ],
    choices: [
      { text: ['Alle aufs Dach', 'Everybody onto the roof'], risk: { odds: 70, good: [{ mood: 7 }, { grow: 'DEF', key: 'physical', by: 1 }], bad: [{ out: 'A', rounds: 1 }, { mood: 3 }], goodLines: [['tell', 'Ihr sitzt zu zwölft auf dem Dach, bis es hell wird. Es ist das beste Training des Jahres.', 'Twelve of you sit on the roof until it gets light. It is the best training session of the year.']], badLines: [['tell', '{A} kommt schneller herunter als geplant. Der Knöchel ist blau, die Geschichte ist gut.', '{A} comes down faster than planned. The ankle is blue, the story is good.']] } },
      { text: ['Das Dach fliegen lassen', 'Let the roof go'], then: [{ bricks: -1 }, { trust: 'arne', by: -3 }, { strength: 5 }], lines: [['jupp', 'Liegt auf Route 9. Ich habe einen Zettel drangemacht.', 'It’s on round 9. I’ve left a card.']] },
    ],
    cast: [{ group: 'DEF' }],
  },
  {
    id: 'ev-ice', moment: 'event', at: ['harbour', 'park', 'gardens'], when: { part: 'winter', here: ['hinnerk'] }, title: ['Der Kanal trägt', 'The canal is holding'],
    lines: [
      ['tell', 'Der Kanal ist zugefroren. Auf dem Eis liegen zwei Mützen im Abstand eines Tores.', 'The canal has frozen over. On the ice lie two caps, a goal’s width apart.'],
      ['hinnerk', 'Ich bin hundertvier Kilo. Ich schaue von hier.', 'I’m sixteen stone. I’ll watch from here.'],
    ],
    choices: [
      { text: ['Spielen', 'Play'], then: [{ grow: 'all', key: 'dribbling', by: 1 }, { strength: -6 }, { mood: 4 }], lines: [['tell', 'Niemand kann bremsen. Es wird das fairste Spiel der Saison, weil alle liegen.', 'Nobody can brake. It is the fairest match of the year, because everyone is lying down.']] },
      { text: ['Hinnerk Gesellschaft leisten', 'Keep Hinnerk company'], then: [{ trust: 'hinnerk', by: 8 }, { strength: 5 }], lines: [['hinnerk', 'Da liegt einer. Und da. Das ist schön.', 'One down. And another. Lovely.']] },
    ],
  },
  {
    id: 'ev-hinnerk-crane', moment: 'event', at: ['harbour', 'works'], when: { here: ['hinnerk'] }, title: ['Vierzig Meter über allem', 'Forty metres up'],
    lines: [
      ['hinnerk', 'Komm hoch. Von hier siehst du jede Abseitsfalle im Bezirk.', 'Come up. You can see every offside trap in the district from here.'],
      ['tell', 'Der Kran wippt. Hinnerk isst ein Ei.', 'The crane sways. Hinnerk is eating an egg.'],
    ],
    choices: [
      { text: ['Hochklettern', 'Climb up'], then: [{ tonic: 'defending', by: 4, group: 'all' }, { trust: 'hinnerk', by: 6 }], lines: [['hero', 'Man sieht alle Lücken.', 'You can see all the gaps.'], ['hinnerk', 'Ich stehe seit zwanzig Jahren in denen.', 'I’ve been standing in them for twenty years.']] },
      { text: ['Von unten winken', 'Wave from below'], then: [{ strength: 4 }, { trust: 'hinnerk', by: 1 }], lines: [['hinnerk', 'Dann fang!', 'Then catch!'], ['tell', 'Es war das zweite Ei.', 'It was the second egg.']] },
    ],
  },
  {
    id: 'ev-shirts', moment: 'event', at: ['market', 'towers'], when: { no: 'brothers-talk' }, title: ['Zu heiß gewaschen', 'Washed too hot'],
    lines: [
      ['tell', 'Ole hat die Trikots gewaschen. Sie sind jetzt rosa und passen einer Katze.', 'Ole has washed the shirts. They are pink now and would fit a cat.'],
      ['ole', 'Auf der Maschine stand „Kochen“.', 'The machine said “boil”.'],
      ['arne', 'Sag ihm, das war meine Maschine.', 'Tell him that was my machine.'],
    ],
    choices: [
      { text: ['So spielen. Mit erhobenem Kopf.', 'Wear them. Heads held high.'], then: [{ mood: 7 }, { tonic: 'physical', by: 3, group: 'all' }], lines: [['gustl', 'Rosa macht mich jünger. Und breiter.', 'Pink makes me look younger. And wider.']] },
      { text: ['Neue kaufen', 'Buy new ones'], then: [{ bricks: -1 }, { trust: 'ole', by: 6 }], lines: [['ole', 'Ich zahl es zurück. In Gerüst.', 'I’ll pay you back. In scaffolding.']] },
    ],
  },
  {
    id: 'ev-brothers-roof', moment: 'event', at: ['towers', 'works', 'church'], when: { flag: 'brothers-talk' }, title: ['Zwei auf dem Dach', 'Two on a roof'],
    lines: [
      ['tell', 'Ole steht oben auf dem Dach, Arne unten beim Gerüst. Sie haben getauscht.', 'Ole is up on the roof, Arne down by the scaffold. They have swapped.'],
      ['arne', 'Er wollte wissen, wie das ist, wenn man sich auf mich verlässt.', 'He wanted to know what it’s like to rely on me.'],
      ['ole', 'Wackelig!', 'Wobbly!'],
    ],
    choices: [
      { text: ['Auch hinaufklettern', 'Climb up as well'], then: [{ grow: 'hero', key: 'physical', by: 1 }, { mood: 4 }], lines: [['tell', 'Von oben sieht man die Schleife, den Platz und einen Punkt, der darauf im Kreis läuft. Der Punkt ist Gustl.', 'From up there you can see the loop, the pitch and a dot running round it in circles. The dot is Gustl.']] },
      { text: ['Das Gerüst mit Arne nachziehen', 'Tighten the scaffold with Arne'], then: [{ link: ['ole', 'arne'], by: 0.1 }, { grow: 'DEF', key: 'defending', by: 1 }], lines: [['tell', 'Arne zieht jede Schraube zweimal an. Die unter seinem Bruder dreimal.', 'Arne tightens every bolt twice. The ones under his brother three times.']] },
    ],
  },
  {
    id: 'ev-photo-b', moment: 'event', at: ['park', 'harbour', 'station', 'church'], when: { flag: 'brothers-talk' }, title: ['Noch ein Foto', 'Another photo'],
    lines: [
      ['luca', 'Ole und Arne, ihr steht so dicht, man sieht nur einen.', 'Ole, Arne, you’re so close together I can only see one of you.'],
      ['ole', 'Dann schreib „Petersen“ drunter.', 'Then write “Petersen” underneath.'],
    ],
    choices: [
      { text: ['Das alte Foto daneben hängen', 'Hang the old photo next to it'], then: [{ mood: 6 }, { link: ['ole', 'arne'], by: 0.1 }], lines: [['tell', 'Reimers misst den Abstand zwischen den beiden Bildern dreimal nach und hängt sie dann doch ohne Lücke.', 'Reimers measures the gap between the two pictures three times and in the end hangs them without one.']] },
      { text: ['Ein Foto für jeden, zum Mitnehmen', 'A copy for everybody to take home'], then: [{ bricks: -1 }, { mood: 9 }], lines: [['tell', 'Monate später siehst du eins am Armaturenbrett der 9, eins im Kran und eins in der Kantine über dem Herd, leicht gekocht.', 'Months later you find one on the dashboard of the 9, one in the crane and one above the canteen stove, slightly cooked.']] },
    ],
  },
  {
    id: 'ev-bet-cards', moment: 'event', at: ['kiosk', 'harbour', 'depot'], title: ['Skat mit Matrosen', 'Cards with sailors'],
    lines: [
      ['tell', 'Drei Matrosen, ein Fass als Tisch. Der Einsatz sind Ziegel. Warum sie Ziegel haben, fragt man besser nicht.', 'Three sailors, a barrel for a table. They are playing for bricks. Best not to ask why they have bricks.'],
      ['onno', 'Ich kenne die. Die betrügen. Ich auch.', 'I know them. They cheat. So do I.'],
    ],
    choices: [
      { text: ['Mit Onno einsteigen', 'Join in with Onno'], risk: { odds: 45, good: [{ bricks: 2 }, { trust: 'onno', by: 4 }], bad: [{ bricks: -1 }, { mood: 2 }], goodLines: [['onno', 'Fünf Asse. Das war knapp.', 'Five aces. That was close.']], badLines: [['onno', 'Sie hatten sechs.', 'They had six.']] } },
      { text: ['Den Matrosen Fußball beibringen', 'Teach the sailors football'], then: [{ mood: 5 }, { grow: 'hero', key: 'dribbling', by: 1 }], lines: [['tell', 'Sie spielen, wie sie gehen. Man weiß nie, wohin.', 'They play the way they walk. You never know where to.']] },
    ],
  },
  {
    id: 'ev-foghorn', moment: 'event', at: ['harbour'], when: { part: ['autumn', 'winter', 'spring'] }, title: ['Nebel', 'Fog'],
    lines: [
      ['tell', 'Man sieht die eigene Hand nicht. Man hört nur Wasser und Möwen mit Halsschmerzen.', 'You cannot see your own hand. You hear water, and gulls with sore throats.'],
      ['piet', 'Bei Nebel fahre ich nach Gehör.', 'In fog I drive by ear.'],
    ],
    choices: [
      { text: ['Training nach Gehör', 'Train by ear'], then: [{ grow: 'GK', key: 'goalkeeping', by: 2 }, { link: ['hero', 'luca'], by: 0.15 }, { strength: -4 }], lines: [['luca', 'Ruf deinen Namen, dann passe ich dahin, wo du nicht bist.', 'Shout your name and I’ll pass to where you aren’t.']] },
      { text: ['Abwarten und Tee', 'Wait it out with tea'], then: [{ strength: 8 }], lines: [['tell', 'Als der Nebel geht, steht ein Schiff auf dem Platz. Nein. Eine Bahn. Gut.', 'When the fog lifts there is a ship on the pitch. No. A tram. Good.']] },
    ],
  },
  {
    id: 'ev-newcomer-home', moment: 'event', at: ['towers', 'station', 'kiosk', 'bakery'], cast: [{ newcomer: true }], title: ['{A} kommt nicht rein', '{A} is locked out'],
    lines: [
      ['tell', '{A} sitzt auf seinem Koffer vor einer Tür. Der Schlüssel liegt drin. Es regnet, aber nur auf ihn.', '{A} is sitting on his suitcase outside a door. The key is inside. It is raining, but only on him.'],
      ['A', 'Der Schlüsseldienst kommt morgen. Hat er gestern gesagt.', 'The locksmith’s coming tomorrow. He said so yesterday.'],
    ],
    choices: [
      { text: ['Ihn bei dir schlafen lassen', 'Let him sleep at yours'], then: [{ trust: 'A', by: 14 }, { link: ['hero', 'A'], by: 0.2 }, { strength: -3 }], lines: [['A', 'Du schnarchst. Danke.', 'You snore. Thank you.']] },
      { text: ['Onno holen', 'Fetch Onno'], then: [{ trust: 'A', by: 6 }, { trust: 'onno', by: 4 }], lines: [['tell', 'Die Tür ist offen. Die Tür ist auch weg.', 'The door is open. The door is also gone.']] },
    ],
  },
  {
    id: 'ev-newcomer-skill', moment: 'event', at: ['park', 'works', 'market', 'church'], cast: [{ newcomer: true }], title: ['Was {A} noch kann', 'What else {A} can do'],
    lines: [
      ['tell', '{A} jongliert mit drei Bällen und einer Zitrone. Er hört sofort auf, als er dich sieht.', '{A} is juggling three balls and a lemon. He stops the moment he sees you.'],
      ['A', 'Das hat nichts mit Fußball zu tun.', 'That’s got nothing to do with football.'],
    ],
    choices: [
      { text: ['„Zeig es allen.“', '“Show everybody.”'], then: [{ trust: 'A', by: 8 }, { mood: 5 }], lines: [['A', 'Alle? Gut. Aber dann mit vier.', 'Everybody? Fine. With four, then.']] },
      { text: ['„Mach das mal mit dem Fuß.“', '“Now do it with your foot.”'], then: [{ grow: 'A', key: 'dribbling', by: 3 }, { trust: 'A', by: 3 }], lines: [['tell', 'Die Zitrone überlebt es nicht. Der Rest sieht gut aus.', 'The lemon does not survive. The rest looks good.']] },
    ],
  },
  {
    id: 'ev-two-argue', moment: 'event', at: ['park', 'towers', 'cage', 'station'], cast: [{}, {}], title: ['{A} gegen {B}', '{A} versus {B}'],
    lines: [
      ['A', 'Der war drin.', 'That was in.'],
      ['B', 'Der war am Pfosten.', 'That hit the post.'],
      ['hero', 'Wir haben keinen Pfosten. Das ist ein Busch.', 'We haven’t got a post. That’s a bush.'],
      ['B', 'Er war am Busch.', 'It hit the bush.'],
    ],
    choices: [
      { text: ['{A} recht geben', 'Side with {A}'], then: [{ trust: 'A', by: 7 }, { trust: 'B', by: -5 }], lines: [['A', 'Danke. Der Busch hat sogar genickt.', 'Thank you. Even the bush nodded.']] },
      { text: ['{B} recht geben', 'Side with {B}'], then: [{ trust: 'B', by: 7 }, { trust: 'A', by: -5 }], lines: [['B', 'Man sieht noch den Abdruck. Im Busch.', 'You can still see the mark. In the bush.']] },
      { text: ['Beide zusammen einen Pfosten bauen lassen', 'Make them build a post together'], then: [{ link: ['A', 'B'], by: 0.25 }, { strength: -3 }], lines: [['tell', 'Es wird ein schiefer Pfosten. Sie sind sehr stolz auf ihn.', 'It is a crooked post. They are very proud of it.']] },
    ],
  },
  {
    id: 'ev-tired', moment: 'event', at: ['park', 'bakery', 'kiosk', 'office'], weight: 2, when: { strength: [0, 62] }, title: ['Alle schlafen', 'Everybody is asleep'],
    lines: [
      ['tell', 'Mannschaftsbesprechung. Alle haben die Augen zu. Keiner weiß, wer angefangen hat.', 'Team meeting. Everybody’s eyes are closed. Nobody knows who started it.'],
      ['reimers', 'Gut. Dann besprechen wir das im Traum.', 'Fine. Then we’ll discuss it in our dreams.'],
    ],
    choices: [
      { text: ['Schlafen lassen', 'Let them sleep'], then: [{ strength: 16 }, { marks: -3 }], lines: [['tell', 'Um vier wird geweckt. Von Quast, mit Keksen.', 'They are woken at four. By Quast, with biscuits.']] },
      { text: ['Kaltes Wasser', 'Cold water'], then: [{ grow: 'all', key: 'stamina', by: 1 }, { mood: -4 }], lines: [['gustl', 'Ich war wach. Ich habe mit geschlossenen Augen zugehört.', 'I was awake. I was listening with my eyes closed.']] },
    ],
  },
  {
    id: 'ev-low-mood', moment: 'event', at: ['kiosk', 'harbour', 'church', 'park', 'bakery'], weight: 2.4, when: { mood: [0, 52], no: 'gustl-scored' }, title: ['Der Tisch hinten links', 'The table at the back'],
    lines: [
      ['tell', 'Niemand redet. Tammo dreht ein Salzfass. Emil ist pünktlich, und keiner merkt es.', 'Nobody is talking. Tammo turns a salt cellar. Emil is on time and nobody notices.'],
      ['gustl', 'Ich habe neunzehn Jahre nicht getroffen und jeden Tag gut gegessen. Nur zur Einordnung.', 'I’ve gone nineteen years without a goal and eaten well every day. Just for perspective.'],
    ],
    choices: [
      { text: ['Erzählen, wie du in der Bahn aufgewacht bist', 'Tell them how you woke up on the tram'], then: [{ mood: 12 }], lines: [['piet', 'Er hat gelächelt. Die ganze Fahrt. Ich habe ihn trotzdem geweckt.', 'He was smiling. The whole way. I woke him up anyway.']] },
      { text: ['Alle raus, noch eine Runde, im Dunkeln', 'Everybody out, one more lap, in the dark'], then: [{ mood: 5 }, { grow: 'all', key: 'stamina', by: 1 }, { strength: -6 }], lines: [['tell', 'In der dritten Runde lacht jemand. In der vierten fast alle.', 'On the third lap somebody laughs. On the fourth, nearly everyone.']] },
    ],
  },
  {
    id: 'ev-detention', moment: 'event', at: ['office', 'library', 'station'], weight: 2.4, when: { marks: [0, 45] }, title: ['Ein Gespräch unter Vierzig', 'A conversation below forty'],
    lines: [
      ['quast', 'Ihre Noten stehen ungefähr dort, wo die Linie 9 endet.', 'Your marks are roughly where the number 9 ends.'],
      ['hero', 'Am Ende?', 'At the end?'],
      ['quast', 'Kurz davor. Da kann man noch wenden.', 'Just before it. One can still turn round.'],
    ],
    choices: [
      { text: ['Nachholen, das ganze Wochenende', 'Catch up, all weekend'], then: [{ marks: 16 }, { strength: -4 }, { mood: -3 }], lines: [['quast', 'Sie haben im Stehen gelernt. Das ist neu.', 'You studied standing up. That is new.']] },
      { text: ['Ein Referat über die Viererkette', 'Give a talk on the back four'], then: [{ marks: 8 }, { grow: 'DEF', key: 'defending', by: 1 }], lines: [['quast', 'Ich habe es nicht verstanden, aber ich war gefesselt.', 'I did not understand it, but I was gripped.']] },
    ],
  },
  {
    id: 'ev-photo', moment: 'event', at: ['park', 'harbour', 'station', 'church'], when: { no: 'brothers-talk' }, title: ['Mannschaftsfoto', 'Team photo'],
    lines: [
      ['luca', 'Alle still. Emil fehlt. Gut, Emil ist da. Jetzt fehlt Ole. Warum steht Ole im Nachbarbild?', 'Hold still. Emil’s missing. Right, Emil’s here. Now Ole’s missing. Why is Ole standing in a different photo?'],
      ['arne', 'Sag ihm, er kann ruhig näher kommen.', 'Tell him he’s allowed to come closer.'],
    ],
    choices: [
      { text: ['Ein ernstes Foto', 'A serious photo'], then: [{ tonic: 'defending', by: 3, group: 'all' }], lines: [['tell', 'Alle schauen wie Zollbeamte. Es wirkt.', 'Everybody looks like a customs officer. It works.']] },
      { text: ['Ein Foto im Sprung', 'A photo in mid-air'], then: [{ mood: 7 }], lines: [['tell', 'Alle in der Luft. Gustl war auch in der Luft, sagt er, nur etwas später.', 'Everyone in the air. Gustl says he was in the air too, a little later.']] },
    ],
  },
  {
    id: 'ev-market-stall', moment: 'event', at: ['market'], title: ['Kuchen für Ziegel', 'Cake for bricks'],
    lines: [
      ['reimers', 'Wir könnten Kuchen verkaufen. Für das Dach. Hat mein Vater schon gemacht.', 'We could sell cake. For the roof. My father did it too.'],
      ['hero', 'Und?', 'And?'],
      ['reimers', 'Das Dach ist von damals.', 'That’s the roof we’ve got.'],
    ],
    choices: [
      { text: ['Backen und verkaufen', 'Bake and sell'], then: [{ bricks: 2 }, { strength: -6 }, { marks: -3 }], lines: [['gustl', 'Ich war Qualitätskontrolle. Von allem.', 'I was quality control. On all of it.']] },
      { text: ['Alles selbst essen', 'Eat it all yourselves'], then: [{ mood: 9 }, { strength: 4 }], lines: [['reimers', 'So hat es mein Vater am Ende auch gemacht.', 'That’s how it ended with my father as well.']] },
    ],
  },
  {
    id: 'ev-stranger-coach', moment: 'event', at: ['park', 'cage', 'station', 'towers'], title: ['Ein Herr mit Hut', 'A man in a hat'],
    lines: [
      ['tell', 'Seit drei Tagen steht ein Herr mit Hut am Rand. Heute räuspert er sich.', 'For three days a man in a hat has been standing on the touchline. Today he clears his throat.'],
      ['tell', '„Ihr Zehner dreht sich immer nach rechts“, sagt er. „Ich wollte es nur loswerden.“', '“Your number ten always turns right,” he says. “I just had to get that off my chest.”'],
    ],
    choices: [
      { text: ['Luca nach links drehen lassen', 'Make Luca turn left'], then: [{ grow: 'luca', key: 'dribbling', by: 3 }, { trust: 'luca', by: -2 }], lines: [['luca', 'Da drüben ist ja auch was.', 'There’s something on this side as well.']] },
      { text: ['Den Herrn nach allem anderen fragen', 'Ask him about everything else'], then: [{ tonic: 'passing', by: 4, group: 'MID' }, { strength: -2 }], lines: [['tell', 'Er redet zwei Stunden. Beim Gehen sagt er: „Ich verstehe gar nichts von Fußball. Ich bin Uhrmacher.“', 'He talks for two hours. On leaving he says: “I know nothing about football. I mend clocks.”']] },
    ],
  },
  {
    id: 'ev-nils-alone', moment: 'event', at: ['station', 'harbour', 'library'], when: { here: ['nils'], trust: { nils: [0, 70] } }, title: ['Nils und die Busse', 'Nils and the buses'],
    lines: [
      ['tell', 'Nils sitzt an der Haltestelle. Er steigt nirgends ein. Er schaut nur.', 'Nils is sitting at the stop. He is not getting on anything. He is just looking.'],
      ['nils', 'An jeder Schule gab es eine Nummer, die nach Hause fuhr. Ich habe mir nie gemerkt, welche.', 'At every school there was a number that went home. I never bothered to remember which.'],
    ],
    choices: [
      { text: ['Dich dazusetzen', 'Sit down with him'], then: [{ trust: 'nils', by: 10 }], lines: [['hero', 'Hier ist es einfach. Es gibt nur eine.', 'It’s easy here. There’s only the one.']] },
      { text: ['Ihm zwei Turnierspiele versprechen', 'Promise him two tournament starts'], then: [{ promise: 'nils-starts', to: 'nils' }, { trust: 'nils', by: 3 }], lines: [['nils', 'Versprochen wurde mir viel. Ich schreibe das Datum dazu.', 'I’ve been promised a lot. I’ll write the date next to it.']] },
      { text: ['Ihm ein Duell anbieten', 'Challenge him to a duel'], then: [{ grow: 'nils', key: 'defending', by: 2 }, { grow: 'hero', key: 'dribbling', by: 1 }, { strength: -4 }], lines: [['nils', 'Fünf zu fünf. Bei den anderen Schulen habe ich immer verloren. Absichtlich.', 'Five all. At the other schools I always lost. On purpose.']] },
    ],
  },
  {
    id: 'ev-tram-cable', moment: 'event', at: ['depot', 'station'], when: { no: 'site' }, title: ['Oberleitung', 'Overhead line'],
    lines: [
      ['tell', 'Der Ball hängt in der Oberleitung. Die 9 steht. Hinter der 9 steht die nächste 9.', 'The ball is caught in the overhead line. The 9 has stopped. Behind the 9 stands the next 9.'],
      ['piet', 'Ich habe das gemeldet. Ich habe gesagt: ein Vogel. Ein runder.', 'I’ve reported it. I said it was a bird. A round one.'],
    ],
    choices: [
      { text: ['Räuberleiter', 'Human pyramid'], risk: { odds: 60, good: [{ mood: 8 }, { grow: 'DEF', key: 'physical', by: 1 }], bad: [{ strength: -8 }, { mood: 4 }], goodLines: [['tell', 'Fünf Mann hoch. Fahrgäste zahlen freiwillig noch einmal.', 'Five men high. Passengers volunteer to pay again.']], badLines: [['tell', 'Die Pyramide hält vier Sekunden. Der Ball kommt von allein herunter. Nachher.', 'The pyramid holds for four seconds. The ball comes down by itself. Afterwards.']] } },
      { text: ['Warten und mit den Fahrgästen reden', 'Wait, and talk to the passengers'], then: [{ trust: 'piet', by: 5 }, { mood: 4 }], lines: [['piet', 'Zwei wollen am Samstag kommen. Einer hat nach dem Vogel gefragt.', 'Two of them want to come on Saturday. One asked after the bird.']] },
    ],
  },
  {
    id: 'ev-doctor', moment: 'event', at: ['office', 'market', 'towers'], title: ['Die Schuluntersuchung', 'The school medical'],
    lines: [
      ['tell', 'Der Amtsarzt misst, horcht und schreibt. Bei Gustl horcht er zweimal.', 'The medical officer measures, listens and writes. With Gustl he listens twice.'],
      ['gustl', 'Und?', 'Well?'],
      ['tell', '„Sie sind völlig gesund“, sagt er. „Ich verstehe es nicht.“', '“You are perfectly healthy,” he says. “I don’t understand it.”'],
    ],
    choices: [
      { text: ['Seinen Rat befolgen: früh ins Bett', 'Take his advice: early to bed'], then: [{ strength: 10 }, { mood: -2 }], lines: [['momo', 'Ich gehe um sieben schlafen. Ihr seid alle neu in dem Geschäft.', 'I go to bed at seven. You’re all new to this.']], when: { here: ['momo'] } },
      { text: ['Seinen Rat befolgen: früh ins Bett', 'Take his advice: early to bed'], then: [{ strength: 10 }, { mood: -2 }], lines: [['bashir', 'Ich arbeite nachts.', 'I work nights.']], when: { gone: ['momo'] } },
      { text: ['Ihn überreden, den Platz krankzuschreiben', 'Get him to sign the pitch off sick'], then: [{ bricks: 1 }, { trust: 'tammo', by: 5 }], lines: [['tammo', 'Befund: zu wenig Grün, zu viele Stollen.', 'Diagnosis: not enough green, too many studs.']] },
    ],
  },
];
