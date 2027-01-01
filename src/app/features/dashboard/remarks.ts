import { PersonalGoal } from '../../models/player.model';

/** What is scribbled in the margins of the office: one line in German and one in English. */
export type Line = readonly [de: string, en: string];

/**
 * Takes one line after the other, week by week, and starts somewhere else in every club and season. So the same week always says the same,
 * and nothing comes back before all others of its kind had their turn.
 */
export function remark(lines: readonly Line[], seed: number, week: number): Line {
  return lines[(seed + week) % lines.length];
}

/** On the stub of the ticket. */
export const SEATS = {
  home: [
    ['Dein Platz: Bank, ganz links', 'Your seat: bench, far left'],
    ['Dein Platz: neben dem Eiskoffer', 'Your seat: next to the ice box'],
    ['Stehplatz an der Linie. Nicht übertreten', 'Standing room by the line. Stay behind it'],
    ['Gilt auch für die zweite Halbzeit', 'Also valid for the second half'],
    ['Kaffee ist im Preis nicht enthalten', 'Coffee is not included'],
    ['Diese Karte ist keine Ausrede', 'This ticket is no excuse'],
    ['Umtausch nur vor dem Anpfiff', 'No refunds after kick-off'],
  ],
  away: [
    ['Fensterplatz im Bus. Hinten wird gesungen', 'Window seat on the bus. The back row sings'],
    ['Der Bus wartet nicht. Auch nicht auf dich', 'The bus does not wait. Not even for you'],
    ['Gästebank. Bitte Kissen mitbringen', 'Away bench. Bring your own cushion'],
    ['Rückfahrt bei jedem Ergebnis', 'Return trip whatever the result'],
    ['Belegte Brote sind an Bord. Noch', 'Sandwiches on board. For now'],
    ['Gästeblock: achtzig Leute, eine Trommel', 'Away end: eighty people, one drum'],
  ],
  cup: [
    ['Ein Abend, kein Rückspiel', 'One night, no second leg'],
    ['Verlängerung ist im Preis enthalten', 'Extra time is included'],
    ['Elfmeterschützen bitte vorher fragen', 'Ask for penalty takers beforehand'],
    ['Der Pokal hat eigene Gesetze. Nachlesen kann man sie nirgends', 'The cup has its own rules. Nobody has seen them'],
    ['Wer verliert, hat nächsten Mittwoch frei', 'Losers get next Wednesday off'],
  ],
  rain: [
    ['Handtuch nicht vergessen', 'Bring a towel'],
    ['Überdacht ist nur der Wurststand', 'Only the sausage stand has a roof'],
    ['Der Rasen ist gegossen. Gründlich', 'The pitch has been watered. Thoroughly'],
    ['Bank feucht, Stimmung trocken', 'Damp bench, dry mood'],
    ['Regenjacke gilt als Trainingsanzug', 'A raincoat counts as a tracksuit'],
  ],
  snow: [
    ['Der orange Ball liegt bereit', 'The orange ball is ready'],
    ['Linien werden auf Wunsch freigefegt', 'Lines swept on request'],
    ['Handschuhe sind auch für Feldspieler erlaubt', 'Gloves allowed for outfield players too'],
    ['Schneebälle zählen nicht als Torschuss', 'Snowballs do not count as shots'],
    ['Sitzheizung: der Ersatztorwart', 'Seat heating: the reserve keeper'],
  ],
} satisfies Record<string, readonly Line[]>;

/** Beneath the four chalk lines: what bothers most is said. */
export const MOODS = {
  first: [
    ['Neuer Schlüssel, alter Teppich. Es gehört jetzt alles dir.', 'New key, old carpet. It is all yours now.'],
    ['Dein Vorgänger hat eine Topfpflanze hinterlassen. Sie lebt noch.', 'Your predecessor left a pot plant. It is still alive.'],
    ['Der Stuhl ist auf deine Größe eingestellt. Die Erwartungen nicht.', 'The chair has been adjusted to your height. The expectations have not.'],
  ],
  board: [
    ['Jemand misst dein Büro aus. Angeblich wegen der Gardinen.', 'Someone is measuring your office. For curtains, they say.'],
    ['Auf deinem Parkplatz steht jetzt „Besucher“.', 'Your parking space now says “Visitor”.'],
    ['Der Vorstand grüßt schriftlich.', 'The board sends its regards. In writing.'],
    ['Dein Stuhl hat noch drei Beine.', 'Your chair is down to three legs.'],
    ['Im Flur hängt eine Stellenanzeige. Deine Stelle.', 'There is a job advert in the corridor. It is your job.'],
  ],
  wobble: [
    ['Dein Stuhl wackelt ein wenig.', 'Your chair wobbles a little.'],
    ['Der Präsident fragt auffällig oft, wie es dir geht.', 'The chairman keeps asking how you are.'],
    ['Der Vorstand hat Geduld. Er zählt sie gerade nach.', 'The board has patience. It is counting it right now.'],
    ['Ein Bierdeckel unter dem Stuhlbein hilft vorerst.', 'A beer mat under the chair leg will do for now.'],
    ['Die Kekse in der Sitzung waren von gestern.', 'The biscuits at the meeting were yesterday’s.'],
  ],
  injured: [
    ['Im Wartezimmer ist mehr los als auf der Bank.', 'The waiting room is fuller than the bench.'],
    ['Der Physio hat um eine zweite Liege gebeten.', 'The physio has asked for a second table.'],
    ['Die Eisbeutel sind alle. Jetzt kommen Erbsen dran.', 'We are out of ice packs. Frozen peas it is.'],
    ['Der Mannschaftsarzt duzt inzwischen alle.', 'The club doctor is on first-name terms with everyone.'],
    ['Aufstellen geht heute nach Gehfähigkeit.', 'Today we pick whoever can walk.'],
  ],
  tired: [
    ['Die Beine sind schwer. Die Ausreden auch.', 'Heavy legs. Heavier excuses.'],
    ['Gestern ist einer im Kabinengang eingeschlafen. Im Stehen.', 'Someone fell asleep in the corridor yesterday. Standing up.'],
    ['Die Treppe zum Platz gilt neuerdings als Training.', 'The stairs to the pitch now count as training.'],
    ['Ein leichter Tag täte allen gut. Sogar dem Busfahrer.', 'A light day would do everyone good. Even the driver.'],
    ['Zum Auslaufen kamen zwei Mann mit dem Taxi.', 'Two men came to the recovery run by taxi.'],
  ],
  gloomy: [
    ['In der Kabine redet nur noch der Kühlschrank.', 'The only one talking in the dressing room is the fridge.'],
    ['Die Musikanlage läuft auf Lautstärke zwei.', 'The stereo is set to two.'],
    ['Beim Kreisspiel schaut jeder in eine andere Richtung.', 'In the passing circle everyone looks somewhere else.'],
    ['Jemand hat das Mannschaftsfoto umgedreht.', 'Somebody turned the team photo to the wall.'],
    ['Ein Lob kostet nichts. Man könnte es ausprobieren.', 'Praise is free. It could be worth a try.'],
  ],
  losing: [
    ['Über die letzten Spiele spricht man hier nicht.', 'We do not talk about the last few matches.'],
    ['Der Zeugwart wäscht jetzt auch die Glückssocken.', 'The kit man now washes the lucky socks too.'],
    ['Drei Niederlagen. Eine Serie ist es trotzdem.', 'Three defeats. Technically it is a run.'],
    ['Die Punkte sind nicht weg. Sie haben nur andere.', 'The points are not gone. Others have them.'],
    ['Der Busfahrer nimmt neuerdings Umwege.', 'The bus driver has started taking detours.'],
  ],
  winning: [
    ['Der Platzwart grüßt wieder.', 'The groundsman says hello again.'],
    ['Niemand will die Socken wechseln. Man riecht es.', 'Nobody will change his socks. You can tell.'],
    ['Der Bäcker schreibt nichts mehr an, er schenkt.', 'The baker has stopped charging us.'],
    ['Seit drei Spielen hat keiner den Schiedsrichter erwähnt.', 'No one has mentioned the referee for three matches.'],
    ['Alle wollen schon immer an dich geglaubt haben.', 'Everyone says they always believed in you.'],
  ],
  happy: [
    ['Der Vorstand lacht über deine Witze. Über alle.', 'The board laughs at your jokes. All of them.'],
    ['In der Kabine wird gesungen. Leider.', 'There is singing in the dressing room. Sadly.'],
    ['Zu ruhig. Irgendwo hat bestimmt jemand eine Idee.', 'Too quiet. Someone is bound to have an idea.'],
    ['Der Präsident hat dir den guten Kaffee gezeigt.', 'The chairman has shown you where the good coffee is.'],
    ['Alles läuft. Bitte nichts anfassen.', 'Everything works. Please do not touch anything.'],
  ],
  plain: [
    ['Nichts brennt. Der Toaster zählt nicht.', 'Nothing is on fire. The toaster does not count.'],
    ['Mittelmaß ist auch ein Maß.', 'Average is a number too.'],
    ['Die Mannschaft ist pünktlich. Mehr wollen wir nicht verlangen.', 'The team is on time. Let us not ask for more.'],
    ['Der Gartenzwerg hat noch kein Spiel verpasst.', 'The gnome has not missed a match yet.'],
    ['Einer hat den Ball aufs Dach geschossen. Absicht, sagt er.', 'Someone put the ball on the roof. On purpose, he says.'],
    ['Die Taktiktafel quietscht. Der Plan nicht.', 'The tactics board squeaks. The plan does not.'],
  ],
} satisfies Record<string, readonly Line[]>;

export interface Mood { first: boolean; board: number; injured: number; fitness: number; morale: number; spirit: number; form: readonly ('W' | 'D' | 'L')[] }

export function moodLines(mood: Mood): readonly Line[] {
  const last = mood.form.slice(-3).join('');
  if (mood.first) return MOODS.first;
  if (mood.board < 30) return MOODS.board;
  if (mood.injured >= 4) return MOODS.injured;
  if (last === 'LLL') return MOODS.losing;
  if (mood.fitness < 68) return MOODS.tired;
  if (mood.morale < 50 || mood.spirit < 35) return MOODS.gloomy;
  if (mood.board < 50) return MOODS.wobble;
  if (last === 'WWW') return MOODS.winning;
  return mood.board >= 75 && mood.morale >= 70 ? MOODS.happy : MOODS.plain;
}

/** On the empty list of things to do. */
export const ALL_DONE: readonly Line[] = [
  ['Alles erledigt. Verdächtig.', 'All done. Suspicious.'],
  ['Nichts zu tun. Die Topfpflanze wurde gegossen.', 'Nothing to do. The pot plant has been watered.'],
  ['Der Zettel ist leer. Ordentlich aufhängen wollten wir ihn trotzdem.', 'The list is empty. We pinned it up anyway.'],
  ['Alle fit, alles verteilt. Jetzt nur noch gewinnen.', 'Everyone fit, everything done. Now just win.'],
  ['Erledigt. Der Bleistift hat frei.', 'Done. The pencil has the day off.'],
];

/** When the season has been played. */
export const SEASON_DONE: readonly Line[] = [
  ['Der Platzwart hat den Rasen für sich.', 'The groundsman has the pitch to himself.'],
  ['Die Netze sind in der Wäsche.', 'The nets are in the wash.'],
  ['Der Bus fährt jetzt Kegelvereine.', 'The bus is now driving bowling clubs.'],
  ['Alle sind am Strand. Du hast noch Papierkram.', 'Everyone is at the beach. You have paperwork.'],
];

/** When there is no match this week although the others still play. */
export const WEEK_OFF: readonly Line[] = [
  ['Kein Spiel, keine Ausreden.', 'No match, no excuses.'],
  ['Ein freier Samstag. Was macht man da?', 'A free Saturday. What do people do?'],
  ['Die anderen spielen. Du darfst zuschauen und schlauer sein.', 'The others play. You may watch and know better.'],
];

/** What the star of the team does as soon as he has reached his goal. */
const REWARDS: readonly Line[] = [
  ['dann tanzt er.', 'then he dances.'],
  ['dann darf er die Musik aussuchen.', 'then he picks the music.'],
  ['dann gibt er eine Runde Apfelschorle aus.', 'then he buys a round of apple juice.'],
  ['dann hängt sein Bild im Flur.', 'then his picture goes up in the corridor.'],
  ['dann redet er eine Woche von nichts anderem.', 'then he talks of nothing else for a week.'],
  ['dann trägt der Kapitän ihm die Tasche.', 'then the captain carries his bag.'],
];
const REACHED: readonly Line[] = [
  ['Ziel geschafft. Er erwähnt es gelegentlich.', 'Goal reached. He mentions it now and then.'],
  ['Ziel geschafft. Seine Mutter hat angerufen.', 'Goal reached. His mother has called.'],
  ['Ziel geschafft. Jetzt will er eine eigene Briefmarke.', 'Goal reached. Now he wants his own stamp.'],
];
const COUNTED: Record<Exclude<PersonalGoal['type'], 'rating'>, readonly [one: Line, many: Line]> = {
  goals: [['Tor', 'goal'], ['Tore', 'goals']],
  assists: [['Vorlage', 'assist'], ['Vorlagen', 'assists']],
  appearances: [['Einsatz', 'appearance'], ['Einsätze', 'appearances']],
  'clean-sheets': [['Spiel zu null', 'clean sheet'], ['Spiele zu null', 'clean sheets']],
  saves: [['Parade', 'save'], ['Paraden', 'saves']],
  'defensive-actions': [['eroberter Ball', 'ball won'], ['eroberte Bälle', 'balls won']],
  'progressive-passes': [['Pass nach vorn', 'forward pass'], ['Pässe nach vorn', 'forward passes']],
  'quality-shots': [['guter Abschluss', 'good shot'], ['gute Abschlüsse', 'good shots']],
};

/** "Three more goals, then he dances." */
export function starLine(goal: PersonalGoal, seed: number, week: number): Line {
  if (goal.completed || goal.progress >= goal.target) return remark(REACHED, seed, week);
  const then = remark(REWARDS, seed, week);
  if (goal.type === 'rating') return [`Noch eine Durchschnittsnote von ${String(goal.target).replace('.', ',')}, ${then[0]}`, `An average rating of ${goal.target}, ${then[1]}`];
  const left = Math.ceil(goal.target - goal.progress), [de, en] = COUNTED[goal.type][left === 1 ? 0 : 1];
  return [`Noch ${left} ${de}, ${then[0]}`, `${left} more ${en}, ${then[1]}`];
}

/** The paper of the town. It belongs to the club for good. */
export const PAPERS: readonly Line[] = [
  ['Der Stadtbote', 'The Town Crier'],
  ['Kurvenkurier', 'The Terrace Post'],
  ['Abseits-Anzeiger', 'The Offside Gazette'],
  ['Flutlicht am Morgen', 'The Morning Floodlight'],
  ['Der Querpass', 'The Square Pass'],
  ['Neue Nachspielzeit', 'The Stoppage Times'],
];

/** The last corner of the paper, under "Odds and ends". Nothing here has to do with the numbers of the career. */
export const ODDS: readonly (readonly [title: Line, text: Line])[] = [
  [['Torwart strickt Mützen für die Abwehr', 'Keeper knits hats for the defence'], ['„Kalte Ohren kosten Punkte“, sagt er.', '“Cold ears cost points,” he says.']],
  [['Rasenmäher vermisst', 'Lawnmower missing'], ['Der Platzwart bittet um Hinweise und um Geduld.', 'The groundsman asks for clues and for patience.']],
  [['Taube gewinnt Kopfballduell', 'Pigeon wins header'], ['Beide Beteiligten sind wohlauf.', 'Both parties are well.']],
  [['Wurst des Jahres gekürt', 'Sausage of the year'], ['Der Stand hinter der Westkurve verteidigt den Titel.', 'The stand behind the west end keeps its title.']],
  [['Fan trägt seit 1994 denselben Schal', 'Fan wears same scarf since 1994'], ['Gewaschen wird bei Aufstieg.', 'It will be washed upon promotion.']],
  [['Maskottchen bleibt in Drehtür stecken', 'Mascot stuck in revolving door'], ['Die Ehrenrunde dauerte vierzig Minuten.', 'The lap of honour took forty minutes.']],
  [['Zu verkaufen: Trillerpfeife', 'For sale: whistle'], ['Kaum gebraucht. Nur einmal im falschen Moment.', 'Hardly used. Once at the wrong moment.']],
  [['Schiedsrichter lobt Publikum', 'Referee praises crowd'], ['Man habe ihn noch nie so kreativ begrüßt.', 'He had never been greeted so creatively.']],
  [['Ball nach drei Jahren vom Dach geholt', 'Ball retrieved after three years'], ['Ein Vogel hat Einspruch eingelegt.', 'A bird has lodged an objection.']],
  [['Linienrichter sucht Linie', 'Linesman looks for line'], ['Der Regen war stärker.', 'The rain was stronger.']],
];
