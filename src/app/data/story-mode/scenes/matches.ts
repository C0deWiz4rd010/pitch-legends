import type { Scene } from '../../../core/story/scene';

/** What is said around matches. Every one of these needs something that really happened on the pitch. */
export const MATCHES: readonly Scene[] = [
  {
    id: 'm-first-win', moment: 'after', must: true, once: true, when: { facts: ['firstWin'] }, title: ['Was macht man jetzt?', 'What do we do now?'],
    lines: [
      ['tell', 'Der Schiedsrichter pfeift ab. Ihr habt gewonnen. Keiner bewegt sich.', 'The referee blows for full time. You have won. Nobody moves.'],
      ['tammo', 'Und jetzt?', 'And now?'],
      ['gustl', 'Ich glaube, man umarmt sich.', 'I think you’re supposed to hug.'],
      ['tell', 'Es dauert einen Moment, bis alle wissen, wohin mit den Armen.', 'It takes a moment until everybody knows where the arms go.'],
    ],
    then: [{ mood: 6 }, { grow: 'all', key: 'stamina', by: 1 }],
  },
  {
    id: 'm-gustl', moment: 'after', must: true, once: true, weight: 50, when: { facts: ['gustlScored'] }, title: ['Der zweihundertzwölfte', 'The two hundred and twelfth'],
    lines: [
      ['tell', 'Gustl steht noch immer da, wo er geschossen hat.', 'Gustl is still standing where he took the shot.'],
      ['gustl', 'Ich habe keinen Grund gefunden.', 'I couldn’t find a reason.'],
      ['hero', 'Wofür?', 'For what?'],
      ['gustl', 'Dass er nicht reingeht. Ich habe gesucht. Da war er schon drin.', 'For it not going in. I was looking. And then it was in.'],
      ['reimers', 'Kantine zahlt.', 'Drinks are on the canteen.'],
      ['gustl', 'Die Kantine bin praktisch ich.', 'I practically am the canteen.'],
    ],
    then: [{ mood: 12 }, { trust: 'gustl', by: 20 }, { grow: 'gustl', key: 'shooting', by: 3 }, { trait: 'gustl', id: 'iceveins' }],
  },
  {
    id: 'm-rival-beaten', moment: 'after', must: true, once: true, weight: 20, when: { facts: ['won', 'vsRival'], endless: false }, title: ['Auch dienstags', 'On Tuesdays too'],
    lines: [
      ['tell', 'Nach dem Abpfiff steht Voigt noch im Tor. Er schaut nicht auf die Tafel. Er zählt eure Leute.', 'After the final whistle Voigt is still in goal. He is not looking at the scoreboard. He is counting your men.'],
      ['voigt', 'Ihr wart wirklich alle da.', 'You really were all there.'],
      ['hero', 'Auch dienstags.', 'On Tuesdays too.'],
      ['voigt', 'Ja. Das hat man gesehen.', 'Yes. It showed.'],
    ],
    choices: [
      { text: ['Ihm die Hand geben', 'Shake his hand'], then: [{ respect: 15 }, { friction: -5 }], lines: [['voigt', 'Sind die Haken noch am Tor?', 'Are the hooks still on the goal?'], ['hero', 'Alle vier.', 'All four.']] },
      { text: ['Jubeln, dass man es an der Mole hört', 'Cheer so loud they hear it at New Pier'], then: [{ mood: 10 }, { friction: 12 }], lines: [['gustl', 'Die hören das. Die Fenster sind dreifach verglast, aber die hören das.', 'They’ll hear that. They’ve got triple glazing, but they’ll hear that.']] },
    ],
  },
  {
    id: 'm-held', moment: 'after', weight: 5, rest: 120, when: { facts: ['vsRival', 'heldByRival', 'heroBlank'], endless: false }, title: ['Der Mann im Weg', 'The man in the way'],
    lines: [
      ['hero', 'Der war drin. Und der danach auch. Und der danach.', 'That one was in. So was the next. And the one after.'],
      ['reimers', 'Der stand bei uns zwei Jahre allein im Tor. Da wird man entweder gut oder traurig. Er war immer gründlich.', 'He stood in our goal on his own for two years. That makes you either good or sad. He was always thorough.'],
    ],
    choices: [
      { text: ['Ihn fragen, woran er es sieht', 'Ask him what gives you away'], then: [{ respect: 8 }, { grow: 'hero', key: 'shooting', by: 1 }], lines: [['voigt', 'Du holst Luft, bevor du schießt.', 'You breathe in before you shoot.']] },
      { text: ['Hundert Schüsse, allein, im Dunkeln', 'A hundred shots, alone, in the dark'], then: [{ grow: 'hero', key: 'shooting', by: 2 }, { strength: -5 }, { friction: 4 }], lines: [['tell', 'Nach dem achtzigsten holt Reimers die Lampe. Er sagt nichts. Er hält sie nur.', 'After the eightieth Reimers fetches the lamp. He says nothing. He just holds it.']] },
    ],
  },
  {
    id: 'm-rival-lost', moment: 'after', weight: 3, rest: 100, when: { facts: ['vsRival', 'lost'], endless: false, no: 'site' }, title: ['Gute Heimfahrt', 'Safe journey'],
    lines: [
      ['voigt', 'Gute Heimfahrt. Die Bahn geht in vier Minuten.', 'Safe journey. Your tram leaves in four minutes.'],
      ['piet', 'Drei. Aber danke.', 'Three. But thank you.'],
      ['hero', 'Er kennt den Fahrplan noch.', 'He still knows the timetable.'],
      ['gustl', 'Das ist ja das Schlimme daran.', 'That’s the sad part.'],
    ],
    choices: [
      { text: ['Ihm gratulieren', 'Congratulate him'], then: [{ respect: 7 }, { mood: -2 }], lines: [['voigt', 'Ihr wart näher dran, als in unserem Bericht stehen wird.', 'You were closer than our report will say.']] },
      { text: ['„Bis zum nächsten Mal.“', '“Until next time.”'], then: [{ friction: 4 }, { mood: 4 }], lines: [['tell', 'In der Bahn singt jemand. Leise, falsch, aber trotzig.', 'On the tram somebody is singing. Quietly, out of tune, but defiantly.']] },
    ],
  },
  {
    id: 'm-rival-lost-bus', moment: 'after', weight: 3, rest: 100, when: { facts: ['vsRival', 'lost'], endless: false, flag: 'site' }, title: ['Mein Beileid', 'My condolences'],
    lines: [
      ['voigt', 'Gute Heimfahrt. Womit eigentlich?', 'Safe journey. By what, actually?'],
      ['piet', 'Bus.', 'Bus.'],
      ['voigt', 'Mein Beileid.', 'My condolences.'],
      ['tell', 'Er meint nicht das Spiel. Er geht ein Stück neben dem Bus her, bis der dritte Gang drin ist.', 'He does not mean the match. He walks beside the bus for a while, until it finds third gear.'],
    ],
    then: [{ respect: 4 }, { mood: 2 }],
  },
  {
    id: 'm-rival-new', moment: 'after', weight: 4, rest: 70, when: { facts: ['vsRival'], endless: true }, title: ['Malte stellt sich vor', 'Malte introduces himself'],
    lines: [
      ['tell', 'Der neue Torwart der Mole gibt jedem von euch die Hand. Er hat eine Liste dabei, damit er keinen vergisst.', 'New Pier’s new keeper shakes hands with every one of you. He has a list so that he won’t forget anybody.'],
      ['gustl', 'Wer hat dir denn das beigebracht?', 'Who taught you that, then?'],
      ['tell', 'Der Neue zeigt auf die Tribüne. Da sitzt Voigt und tut, als läse er.', 'The new man points at the stand. There sits Voigt, pretending to read.'],
    ],
    then: [{ respect: 3 }, { mood: 4 }],
  },
  {
    id: 'm-late', moment: 'after', weight: 5, when: { facts: ['lateWinner'], no: 'site' }, title: ['Kurz vor Schluss', 'At the death'],
    lines: [
      ['piet', 'Meine Bahn war schon da. Ich habe sie gehört. Ich bin stehen geblieben.', 'My tram was already in. I heard it. I stayed where I was.'],
      ['hero', 'Wie fühlt sich das an?', 'How does that feel?'],
      ['piet', 'Unpünktlich. Wunderbar.', 'Late. Wonderful.'],
    ],
    then: [{ trust: 'piet', by: 6 }, { mood: 3 }],
  },
  {
    id: 'm-missed', moment: 'after', weight: 7, when: { facts: ['missedPenalty'] }, title: ['Elf Meter', 'Twelve yards'],
    lines: [
      ['tell', 'Der Platz ist leer. Der Elfmeterpunkt nicht. Da steht einer. Du stellst dich dazu.', 'The pitch is empty. The penalty spot is not. Somebody is standing on it. You join him.'],
      ['reimers', 'Wer verschießt, hat wenigstens geschossen.', 'The man who misses did at least take it.'],
      ['hero', 'Steht das in einem Buch?', 'Is that from a book?'],
      ['reimers', 'Nein. Das wäre in dem Buch wichtig gewesen.', 'No. It would have been important in that book.'],
    ],
    choices: [
      { text: ['„Den nächsten schieße ich.“', '“I’ll take the next one.”'], then: [{ grow: 'hero', key: 'shooting', by: 2 }, { mood: 2 }], lines: [['reimers', 'Gut. Dann lege ich ihn dir hin.', 'Good. Then I’ll put the ball down for you.']] },
      { text: ['Mit Piet üben, bis er die Lust verliert', 'Practise with Piet until he has had enough'], then: [{ trust: 'piet', by: 5 }, { grow: 'piet', key: 'goalkeeping', by: 1 }, { strength: -4 }], lines: [['piet', 'Ich verliere nie die Lust. Ich verliere nur die Fahrgäste.', 'I never get enough. I only lose passengers.']] },
    ],
  },
  {
    id: 'm-red', moment: 'after', weight: 9, when: { facts: ['red'] }, title: ['Ein Mann weniger', 'One man fewer'],
    lines: [
      ['quast', 'Eine Rote Karte. Ich habe nachgelesen. Es gibt dafür kein Formular.', 'A red card. I have looked it up. There is no form for it.'],
      ['ole', 'Gut.', 'Good.'],
      ['quast', 'Ich habe eines entworfen.', 'I have designed one.'],
    ],
    choices: [
      { text: ['Alle füllen es gemeinsam aus', 'Everyone fills it in together'], then: [{ marks: 6 }, { mood: 3 }], lines: [['tell', 'Unter „Grund“ steht auf jedem Zettel: „War der Ball.“', 'Under “Reason” every form says: “Got the ball.”']] },
      { text: ['Grätschen üben, sauber', 'Practise tackling, cleanly'], then: [{ grow: 'DEF', key: 'defending', by: 1 }, { strength: -4 }], lines: [['tammo', 'Den Ball. Nicht das Bein. Das Bein ist das mit der Socke.', 'The ball. Not the leg. The leg is the one with the sock.']] },
    ],
  },
  {
    id: 'm-heavy', moment: 'after', weight: 7, when: { facts: ['bigLoss'], no: ['brothers-talk', 'site'] }, title: ['Die Tüte', 'The bag'],
    lines: [
      ['tell', 'Die Bahn fährt. Keiner sagt etwas. Irgendwann raschelt eine Tüte.', 'The tram is moving. Nobody says anything. At some point a paper bag rustles.'],
      ['tammo', 'Das war viel.', 'That was a lot.'],
      ['gustl', 'Ich hab schon mehr bekommen. Da war das Wetter auch noch schlecht.', 'I’ve been given worse. And the weather was bad as well.'],
    ],
    choices: [
      { text: ['Jeder sagt eine Sache, die gut war', 'Everyone names one thing that was good'], then: [{ mood: 9 }], lines: [['bashir', 'Anstoß.', 'Kick-off.'], ['gustl', 'Davon hatten wir ja viele.', 'We had plenty of those.']] },
      { text: ['Jeder sagt, was er falsch gemacht hat', 'Everyone says what he did wrong'], then: [{ grow: 'all', key: 'defending', by: 1 }, { mood: -4 }], lines: [['arne', 'Ich stand zu weit weg.', 'I was standing too far off.'], ['ole', 'Sag ihm, ich auch.', 'Tell him so was I.']] },
    ],
  },
  {
    id: 'm-close-loss', moment: 'after', weight: 2, rest: 60, when: { facts: ['lost'], notFacts: ['bigLoss', 'shootoutLost'] }, title: ['Der Wasserhahn', 'The tap'],
    lines: [
      ['tell', 'Kabine. Der Wasserhahn tropft. Man kann mitzählen.', 'The changing room. The tap is dripping. You could count along.'],
      ['luca', 'Ich schreibe: „bemüht“.', 'I’ll write: “tried hard”.'],
      ['onno', 'Schreib: „Wasserhahn repariert.“ Dann steht auch was Gutes drin.', 'Write: “tap repaired”. Then there’s something good in it too.'],
    ],
    choices: [
      { text: ['Gemeinsam nach Hause laufen', 'Walk home together'], then: [{ mood: 5 }, { strength: -3 }], lines: [['tell', 'Zwei Stunden zu Fuß. Nach der ersten lacht einer. Keiner weiß mehr, worüber.', 'Two hours on foot. After the first, somebody laughs. Nobody remembers what about.']] },
      { text: ['Das Spiel an der Tafel durchgehen', 'Go through the match on the board'], then: [{ tonic: 'defending', by: 3, group: 'all' }], lines: [['luca', 'Hier standen wir. Da hätten wir stehen sollen. Das ist ja gar nicht weit.', 'We were here. We should have been there. That’s not even far.']] },
    ],
  },
  {
    id: 'm-three-lost', moment: 'after', weight: 7, rest: 140, when: { facts: ['threeLost'] }, title: ['Drei am Stück', 'Three in a row'],
    lines: [
      ['tell', 'Nach der dritten Niederlage steht Reimers mit Farbe und Pinsel vor dem Pokalschrank.', 'After the third defeat Reimers stands in front of the trophy cabinet with paint and a brush.'],
      ['hero', 'Was machen Sie da?', 'What are you doing?'],
      ['reimers', 'Ich streiche ihn. Falls noch was reinkommt.', 'Painting it. In case anything else goes in.'],
    ],
    choices: [
      { text: ['Mitstreichen', 'Help him paint'], then: [{ mood: 10 }], lines: [['tell', 'Am Ende sind alle da. Der Schrank ist grün. Die halbe Mannschaft auch.', 'In the end everybody is there. The cabinet is green. So is half the team.']] },
      { text: ['Etwas ganz anderes probieren', 'Try something completely different'], then: [{ tonic: 'pace', by: 4, group: 'all' }, { plan: 'gegenpress' }], lines: [['ole', 'Wir rennen einfach alle los. Das haben die noch nie gesehen.', 'We all just run at them. They’ve never seen that before.']] },
    ],
  },
  {
    id: 'm-clean', moment: 'after', weight: 2.5, when: { facts: ['cleanSheet'], notFacts: ['lost'], no: 'voigt-comes' }, title: ['Hinten nichts', 'Nothing at the back'],
    lines: [
      ['piet', 'Null. Ich habe zweimal nachgesehen. Auch hinter mir.', 'Nil. I checked twice. Behind me as well.'],
      ['arne', 'Da war nichts.', 'There was nothing in it.'],
      ['piet', 'Deswegen zweimal.', 'Hence twice.'],
    ],
    then: [{ trust: 'piet', by: 4 }, { grow: 'GK', key: 'goalkeeping', by: 1 }],
  },
  {
    id: 'm-two', moment: 'after', weight: 4, when: { facts: ['heroTwice'] }, title: ['Hellwach', 'Wide awake'],
    lines: [
      ['luca', 'Zwei Tore. Wie fühlst du dich?', 'Two goals. How do you feel?'],
      ['tell', 'Du bist im Sitzen eingeschlafen, mit dem Schuh in der Hand.', 'You have fallen asleep sitting up, boot in hand.'],
      ['luca', '„Entspannt“, sagt er.', '“Relaxed,” he says.'],
    ],
    then: [{ strength: 4 }, { mood: 3 }],
  },
  {
    id: 'm-blank', moment: 'after', weight: 1.6, rest: 70, when: { facts: ['heroBlank', 'lost'], no: 'site' }, title: ['Kein Tor, kein Schlaf', 'No goal, no sleep'],
    lines: [
      ['tell', 'Zum ersten Mal seit Wochen schläfst du nicht in der Bahn.', 'For the first time in weeks you do not fall asleep on the tram.'],
      ['piet', 'Soll ich eine Runde extra fahren?', 'Shall I do an extra loop?'],
    ],
    choices: [
      { text: ['Ja. Und reden.', 'Yes. And talk.'], then: [{ trust: 'piet', by: 6 }, { mood: 2 }], lines: [['piet', 'Ich halte auch nicht jeden. Die Leute steigen trotzdem wieder ein.', 'I don’t stop them all either. People still get back on.']] },
      { text: ['Nein. Üben.', 'No. Practise.'], then: [{ grow: 'hero', key: 'shooting', by: 1 }, { strength: -4 }], lines: [['tell', 'Die letzte Bahn macht das Fernlicht an, damit du das Tor siehst.', 'The last tram puts its headlights on so that you can see the goal.']] },
    ],
  },
  {
    id: 'm-pens-won', moment: 'after', weight: 12, when: { facts: ['shootoutWon'] }, title: ['Weiche Knie', 'Weak knees'],
    lines: [
      ['tell', 'Gewonnen im Elfmeterschießen. Alle liegen auf einem Haufen. Unten liegt Piet.', 'Won on penalties. Everybody is in one big heap. Piet is at the bottom.'],
      ['piet', 'Bitte nachrücken. Nach hinten durchgehen.', 'Move along, please. Right down inside.'],
    ],
    then: [{ mood: 8 }, { trust: 'piet', by: 6 }, { link: ['hero', 'piet'], by: 0.2 }],
  },
  {
    id: 'm-pens-lost', moment: 'after', weight: 12, when: { facts: ['shootoutLost'] }, title: ['Der Punkt', 'The spot'],
    lines: [
      ['reimers', 'Ich sage dazu nichts.', 'I’ve got nothing to say about it.'],
      ['tell', 'Er sagt es vier Mal. Dann gibt er dir seinen Schirm und geht ohne.', 'He says it four times. Then he gives you his umbrella and leaves without one.'],
    ],
    choices: [
      { text: ['Ihm mit dem Schirm nachlaufen', 'Run after him with the umbrella'], then: [{ mood: 4 }, { strength: 2 }], lines: [['reimers', 'Ihr seid hingegangen. Jeder, der dran war. Mehr wollte ich nie.', 'You walked up there. Every one of you whose turn it was. That’s all I ever wanted.']] },
      { text: ['Am nächsten Tag Elfmeter üben', 'Practise penalties the next day'], then: [{ grow: 'ATT', key: 'shooting', by: 1 }, { grow: 'MID', key: 'shooting', by: 1 }], lines: [['tammo', 'Der Punkt ist aus Kreide. Kreide ist nur Kalk. Man muss keine Angst haben vor Kalk.', 'The spot is chalk. Chalk is only lime. No need to be afraid of lime.']] },
    ],
  },
  {
    id: 'm-big-win', moment: 'after', weight: 4, when: { facts: ['bigWin'], no: 'brothers-talk' }, title: ['Mehr als genug', 'More than enough'],
    lines: [
      ['tell', 'Der Mann an der Anzeigetafel hat keine Zahl mehr dafür. Er hält die Finger hoch.', 'The man at the scoreboard has run out of numbers. He is holding up his fingers.'],
      ['ole', 'Sag Arne, sein Pass war gut.', 'Tell Arne his pass was good.'],
      ['arne', 'Sag Ole, ich weiß.', 'Tell Ole I know.'],
    ],
    choices: [
      { text: ['Den Gegnern das Gepäck zum Bus tragen', 'Carry the opponents’ bags to their bus'], then: [{ marks: 4 }, { mood: 3 }], lines: [['tell', 'Ihr Kapitän lässt das Fenster herunter und sagt: „Nächstes Jahr.“ Es klingt wie eine Einladung.', 'Their captain winds the window down and says: “Next year.” It sounds like an invitation.']] },
      { text: ['Feiern, bis Quast das Licht ausmacht', 'Celebrate until Quast turns off the lights'], then: [{ mood: 9 }, { marks: -4 }], lines: [['quast', 'Ich habe das Licht dreimal ausgemacht. Jemand hat ein zweites.', 'I have turned off the lights three times. Somebody has a second set.']] },
    ],
  },
  {
    id: 'm-injury', moment: 'after', weight: 8, when: { facts: ['injury'] }, title: ['Ein Eisbeutel aus Erbsen', 'An ice pack made of peas'],
    lines: [
      ['reimers', 'Hinlegen. Bein hoch. Erbsen drauf.', 'Lie down. Leg up. Peas on.'],
      ['gustl', 'Die Erbsen waren für heute Abend.', 'Those peas were for tonight.'],
    ],
    choices: [
      { text: ['Am Krankenbett Karten spielen', 'Play cards at his bedside'], then: [{ mood: 6 }], lines: [['tell', 'Er gewinnt jede Runde. Alle verlieren erstaunlich schlecht.', 'He wins every hand. Everybody else is remarkably bad at losing.']] },
      { text: ['Vernünftig dehnen. Alle. Ab heute.', 'Stretch properly. Everybody. From today.'], then: [{ strength: 8 }, { mood: -2 }], lines: [['gustl', 'Ich bin gedehnt. Seit 1999.', 'I’m stretched. Have been since 1999.']] },
    ],
  },
  {
    id: 'm-brothers', moment: 'after', weight: 1.5, when: { facts: ['brothers', 'won'], no: 'brothers-talk' }, title: ['Ein Doppelpass', 'A one-two'],
    lines: [
      ['luca', 'Habt ihr das gesehen? Ole auf Arne, Arne auf Ole.', 'Did you see that? Ole to Arne, Arne to Ole.'],
      ['ole', 'Zufall.', 'Coincidence.'],
      ['arne', 'Zufall.', 'Coincidence.'],
      ['bashir', 'Nein.', 'No.'],
    ],
    then: [{ link: ['ole', 'arne'], by: 0.12 }],
  },
  {
    id: 'm-draw', moment: 'after', weight: 2, rest: 60, when: { facts: ['drawn'] }, title: ['Weder noch', 'Neither nor'],
    lines: [
      ['emil', 'Haben wir gewonnen?', 'Did we win?'],
      ['luca', 'Nein.', 'No.'],
      ['emil', 'Verloren?', 'Lose?'],
      ['luca', 'Auch nicht.', 'Not that either.'],
      ['emil', 'Dann bin ich ja genau richtig gekommen.', 'Then I arrived at just the right time.'],
    ],
    then: [{ trust: 'emil', by: 3 }, { mood: 2 }],
  },
  {
    id: 'm-cage-won', moment: 'after', weight: 4, rest: 60, when: { facts: ['cage', 'won'] }, title: ['Der Käfig merkt sich das', 'The cage remembers'],
    lines: [
      ['tell', 'Auf der Mauer neben dem Käfig stehen Namen. Jemand hält dir ein Stück Kreide hin.', 'There are names on the wall beside the cage. Somebody hands you a piece of chalk.'],
    ],
    choices: [
      { text: ['„Endstation“ hinschreiben', 'Write “Last Stop”'], then: [{ mood: 5 }], lines: [['tell', 'Einer aus dem Viertel nickt. Das ist hier eine Rede.', 'One of the locals nods. Around here that counts as a speech.']] },
      { text: ['Die Namen lesen', 'Read the names'], then: [{ grow: 'hero', key: 'dribbling', by: 1 }], lines: [['tell', 'Ganz unten, fast weggeregnet: K. Reimers, 1973.', 'Right at the bottom, nearly washed away: K. Reimers, 1973.']] },
    ],
  },
  {
    id: 'm-cage-lost', moment: 'after', weight: 4, rest: 60, when: { facts: ['cage', 'lost'] }, title: ['Asphalt schmeckt man', 'You can taste tarmac'],
    lines: [
      ['tell', 'Knie offen, Stolz auch. Am Zaun lacht jemand, aber nicht gemein.', 'Knees open, pride too. Somebody at the fence is laughing, though not unkindly.'],
      ['tammo', 'Hier würde nicht mal Unkraut wachsen.', 'Not even weeds would grow here.'],
    ],
    choices: [
      { text: ['Noch eine Runde, ohne Ergebnis', 'One more round, no score'], then: [{ grow: 'MID', key: 'dribbling', by: 1 }, { grow: 'ATT', key: 'dribbling', by: 1 }, { strength: -6 }], lines: [['tell', 'Nach der dritten weiß keiner mehr, wer zu wem gehört.', 'After the third nobody can remember who belongs to whom.']] },
      { text: ['Nach Hause, Pflaster', 'Home, plasters'], then: [{ strength: 6 }], lines: [['onno', 'Ich habe Klebeband. Es hält auch Knie.', 'I’ve got gaffer tape. It holds knees as well.']] },
    ],
  },
  {
    id: 'm-friendly', moment: 'after', weight: 1.6, rest: 70, when: { facts: ['friendly'] }, title: ['Dritte Halbzeit', 'Third half'],
    lines: [
      ['tell', 'Nach dem Testspiel sitzen beide Mannschaften auf derselben Treppe. {captain} von drüben hat Limonade dabei.', 'After the friendly both teams sit on the same steps. {captain}, their captain, has brought lemonade.'],
    ],
    choices: [
      { text: ['Nach ihren Laufwegen fragen', 'Ask about their runs'], then: [{ grow: 'MID', key: 'passing', by: 1 }], lines: [['tell', 'Er zeichnet sie mit Limonade auf die Stufe. Sie trocknen, aber Luca war schneller.', 'He draws them on the step in lemonade. They dry, but Luca was quicker.']] },
      { text: ['Lieder austauschen', 'Trade songs'], then: [{ mood: 5 }], lines: [['tell', 'Ihr könnt jetzt vier Lieder. Zwei davon ohne Text.', 'You now know four songs. Two of them without words.']] },
    ],
  },
  {
    id: 'm-three-won', moment: 'after', weight: 5, rest: 120, when: { facts: ['threeWon'] }, title: ['Drei gewonnen', 'Three wins'],
    lines: [
      ['quast', 'Drei Siege nacheinander. Ich habe in der Hausordnung nachgesehen. Sie sieht das nicht vor.', 'Three wins in succession. I have consulted the house rules. They make no provision for it.'],
      ['hero', 'Ist es verboten?', 'Is it forbidden?'],
      ['quast', 'Es ist … unbenutzt.', 'It is … unused.'],
    ],
    then: [{ marks: 5 }, { mood: 3 }],
  },
  {
    id: 'm-keeper', moment: 'after', weight: 6, when: { facts: ['keeperBest'], no: 'site' }, title: ['Mann des Tages, Linie 9', 'Man of the match, number 9'],
    lines: [
      ['tell', 'Am nächsten Morgen klatscht der ganze Wagen, als Piet einsteigt. Er schaut, wer hinter ihm steht.', 'The next morning the whole tram applauds when Piet gets on. He looks to see who is behind him.'],
      ['piet', 'Nächster Halt … Entschuldigung. Ich habe etwas im Mikrofon.', 'Next stop … Sorry. I’ve got something in the microphone.'],
    ],
    then: [{ trust: 'piet', by: 10 }, { grow: 'piet', key: 'goalkeeping', by: 1 }],
  },
  {
    id: 'm-conceded', moment: 'after', weight: 2, rest: 80, when: { facts: ['conceded3'], notFacts: ['bigLoss'] }, title: ['Zugluft', 'A draught'],
    lines: [
      ['bashir', 'Lücke.', 'Gap.'],
      ['arne', 'Welche?', 'Which one?'],
      ['bashir', 'Alle.', 'All of them.'],
    ],
    choices: [
      { text: ['Mit Seil in einer Linie üben', 'Practise in line, tied to a rope'], then: [{ grow: 'DEF', key: 'defending', by: 1 }, { strength: -4 }], lines: [['tell', 'Vier Mann, ein Seil. Wenn einer pennt, liegen alle. Es lernt sich schnell.', 'Four men, one rope. If one dozes off, they all go down. You learn quickly.']] },
      { text: ['„Dann schießen wir eben eins mehr.“', '“Then we’ll just score one more.”'], then: [{ grow: 'ATT', key: 'shooting', by: 1 }], lines: [['piet', 'Ich stehe übrigens daneben.', 'I am standing right here.']] },
    ],
  },
  // --- Before a tournament ---
  {
    id: 'b-tired', moment: 'beforeCup', weight: 5, rest: 100, when: { strength: [0, 62] }, title: ['Müde Beine', 'Tired legs'],
    lines: [
      ['reimers', 'Ihr seht aus wie mein Besen.', 'You look like my broom.'],
      ['gustl', 'Der ist auch oft kaputt.', 'That’s often worn out too.'],
    ],
    choices: [
      { text: ['Kein Aufwärmen. Hinsetzen.', 'No warm-up. Sit down.'], then: [{ strength: 9 }, { tonic: 'pace', by: -2, group: 'all' }], lines: [['tell', 'Die Gegner machen Sprints. Ihr macht die Augen zu.', 'The opponents do sprints. You close your eyes.']] },
      { text: ['Trotzdem laufen. Haltung.', 'Run anyway. Show some pride.'], then: [{ strength: -3 }, { mood: 6 }], lines: [['tell', 'Es sieht gut aus. Aus der Ferne.', 'It looks good. From a distance.']] },
    ],
  },
  {
    id: 'b-detention', moment: 'beforeCup', weight: 9, rest: 50, when: { marks: [0, 39] }, title: ['Nachsitzen', 'Detention'],
    lines: [
      ['quast', 'Unter vierzig. Ich habe es angekündigt, ich habe es ausgehängt, ich habe es gesungen.', 'Below forty. I announced it, I put up a notice, I sang it.'],
      ['quast', 'Ein Mann bleibt heute im ersten Spiel bei mir. Wir machen Bruchrechnen.', 'One man stays with me for the first match today. We shall do fractions.'],
    ],
    choices: [
      { text: ['Es hinnehmen und aufmuntern', 'Accept it and cheer him up'], then: [{ marks: 6 }], lines: [['quast', 'Drei Viertel. Sehr gut. Das ist auch ungefähr das Spiel, das Sie verpassen.', 'Three quarters. Very good. That is also roughly how much of the match you have missed.']] },
      { text: ['Ihm durchs Fenster Zeichen geben', 'Signal to him through the window'], then: [{ mood: 5 }], lines: [['quast', 'Ich habe das Fenster gesehen. Ich habe auch das Ergebnis wissen wollen.', 'I saw the window. I wanted to know the score as well.']] },
    ],
  },
  {
    id: 'b-weather', moment: 'beforeCup', rest: 110, title: ['Es wird Wetter', 'There will be weather'],
    lines: [
      ['tammo', 'Meine Tomaten schauen nach Osten. Das heißt, es wird Wetter.', 'My tomatoes are facing east. That means there’ll be weather.'],
      ['hero', 'Welches?', 'What kind?'],
      ['tammo', 'Eins.', 'Some.'],
    ],
    choices: [
      { text: ['Lange Stollen', 'Long studs'], then: [{ tonic: 'physical', by: 3, group: 'all' }], lines: [['tell', 'Ihr klappert wie eine Küche.', 'You rattle like a kitchen.']] },
      { text: ['Kurze Stollen', 'Short studs'], then: [{ tonic: 'pace', by: 3, group: 'all' }], lines: [['emil', 'Ich fliege! Kurz.', 'I’m flying! Briefly.']] },
    ],
  },
  {
    id: 'b-speech', moment: 'beforeCup', rest: 110, title: ['Die Ansprache', 'The team talk'],
    lines: [
      ['tell', 'Reimers hat eine Ansprache vorbereitet. Auf einem Zettel. Auf dem Zettel steht: „Milch, Glühbirnen.“', 'Reimers has prepared a speech. On a slip of paper. The slip says: “Milk, light bulbs.”'],
      ['reimers', 'Ihr wisst ja, was ich meine.', 'Well, you know what I mean.'],
    ],
    choices: [
      { text: ['Selbst reden: ruhig', 'Speak yourself: calmly'], then: [{ tonic: 'passing', by: 3, group: 'all' }], lines: [['hero', 'Der Ball ist rund, und wir kennen uns. Mehr haben die auch nicht.', 'The ball’s round and we know each other. They’ve got no more than that.']] },
      { text: ['Selbst reden: laut', 'Speak yourself: loudly'], then: [{ tonic: 'shooting', by: 3, group: 'all' }], lines: [['tell', 'Du weißt hinterher nicht mehr, was du gesagt hast. Zwei Spinde sind offen.', 'Afterwards you cannot remember what you said. Two lockers have come open.']] },
      { text: ['Gar nicht reden', 'Say nothing at all'], then: [{ trust: 'bashir', by: 5 }, { tonic: 'defending', by: 3, group: 'all' }], lines: [['bashir', 'Gut.', 'Good.']] },
    ],
  },
  {
    id: 'b-referee', moment: 'beforeCup', rest: 130, when: { no: 'site' }, title: ['Der Schiedsrichter fährt mit', 'The referee rides along'],
    lines: [
      ['tell', 'In der 9 sitzt der Schiedsrichter. Er hat Platz genommen auf Reimers’ Thermoskanne.', 'The referee is on the 9. He has sat down on Reimers’ flask.'],
      ['luca', 'Nicht ansprechen. Oder gerade doch?', 'Don’t talk to him. Or should we?'],
    ],
    choices: [
      { text: ['Ihm Kaffee geben, falls noch welcher da ist', 'Offer him coffee, if there is any left'], then: [{ marks: 4 }, { mood: 3 }], lines: [['tell', 'Er bedankt sich und pfeift später genau wie immer. So soll es sein.', 'He says thank you and later referees exactly as usual. As it should be.']] },
      { text: ['Ihm die Regel erklären lassen', 'Have him explain the rule'], then: [{ tonic: 'defending', by: 3, group: 'DEF' }, { strength: -2 }], lines: [['tell', 'Abseits, mit Zuckerstücken. Alle nicken. Drei verstehen es.', 'Offside, with sugar lumps. Everybody nods. Three of them understand.']] },
    ],
  },
  {
    id: 'b-shirt', moment: 'beforeCup', rest: 130, cast: [{}], title: ['Ein Trikot zu wenig', 'One shirt short'],
    lines: [
      ['A', 'Mein Trikot ist weg.', 'My shirt’s gone.'],
      ['onno', 'Ich habe gestern einen Motor mit etwas Rotem abgedichtet.', 'Yesterday I sealed an engine with something red.'],
    ],
    choices: [
      { text: ['{A} deins geben und ein altes nehmen', 'Give {A} yours and take an old one'], then: [{ trust: 'A', by: 10 }, { mood: 2 }], lines: [['tell', 'Das alte ist von 1974. Es passt, als hätte es gewartet.', 'The old one is from 1974. It fits as if it had been waiting.']] },
      { text: ['Ein Hemd rot anmalen', 'Paint a shirt red'], then: [{ mood: 5 }, { trust: 'onno', by: 3 }], lines: [['tell', 'Nach zehn Minuten ist auch der Gegner rot.', 'After ten minutes the opponents are red too.']] },
    ],
  },
  // --- After a tournament ---
  {
    id: 'c-trophy-first', moment: 'afterCup', must: true, once: true, weight: 20, when: { facts: ['trophy'] }, title: ['Ein Ding aus Blech', 'A thing made of tin'],
    lines: [
      ['tell', 'Der Pokal ist kleiner als eine Teekanne. Er hat eine Delle. Alle fassen ihn an, als könnte er weglaufen.', 'The cup is smaller than a teapot. It has a dent. Everybody touches it as if it might run away.'],
      ['reimers', 'Der Schrank ist abgeschlossen. Ich weiß nicht mehr, wo der Schlüssel ist. Wir haben ihn nie gebraucht.', 'The cabinet’s locked. I can’t remember where the key is. We never needed it.'],
      ['onno', 'Tretet bitte zurück.', 'Stand back, please.'],
    ],
    choices: [
      { text: ['Den Pokal in die 9 stellen, erste Reihe', 'Put the cup on the 9, front seat'], then: [{ mood: 12 }, { trust: 'piet', by: 8 }], lines: [['piet', 'Er hat keinen Fahrschein. Ich drücke ein Auge zu. Das linke.', 'It hasn’t got a ticket. I’ll turn a blind eye. The left one.']] },
      { text: ['Jeder nimmt ihn für eine Nacht mit', 'Everyone takes it home for a night'], then: [{ trust: 'piet', by: 3 }, { trust: 'gustl', by: 6 }, { trust: 'bashir', by: 4 }, { mood: 7 }], lines: [['gustl', 'Bei mir war Suppe drin. Er ist jetzt geweiht.', 'I had soup out of it. It’s been christened.']] },
    ],
  },
  {
    id: 'c-trophy', moment: 'afterCup', weight: 6, rest: 60, when: { facts: ['trophy'] }, title: ['Noch ein Blech', 'More tin'],
    lines: [
      ['quast', 'Ich habe einen zweiten Nagel einschlagen lassen. Vorsorglich.', 'I have had another hook put up. As a precaution.'],
      ['luca', 'Darf ich das drucken?', 'May I print that?'],
      ['quast', 'Das mit dem Nagel ja.', 'The part about the hook, yes.'],
    ],
    choices: [
      { text: ['Mit der ganzen Linie feiern', 'Celebrate with the whole line'], then: [{ mood: 9 }, { strength: -3 }], lines: [['tell', 'An jeder Haltestelle steigt jemand mit Kuchen zu.', 'At every stop somebody gets on with a cake.']] },
      { text: ['Den Pokal verpfänden und bauen', 'Pawn the cup and build something'], then: [{ bricks: 3 }, { mood: -3 }], lines: [['onno', 'Ich hole ihn zurück. Ich weiß, wo er schläft.', 'I’ll get it back. I know where it sleeps.']] },
    ],
  },
  {
    id: 'c-second', moment: 'afterCup', weight: 5, rest: 60, when: { facts: ['secondPlace'] }, title: ['Silber ist auch ein Metall', 'Silver is a metal too'],
    lines: [
      ['tell', 'Ihr seid Zweiter. Ihr seid auch nicht Erster. Auf dem Heimweg passt beides in denselben Wagen.', 'You came second. You also did not come first. On the way home both fit into the same carriage.'],
      ['gustl', 'Zweiter ist der Erste, der nicht reden muss.', 'Second is the first one who doesn’t have to make a speech.'],
    ],
    choices: [
      { text: ['Die Medaille an den Busch hängen', 'Hang the medal on the bush'], then: [{ mood: 8 }], lines: [['tell', 'Der Busch trägt sie mit Fassung.', 'The bush wears it with dignity.']] },
      { text: ['Morgen trainieren', 'Train tomorrow'], then: [{ grow: 'all', key: 'stamina', by: 1 }, { mood: -2 }], lines: [['tell', 'Halb sieben, Nebel. Es sind alle da. Die Medaille hat Gustl noch um.', 'Half past six, fog. Everybody is there. Gustl is still wearing the medal.']] },
    ],
  },
  {
    id: 'c-last', moment: 'afterCup', weight: 6, rest: 60, when: { facts: ['lastPlace'] }, title: ['Von unten gesehen', 'Seen from below'],
    lines: [
      ['luca', 'Wir sind Letzter.', 'We came last.'],
      ['gustl', 'Einer muss es machen. Wir machen es gründlich.', 'Somebody has to. We do it thoroughly.'],
      ['tell', 'Reimers räumt die Urkunde für den letzten Platz in den Schrank. Sie steht dort sehr gerade.', 'Reimers puts the certificate for last place into the cabinet. It stands there very straight.'],
    ],
    choices: [
      { text: ['Eine Liste: was nächstes Mal besser wird', 'Make a list of what will be better next time'], then: [{ grow: 'DEF', key: 'defending', by: 2 }, { grow: 'GK', key: 'goalkeeping', by: 1 }], lines: [['luca', 'Punkt eins: das Ergebnis.', 'Item one: the result.']] },
      { text: ['Den Abend in der Kantine verbringen', 'Spend the evening in the canteen'], then: [{ mood: 11 }], lines: [['tell', 'Gustl zeigt Gründe, mit Besteck. Nummer 84 braucht zwei Löffel und eine Kerze.', 'Gustl demonstrates reasons, with cutlery. Number 84 needs two spoons and a candle.']] },
    ],
  },
  {
    id: 'c-third', moment: 'afterCup', weight: 1.4, rest: 90, when: { notFacts: ['trophy', 'secondPlace', 'lastPlace'] }, title: ['Irgendwo in der Mitte', 'Somewhere in the middle'],
    lines: [
      ['luca', 'Mittelfeld. Dafür gibt es keine Überschrift.', 'Mid-table. There’s no headline for that.'],
      ['bashir', 'Doch.', 'There is.'],
      ['luca', 'Welche?', 'What?'],
      ['bashir', '„Weiter.“', '“Onwards.”'],
    ],
    choices: [
      { text: ['So drucken', 'Print it like that'], then: [{ mood: 5 }, { trust: 'bashir', by: 4 }], lines: [['paper', 'WEITER.', 'ONWARDS.']] },
      { text: ['Die Spiele der anderen anschauen', 'Watch the other matches'], then: [{ grow: 'MID', key: 'passing', by: 1 }], lines: [['luca', 'Der Achter da schaut vor dem Ball zweimal über die Schulter. Zweimal!', 'Their number eight looks over his shoulder twice before the ball comes. Twice!']] },
    ],
  },
];
