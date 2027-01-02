import type { Scene } from '../../../core/story/scene';

/** The written story, years three to five. Hinnerk, Kaan and Momo may have left by then, so every scene says whom it needs. */
export const STORY_LATE: readonly Scene[] = [
  // --- Year three: Rail Replacement ---
  {
    id: 'replacement', moment: 'yearStart', must: true, once: true, when: { year: 3 }, title: ['Ersatzverkehr', 'Rail replacement'],
    lines: [
      ['tell', 'Wo der Platz war, ist ein Loch. Um das Loch ein Zaun. Am Zaun ein Schild: Gleisarbeiten, voraussichtlich.', 'Where the pitch was there is a hole. Around the hole, a fence. On the fence, a sign: track works, expected.'],
      ['piet', 'Voraussichtlich was?', 'Expected to what?'],
      ['reimers', 'Mehr steht da nicht.', 'That’s all it says.'],
      ['tammo', 'Mein Rasen.', 'My grass.'],
      ['hero', 'Und wo spielen wir?', 'So where do we play?'],
      ['reimers', 'Woanders. Ein Jahr lang. Der Bus fährt da vorn ab. Statt der Bahn.', 'Somewhere else. For a year. The bus leaves from over there. Instead of the tram.'],
    ],
    choices: [
      { text: ['Abends heimlich in der Baugrube spielen', 'Play in the pit at night, in secret'], then: [{ flag: 'site' }, { flag: 'pit' }, { grow: 'MID', key: 'dribbling', by: 2 }, { grow: 'ATT', key: 'dribbling', by: 2 }, { marks: -6 }], lines: [['bashir', 'Flach spielen.', 'Keep it low.']] },
      { text: ['An der Neuen Mole um eine Stunde bitten', 'Ask New Pier for an hour a week'], then: [{ flag: 'site' }, { flag: 'asked-pier' }, { respect: 8 }, { mood: -4 }], lines: [['voigt', 'Dienstags, sechs Uhr. Morgens. Das Licht macht ihr selbst aus.', 'Tuesdays, six o’clock. In the morning. You switch the lights off yourselves.']] },
      { text: ['Jeden Tag auf einem anderen Hinterhof üben', 'Train in a different backyard every day'], then: [{ flag: 'site' }, { flag: 'backyards' }, { mood: 5 }, { strength: -8 }, { plan: 'wing' }], lines: [['jupp', 'Ich kenne vierzig Höfe. In dreien beißt keiner.', 'I know forty yards. In three of them nothing bites.']] },
    ],
  },
  {
    id: 'hinnerk-studies', moment: 'partStart', must: true, once: true, when: { year: 3, part: 'winter', here: ['hinnerk'] }, title: ['Dritter Anlauf', 'Third go'],
    lines: [
      ['hinnerk', 'Im Sommer ist Prüfung. Ich kann alles. Nur Geschichte nicht. Da war ich dabei.', 'Finals are in summer. I know everything. Except history. I was there for most of it.'],
      ['quast', 'Herr Voss hat im letzten Versuch den Namen richtig geschrieben. Darauf kann man aufbauen.', 'On his last attempt Mr Voss spelt his name correctly. That is something to build on.'],
      ['hinnerk', 'Wenn ich bestehe, bin ich weg. Dann steht hinten keiner mehr, der nicht läuft.', 'If I pass, I’m gone. Then there’ll be nobody at the back who doesn’t run.'],
    ],
    choices: [
      { text: ['Mit ihm lernen, zweimal bis zum Sommer', 'Study with him, twice by summer'], then: [{ promise: 'quast-study', to: 'hinnerk' }, { trust: 'hinnerk', by: 6 }], lines: [['hinnerk', 'Gut. Ich bringe Kaffee. Und die Jahreszahlen bringst du.', 'Good. I’ll bring coffee. You bring the dates.']] },
      { text: ['„Wir brauchen dich hinten, nicht im Archiv.“', '“We need you at the back, not in the archive.”'], then: [{ flag: 'kept-back' }, { trust: 'hinnerk', by: -4 }, { grow: 'hinnerk', key: 'defending', by: 2 }], lines: [['hinnerk', 'Das habe ich mir zweimal selbst gesagt. Es klingt immer vernünftig.', 'I’ve told myself that twice. It always sounds reasonable.']] },
    ],
  },
  {
    id: 'what-reimers-did', moment: 'partStart', must: true, once: true, when: { year: 3, part: 'spring' }, title: ['1974', '1974'],
    lines: [
      ['tell', 'Der Bus hat eine Panne. Reimers hält die Lampe, Onno liegt darunter.', 'The bus has broken down. Reimers holds the torch, Onno is underneath.'],
      ['reimers', 'Finale. Neunzigste. Elfmeter für uns. Ich war achtzehn und hatte neue Schuhe.', 'The final. Ninetieth minute. Penalty to us. I was eighteen and had new boots.'],
      ['hero', 'Und?', 'And?'],
      ['reimers', 'Ich hab ihn nicht geschossen. Ich hab gesagt, mir ist schlecht. Ein anderer hat geschossen. Der Ball fährt wahrscheinlich heute noch mit der 9.', 'I didn’t take it. I said I felt ill. Somebody else took it. That ball’s probably still riding the 9.'],
      ['onno', 'Verschossen ist kaputt. Das kann ich reparieren. Nicht geschossen ist ein Teil, das fehlt.', 'Missed is broken. Broken I can fix. Not taken is a part that isn’t there.'],
      ['reimers', 'Montag wollte ich es denen sagen. Es ist dann viel Montag geworden.', 'I was going to tell them on Monday. There turned out to be a lot of Mondays.'],
    ],
    choices: [
      { text: ['„Dann schießen Sie ihn nach. Jetzt.“', '“Then take it now.”'], then: [{ flag: 'reimers-shot' }, { mood: 7 }, { strength: -4 }], lines: [['tell', 'Ein Feldweg, zwei Jacken als Pfosten, Piet im Scheinwerferlicht. Reimers läuft an. Piet springt in die richtige Ecke und hält ihn. Reimers lacht, bis er sich setzen muss.', 'A farm track, two jackets for posts, Piet in the headlights. Reimers runs up. Piet dives the right way and saves it. Reimers laughs until he has to sit down.']] },
      { text: ['Nichts sagen und die Lampe halten', 'Say nothing and hold the torch'], then: [{ flag: 'reimers-quiet' }, { trust: 'onno', by: 8 }, { find: 'boots' }], lines: [['reimers', 'Nimm die Schuhe mit. Im Spind 11. Sie drücken nur links.', 'Take the boots. Locker 11. They only pinch on the left.']] },
    ],
  },
  {
    id: 'ladder-returned', moment: 'beforeCup', must: true, once: true, when: { year: [3, 5], flag: 'word-for-word' }, title: ['Eine Leiter kommt an', 'A ladder arrives'],
    lines: [
      ['tell', 'An der Kabine lehnt eine Leiter. Sechs Meter, Holz, ein Name eingebrannt: Petersen.', 'A ladder leans against the changing room. Six metres, wooden, a name burnt into it: Petersen.'],
      ['ole', 'Da steht nicht, welcher.', 'It doesn’t say which one.'],
      ['arne', 'Da stand noch nie, welcher.', 'It never said which one.'],
      ['bashir', 'Beide.', 'Both.'],
    ],
    then: [{ link: ['ole', 'arne'], by: 0.45 }, { trust: 'ole', by: 6 }, { trust: 'arne', by: 6 }, { tame: 'ole' }, { flag: 'brothers-talk' }],
  },
  {
    id: 'bus-summer', moment: 'partStart', must: true, once: true, when: { year: 3, part: 'summer' }, title: ['Die weiteste Reise', 'The longest trip'],
    lines: [
      ['piet', 'Ich fahre heute nicht Bahn, ich fahre Bus. Es ist schrecklich. Man kann abbiegen.', 'I’m not driving a tram today, I’m driving a bus. It’s terrible. You can turn.'],
      ['emil', 'Ich bin da!', 'I’m here!'],
      ['luca', 'Es ist Viertel vor. Emil ist … zu früh.', 'It’s a quarter to. Emil is … early.'],
      ['emil', 'Ich dachte, es geht um halb zwei los.', 'I thought we left at half past one.'],
      ['piet', 'Um zwei. Es ist Viertel vor.', 'At two. It’s a quarter to.'],
      ['tell', 'Alle geben Emil die Hand. Er setzt sich und weiß nicht, was man in fünfzehn Minuten macht.', 'Everybody shakes Emil’s hand. He sits down and does not know what people do with fifteen minutes.'],
    ],
    then: [{ trust: 'emil', by: 10 }, { tame: 'emil' }, { mood: 5 }],
  },
  {
    id: 'hinnerk-passes', moment: 'yearEnd', must: true, once: true, weight: 10, when: { year: 3, here: ['hinnerk'], flag: 'kept:quast-study' }, title: ['Befriedigend', 'Satisfactory'],
    lines: [
      ['quast', 'Voss, Hinnerk. Geschichte: befriedigend.', 'Voss, Hinnerk. History: satisfactory.'],
      ['hinnerk', 'Was heißt das jetzt?', 'What does that mean?'],
      ['quast', 'Dass Sie bestanden haben, Herr Voss. Und dass Sie im Herbst nicht wiederkommen dürfen.', 'That you have passed, Mr Voss. And that in autumn you may not come back.'],
      ['tell', 'Hinnerk faltet das Zeugnis klein. Dann wieder auf. Er hat zum ersten Mal etwas im Auge, das keine Schweißperle ist.', 'Hinnerk folds the certificate small. Then opens it again. For the first time there is something in his eye that is not sweat.'],
      ['hinnerk', 'Die Binde. Nimm du sie. Sie kratzt.', 'The armband. You take it. It itches.'],
    ],
    then: [{ leaves: 'hinnerk', why: 'graduated' }, { flag: 'captain' }, { trait: 'hero', id: 'leader' }, { mood: 4 }],
  },
  {
    id: 'hinnerk-fails', moment: 'yearEnd', must: true, once: true, when: { year: 3, here: ['hinnerk'], no: 'kept:quast-study' }, title: ['Knapp daneben', 'Just wide'],
    lines: [
      ['quast', 'Voss, Hinnerk. Es fehlt ein Punkt.', 'Voss, Hinnerk. One mark short.'],
      ['hinnerk', 'Einer?', 'One?'],
      ['quast', 'Sie haben bei der Frage nach der industriellen Revolution geschrieben: „Hat sich gezogen.“', 'Asked about the industrial revolution, you wrote: “Went on a bit.”'],
      ['hinnerk', 'Hat sie ja.', 'Well, it did.'],
      ['hero', 'Dann viertes Mal.', 'Fourth time, then.'],
      ['hinnerk', 'Viertes Mal. Ich nehme es als Vertragsverlängerung.', 'Fourth time. I’ll take it as a contract extension.'],
    ],
    then: [{ trust: 'hinnerk', by: 5 }, { mood: 3 }],
  },
  // --- Year four: Change Here ---
  {
    id: 'change-here', moment: 'yearStart', must: true, once: true, when: { year: 4 }, title: ['Umsteigen', 'Change here'],
    lines: [
      ['tell', 'Der Zaun ist weg. Wo das Loch war, ist Erde, und in der Erde stecken elf Stöckchen mit Schildern.', 'The fence is gone. Where the hole was there is soil, and in the soil eleven little sticks with labels.'],
      ['tammo', 'Nicht betreten. Das ist Rasen. Das sieht man nur noch nicht.', 'Keep off. That’s grass. You just can’t see it yet.'],
      ['luca', 'Am Tor stehen übrigens drei Männer mit Klemmbrett.', 'There are three men with clipboards at the gate, by the way.'],
      ['quast', 'Vom Schulamt?', 'From the education office?'],
      ['luca', 'Von Vereinen. Die wollen nicht zählen, die wollen kaufen.', 'From clubs. They’re not here to count, they’re here to buy.'],
    ],
    then: [{ flag: 'site', to: 0 }, { grow: 'all', key: 'passing', by: 1 }, { mood: 6 }],
  },
  {
    id: 'bakery', moment: 'partStart', must: true, once: true, when: { year: 4, part: 'winter', here: ['momo'] }, title: ['Ofen vorn', 'Oven in front'],
    lines: [
      ['momo', 'Ich habe einen Laden gefunden. In der Oberstadt. Mit Marmor. Der Ofen steht hinten, wo ihn keiner sieht.', 'I’ve found a shop. Uptown. With marble. The oven’s at the back where nobody can see it.'],
      ['hero', 'Du wolltest ihn vorn.', 'You wanted it in front.'],
      ['momo', 'Ich wollte ihn hier. Aber hier gibt es nur das alte Wartehäuschen. Und das hat kein Dach.', 'I wanted it here. But here there’s only the old tram shelter. And that’s got no roof.'],
      ['arne', 'Hat da jemand „Dach“ gesagt?', 'Did somebody say “roof”?'],
    ],
    choices: [
      { text: ['Das Wartehäuschen umbauen', 'Rebuild the shelter'], when: { strength: [0, 100] }, then: [{ flag: 'bakery-here' }, { bricks: -2 }, { strength: -12 }, { trust: 'momo', by: 16 }, { trust: 'arne', by: 6 }, { link: ['momo', 'arne'], by: 0.3 }], lines: [['tell', 'Vier Nächte. Am fünften Morgen riecht die ganze Linie 9 nach Brot, und drei Leute verpassen absichtlich ihre Bahn.', 'Four nights. On the fifth morning the whole number 9 smells of bread, and three people miss their tram on purpose.']] },
      { text: ['„Marmor ist auch schön. Geh.“', '“Marble’s nice too. Go.”'], then: [{ flag: 'bakery-uptown' }, { leaves: 'momo', why: 'moved' }, { mood: -6 }, { bricks: 2 }], lines: [['momo', 'Ich schicke euch samstags was Warmes. Zählt nicht nach. Es reicht für alle.', 'I’ll send you something warm on Saturdays. Don’t count. There’s enough for everybody.']] },
    ],
  },
  {
    id: 'the-contract', moment: 'partStart', must: true, once: true, when: { year: 4, part: 'spring' }, title: ['Ein Stift aus Metall', 'A metal pen'],
    lines: [
      ['tell', 'Ein Mann mit Klemmbrett hat dir einen Stift in die Hand gedrückt. Er ist schwer. Der Vertrag ist leicht.', 'A man with a clipboard has pressed a pen into your hand. It is heavy. The contract is light.'],
      ['luca', 'Richtiger Verein. Richtige Tribüne. Ab dem Sommer nach dem nächsten. Ein Jahr hättest du hier noch.', 'A real club. A real stand. From the summer after next. You’d have one more year here.'],
      ['piet', 'Ich sage nur, wo umgestiegen wird. Wer umsteigt, entscheidet selbst.', 'I only announce where to change. Who changes is up to them.'],
    ],
    choices: [
      { text: ['Unterschreiben. Ein Jahr bleibt dir noch.', 'Sign. You still have a year.'], warn: ['deine Geschichte hier endet dann im nächsten Sommer', 'your story here then ends next summer'], then: [{ flag: 'sold' }, { bricks: 4 }, { grow: 'hero', key: 'shooting', by: 2 }, { mood: -5 }], lines: [['gustl', 'Schreib sauber. Das hängt später einer an die Wand.', 'Write neatly. Somebody will hang that on a wall one day.']] },
      { text: ['Den Stift zurückgeben', 'Hand back the pen'], then: [{ flag: 'pen-back' }, { mood: 8 }, { trust: 'piet', by: 8 }, { trust: 'gustl', by: 5 }], lines: [['tell', 'Der Mann vergisst sein Klemmbrett. Quast heftet den Vertrag ab, unter „Werbung“.', 'The man forgets his clipboard. Quast files the contract under “Advertising”.']] },
    ],
  },
  {
    id: 'piet-stays', moment: 'afterCup', must: true, once: true, when: { year: [2, 5], part: ['autumn', 'spring', 'summer'], no: 'site', trust: { piet: [58, 100] } }, title: ['Eine Bahn fährt ohne ihn', 'A tram leaves without him'],
    lines: [
      ['tell', 'Nach dem Abpfiff steht Piet noch im Tor. Hinter ihm klingelt die 9. Dann fährt sie.', 'After the final whistle Piet is still in goal. Behind him the 9 rings its bell. Then it leaves.'],
      ['hero', 'Piet. Deine Bahn.', 'Piet. Your tram.'],
      ['piet', 'Ich weiß. Ich habe sie weggewinkt.', 'I know. I waved it off.'],
      ['gustl', 'Und die Fahrgäste?', 'And the passengers?'],
      ['piet', 'Stehen da drüben und klatschen.', 'Are standing over there, clapping.'],
    ],
    then: [{ tame: 'piet' }, { grow: 'piet', key: 'goalkeeping', by: 3 }, { mood: 6 }],
  },
  {
    id: 'bashir-speaks', moment: 'afterCup', must: true, once: true, when: { year: [3, 5], trust: { bashir: [56, 100] } }, title: ['Ein ganzer Satz', 'A whole sentence'],
    lines: [
      ['tell', 'Im Mannschaftsbus reden alle durcheinander. Bashir räuspert sich. Es wird still.', 'On the team bus everybody is talking at once. Bashir clears his throat. It goes quiet.'],
      ['bashir', 'Ich lese jede Nacht Zahlen vor und weiß nicht, ob einer zuhört, und hier hören alle zu, sogar wenn ich nichts sage.', 'Every night I read out numbers without knowing whether anybody is listening, and here they all listen, even when I say nothing.'],
      ['luca', 'Das waren … das waren zweiundzwanzig Wörter.', 'That was … that was twenty-two words.'],
      ['bashir', 'Genug.', 'Enough.'],
    ],
    then: [{ trait: 'bashir', id: 'composed' }, { mood: 8 }],
  },
  {
    id: 'nils-unpacks', moment: 'partStart', must: true, once: true, when: { year: [3, 4], part: ['autumn', 'summer'], here: ['nils'], trust: { nils: [55, 100] } }, title: ['Der leere Koffer', 'The empty suitcase'],
    lines: [
      ['nils', 'Die 9 um sechs Uhr zwölf. Dann sechs neunzehn. Dann sechs sechsundzwanzig.', 'The 9 at 6.12. Then 6.19. Then 6.26.'],
      ['hero', 'Du kannst den Fahrplan auswendig.', 'You know the timetable by heart.'],
      ['nils', 'Ja. Das ist mir noch nie passiert.', 'Yes. That has never happened to me before.'],
      ['tell', 'In der Ecke steht sein Koffer. Er ist offen. Onno hat Schrauben hineingetan.', 'His suitcase stands in the corner. It is open. Onno keeps screws in it.'],
    ],
    then: [{ tame: 'nils' }, { grow: 'nils', key: 'defending', by: 3 }, { trust: 'nils', by: 8 }],
  },
  {
    id: 'end-four', moment: 'yearEnd', must: true, once: true, when: { year: 4 }, title: ['Paragraf 1', 'Section 1'],
    lines: [
      ['tell', 'Drei Herren vom Schulamt sitzen in der ersten Reihe. Quast steht vorn. Er hat keinen Zettel.', 'Three gentlemen from the education office sit in the front row. Quast is at the front. He has no notes.'],
      ['quast', 'Meine Herren, Sie wollen die Schule in einem Jahr schließen. Ich habe dazu dreißig Jahre lang geschwiegen, weil mich keiner gefragt hat.', 'Gentlemen, you intend to close this school in a year. For thirty years I have said nothing about such things, because nobody asked me.'],
      ['quast', 'Ich lehne ab. Paragraf 1: Die Schule ist offen.', 'I refuse. Section 1: The school is open.'],
      ['luca', 'Gibt es den Paragrafen?', 'Is that section real?'],
      ['quast', 'Seit eben.', 'As of now.'],
    ],
    then: [{ mood: 10 }, { flag: 'quast-stood-up' }],
  },
  // --- Year five: Last Stop ---
  {
    id: 'last-stop', moment: 'yearStart', must: true, once: true, when: { year: 5, tier: [4, 4] }, title: ['Endstation', 'Last stop'],
    lines: [
      ['quast', 'Das Schulamt macht uns ein Angebot. Wir dürfen bleiben, wenn die Linie bleibt. Die Linie bleibt, wenn jemand mitfährt.', 'The education office has made an offer. We may stay if the line stays. The line stays if people ride it.'],
      ['piet', 'Im Schnitt habe ich nach der Brücke vier Fahrgäste. Einer davon bin ich.', 'After the bridge I have four passengers on average. One of them is me.'],
      ['reimers', 'Wenn wir im Sommer im Landesfinale stehen, fahren sie mit.', 'If we’re in the summer finals, they’ll ride.'],
      ['hero', 'Haben Sie gerade gesagt, wir gewinnen?', 'Did you just say we’ll win?'],
      ['reimers', 'Ich habe „stehen“ gesagt. Aber ja.', 'I said “be in”. But yes.'],
    ],
    choices: [
      { text: ['„Dann holen wir alle zurück, die fehlen.“', '“Then we bring back everyone who’s missing.”'], then: [{ flag: 'call-everyone' }, { mood: 6 }], lines: [['jupp', 'Ich habe die Adressen. Ich bin die Adressen.', 'I’ve got the addresses. I am the addresses.']] },
      { text: ['„Wir schaffen das mit denen, die da sind.“', '“We do it with the men who are here.”'], then: [{ flag: 'only-us' }, { trust: 'nils', by: 6 }, { trust: 'gustl', by: 6 }, { grow: 'all', key: 'stamina', by: 2 }], lines: [['gustl', 'Da sein kann ich.', 'Being here is what I’m good at.']] },
    ],
  },
  {
    id: 'last-stop-b', moment: 'yearStart', must: true, once: true, when: { year: 5, tier: [1, 3] }, title: ['Endstation', 'Last stop'],
    lines: [
      ['quast', 'Das Schulamt macht uns ein Angebot. Wir dürfen bleiben, wenn die Linie bleibt. Die Linie bleibt, wenn jemand mitfährt.', 'The education office has made an offer. We may stay if the line stays. The line stays if people ride it.'],
      ['piet', 'Im Schnitt habe ich nach der Brücke vier Fahrgäste. Einer davon bin ich.', 'After the bridge I have four passengers on average. One of them is me.'],
      ['hero', 'Und wenn wir im Sommer das Landesfinale gewinnen?', 'And if we win the national final in summer?'],
      ['reimers', 'Da spielen wir nicht mit. Dafür sind wir eine Stufe zu tief.', 'We’re not in it. We’re a step too low.'],
      ['tell', 'Er hängt den Spielplan auf, den es gibt. Mit vier Nägeln, als könnte er weglaufen.', 'He puts up the fixture list there is. With four nails, as if it might run away.'],
      ['reimers', 'Wegen einer Tabelle fährt keiner mit der Bahn. Aber wenn man wissen will, wie es ausgeht, schon.', 'Nobody rides a tram to look at a table. They do if they want to know how it ends.'],
    ],
    choices: [
      { text: ['„Dann holen wir alle zurück, die fehlen.“', '“Then we bring back everyone who’s missing.”'], then: [{ flag: 'call-everyone' }, { mood: 6 }], lines: [['jupp', 'Ich habe die Adressen. Ich bin die Adressen.', 'I’ve got the addresses. I am the addresses.']] },
      { text: ['„Wir schaffen das mit denen, die da sind.“', '“We do it with the men who are here.”'], then: [{ flag: 'only-us' }, { trust: 'nils', by: 6 }, { trust: 'gustl', by: 6 }, { grow: 'all', key: 'stamina', by: 2 }], lines: [['gustl', 'Da sein kann ich.', 'Being here is what I’m good at.']] },
    ],
  },
  {
    id: 'hinnerk-returns', moment: 'partStart', must: true, once: true, weight: 9, when: { year: 5, gone: ['hinnerk'], flag: 'call-everyone' }, title: ['Ein Mann mit Abitur', 'A man with his finals'],
    lines: [
      ['hinnerk', 'Ich habe mich eingeschrieben. Abendklasse. Sternkunde.', 'I’ve enrolled. Evening class. Astronomy.'],
      ['quast', 'Herr Voss, Sternkunde gibt es hier nicht.', 'Mr Voss, we do not offer astronomy.'],
      ['hinnerk', 'Dann bin ich ja wohl der Erste. Wo ist mein Haken?', 'Then I suppose I’m the first. Where’s my hook?'],
    ],
    then: [{ back: 'hinnerk' }, { mood: 8 }],
  },
  {
    id: 'kaan-returns', moment: 'partStart', must: true, once: true, weight: 9, when: { year: 5, gone: ['kaan'], flag: 'call-everyone' }, title: ['Der Kamm', 'The comb'],
    lines: [
      ['kaan', 'Ihr habt noch meinen Kamm.', 'You’ve still got my comb.'],
      ['tell', 'Er liegt unter dem Haken. Keiner hat ihn angefasst. Keiner hat den Haken benutzt.', 'It lies under the hook. Nobody has touched it. Nobody has used the hook.'],
      ['kaan', 'An der Mole war ich auf dem Plakat. Ganz links. Sie haben es geknickt.', 'At New Pier I was on the poster. Far left. They folded it there.'],
      ['gustl', 'Komm rein, es zieht.', 'Come in, there’s a draught.'],
    ],
    then: [{ back: 'kaan' }, { mood: 8 }, { friction: 4 }],
  },
  {
    id: 'momo-returns', moment: 'partStart', must: true, once: true, weight: 9, when: { year: 5, gone: ['momo'], flag: 'call-everyone' }, title: ['Marmor ist kalt', 'Marble is cold'],
    lines: [
      ['tell', 'Samstag. Das Päckchen kommt diesmal nicht mit der Post. Es kommt zu Fuß und gähnt.', 'Saturday. This time the parcel does not come by post. It comes on foot, yawning.'],
      ['momo', 'Bei Marmor kann man sich nirgends anlehnen. Ich habe fünfzehn Monate nicht im Stehen geschlafen.', 'There’s nowhere to lean on marble. I haven’t slept standing up in fifteen months.'],
      ['hero', 'Und der Laden?', 'And the shop?'],
      ['momo', 'Macht jetzt mein Vetter. Der mag es, wenn keiner den Ofen sieht.', 'My cousin runs it now. He likes it when nobody can see the oven.'],
    ],
    then: [{ back: 'momo' }, { mood: 8 }],
  },
  {
    id: 'the-night-before', moment: 'beforeCup', must: true, once: true, weight: 20, when: { year: 5, part: 'summer' }, title: ['Der letzte Abend', 'The last evening'],
    lines: [
      ['tell', 'Der Platz in der Schleife. Gras, zum ersten Mal wirklich Gras. Die 9 fährt langsam, damit die Leute schauen können.', 'The pitch inside the loop. Grass, real grass for once. The 9 goes slowly so that people can look.'],
      ['reimers', 'Ich wollte etwas sagen. Ich hebe es mir nicht für Montag auf.', 'I meant to say something. I’m not saving it for Monday.'],
      ['reimers', 'Ihr seid alle falsch ausgestiegen. Ich bin froh um jeden Einzelnen.', 'You all got off at the wrong stop. I’m glad of every one of you.'],
      ['emil', 'Ich bin sogar pünktlich falsch ausgestiegen.', 'I even got off at the wrong stop on time.'],
      ['bashir', 'Schlafen.', 'Sleep.'],
    ],
    choices: [
      { text: ['Reimers’ Foto von 1974 mitnehmen', 'Take Reimers’ photo from 1974 along'], then: [{ tonic: 'shooting', by: 4, group: 'all' }, { mood: 5 }], lines: [['tell', 'Ihr hängt es in die Kabine. Zehn Mann lachen. Der elfte sieht heute aus, als fiele ihm gleich etwas ein.', 'You hang it in the changing room. Ten men are laughing. Today the eleventh looks as if something is about to occur to him.']] },
      { text: ['Alle früh nach Hause schicken', 'Send everybody home early'], then: [{ strength: 15 }], lines: [['piet', 'Letzte Bahn null Uhr neunzehn. Ich fahre sie selbst.', 'Last tram is 0.19. I’m driving it myself.']] },
    ],
  },
  {
    id: 'end-five', moment: 'yearEnd', must: true, once: true, when: { year: 5 }, title: ['Ein Brief, einmal gelesen', 'A letter, read once'],
    lines: [
      ['jupp', 'Post vom Schulamt. Ich habe nicht hineingesehen. Der Umschlag ist dünn.', 'Letter from the education office. I haven’t looked. It’s a thin envelope.'],
      ['tell', 'Quast öffnet ihn. Er liest ihn. Ein einziges Mal.', 'Quast opens it. He reads it. Just once.'],
      ['quast', 'Setzen Sie sich bitte alle hin. Auch Sie, Herr Sörensen, Sie sind ja schon da.', 'Please sit down, all of you. You too, Mr Sörensen, since you are here already.'],
    ],
    then: [{ mood: 4 }],
  },
  // --- After the written years ---
  {
    id: 'endless-one', moment: 'yearStart', once: true, must: true, when: { endless: true }, title: ['Langzeitstudium', 'Permanent student'],
    lines: [
      ['quast', 'Sie sind jetzt länger hier, als die Studienordnung zählen kann. Ich habe hinten eine Seite angeklebt.', 'You have now been here longer than the regulations can count. I have glued in an extra page at the back.'],
      ['reimers', 'Da steht jedes Jahr eine neue Regel drauf. Damit es nicht gemütlich wird.', 'It gets a new rule every year. So it doesn’t get cosy.'],
      ['gustl', 'Zu spät.', 'Too late.'],
    ],
    then: [{ mood: 5 }],
  },
  {
    id: 'endless-start', moment: 'yearStart', rest: 20, when: { endless: true }, title: ['Erster Schultag, schon wieder', 'First day of school, again'],
    lines: [
      ['tell', 'Herbst. Die 9 bringt Laub, zwei Neue und einen Mann, der nur wenden wollte.', 'Autumn. The 9 brings leaves, two newcomers and a man who only wanted to turn round.'],
      ['quast', 'Auf der angeklebten Seite steht jetzt eine Zeile mehr. Ich habe sie schön geschrieben.', 'The glued-in page has one more line on it now. I wrote it nicely.'],
    ],
    choices: [
      { text: ['Die Neuen begrüßen', 'Welcome the newcomers'], then: [{ mood: 6 }], lines: [['gustl', 'Kantine links. Alles andere ergibt sich.', 'Canteen’s on the left. The rest will follow.']] },
      { text: ['Gleich auf den Platz', 'Straight onto the pitch'], then: [{ grow: 'all', key: 'stamina', by: 1 }], lines: [['reimers', 'Der Ball liegt im Tor. Diesmal hat ihn einer hingelegt.', 'The ball’s in the goal. This time somebody put it there.']] },
    ],
  },
  {
    id: 'endless-end', moment: 'yearEnd', rest: 20, when: { endless: true }, title: ['Ein Jahr mehr', 'One year more'],
    lines: [
      ['tell', 'Zeugnisse. Reimers fegt Konfetti zusammen, das seit dem ersten Jahr in den Ritzen steckt.', 'Report cards. Reimers sweeps up confetti that has been in the cracks since year one.'],
      ['piet', 'Endstation. Alles aussteigen, bitte. Oder eben nicht.', 'Last stop. All change, please. Or don’t.'],
    ],
    then: [{ mood: 6 }],
  },
];
