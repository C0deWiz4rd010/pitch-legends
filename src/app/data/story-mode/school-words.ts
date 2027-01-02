import type { StreetTheme } from './street-names';

/** Building blocks for schools, towns and districts. A pair is always [German, English]. */
export type Pair = readonly [string, string];

/** Ways of playing the match engine can really show (see core/football/ai/style.ts). */
export type SchoolStyle = 'possession' | 'gegenpress' | 'counter' | 'low-block' | 'wing' | 'balanced';

/** What lies around a place. Blocks are only joined when their tags agree. */
export type Lay = 'coast' | 'river' | 'hill' | 'wood' | 'plain' | 'town' | 'works' | 'rich';

export interface SchoolType {
  id: string;
  /** With {P} for the place. Every result is a proper name that needs no article. */
  name: Pair;
  lay: readonly Lay[];
  styles: readonly SchoolStyle[];
  /** What the men there are good at: points on top of their strength. */
  bias: Partial<Record<'pace' | 'shooting' | 'passing' | 'dribbling' | 'defending' | 'physical' | 'stamina', number>>;
  said: readonly Pair[];
}

export const SCHOOL_TYPES: readonly SchoolType[] = [
  { id: 'trade', name: ['Handelsschule {P}', '{P} Commercial College'], lay: ['town', 'coast', 'river'], styles: ['counter', 'possession'], bias: { pace: 3, physical: -2 }, said: [['Sie verhandeln sogar über Einwürfe.', 'They haggle over throw-ins.'], ['Nach dem Spiel bekommt man eine Quittung.', 'You get a receipt after the match.']] },
  { id: 'sea', name: ['Seefahrtschule {P}', '{P} Nautical College'], lay: ['coast'], styles: ['counter', 'wing'], bias: { stamina: 3, passing: -2 }, said: [['Sie schwanken auf festem Boden.', 'They sway on dry land.'], ['Bei Sturm sind sie gut gelaunt.', 'They cheer up in a gale.']] },
  { id: 'craft', name: ['Gewerbeschule {P}', '{P} Trade School'], lay: ['works', 'town'], styles: ['gegenpress', 'balanced'], bias: { physical: 4, dribbling: -3 }, said: [['Die Torpfosten haben sie selbst geschweißt.', 'They welded their own goalposts.'], ['Wer dort grätscht, meint es ernst.', 'They mean it when they slide.']] },
  { id: 'tech', name: ['Technikum {P}', '{P} Technical College'], lay: ['works', 'town'], styles: ['possession', 'gegenpress'], bias: { passing: 4, physical: -2 }, said: [['Ihre Ecken sind ausgerechnet.', 'Their corners are calculated.'], ['Der Trainer zeichnet Pfeile, bis die Kreide alle ist.', 'Their coach draws arrows until the chalk runs out.']] },
  { id: 'evening', name: ['Abendkolleg {P}', '{P} Evening College'], lay: ['town', 'works', 'plain'], styles: ['low-block', 'balanced'], bias: { defending: 4, pace: -3 }, said: [['Sie kommen direkt von der Arbeit und laufen keinen Meter umsonst.', 'They come straight from work and never run a yard for nothing.'], ['Drei von ihnen sind schon Großväter.', 'Three of them are grandfathers.']] },
  { id: 'boarding', name: ['Internat {P}', '{P} Boarding College'], lay: ['rich', 'hill', 'wood'], styles: ['possession'], bias: { passing: 3, dribbling: 3, physical: -3 }, said: [['Ihre Trikots sind gebügelt. Auch die Socken.', 'Their shirts are ironed. So are the socks.'], ['Sie entschuldigen sich nach jedem Foul, schriftlich.', 'They apologise for every foul, in writing.']] },
  { id: 'farm', name: ['Landbauschule {P}', '{P} Farming College'], lay: ['plain'], styles: ['low-block', 'wing'], bias: { physical: 4, passing: -3 }, said: [['Der Torwart fängt auch Hühner.', 'Their keeper catches chickens too.'], ['Auf ihrem Platz grast montags jemand.', 'Somebody grazes on their pitch on Mondays.']] },
  { id: 'mine', name: ['Bergbauschule {P}', '{P} Mining College'], lay: ['hill'], styles: ['low-block', 'gegenpress'], bias: { physical: 3, defending: 3, pace: -4 }, said: [['Sie graben sich ein und warten auf Licht.', 'They dig in and wait for daylight.'], ['Ihr Mittelstürmer schießt, als müsste er durch Stein.', 'Their centre forward shoots as if through rock.']] },
  { id: 'forest', name: ['Forstschule {P}', '{P} Forestry College'], lay: ['wood'], styles: ['wing', 'counter'], bias: { pace: 3, stamina: 2, passing: -3 }, said: [['Man hört sie erst, wenn sie im Strafraum sind.', 'You only hear them once they are in the box.'], ['Der Platz hat einen Baum. Er steht günstig für sie.', 'The pitch has a tree. It stands well for them.']] },
  { id: 'hotel', name: ['Hotelfachschule {P}', '{P} Catering College'], lay: ['rich', 'coast', 'town'], styles: ['possession', 'wing'], bias: { passing: 3, dribbling: 2, defending: -3 }, said: [['In der Halbzeit gibt es drei Gänge.', 'Half-time is a three-course meal.'], ['Sie servieren Flanken mit einer Hand auf dem Rücken.', 'They serve crosses with one hand behind the back.']] },
  { id: 'rail', name: ['Bahnfachschule {P}', '{P} Railway College'], lay: ['works', 'plain', 'river'], styles: ['counter', 'balanced'], bias: { pace: 4, dribbling: -2 }, said: [['Ihre Konter haben einen Fahrplan.', 'Their counter-attacks run to a timetable.'], ['Bei Schnee fallen sie aus.', 'They are cancelled when it snows.']] },
  { id: 'brew', name: ['Brauerschule {P}', '{P} Brewers’ College'], lay: ['town', 'river'], styles: ['low-block', 'balanced'], bias: { physical: 4, stamina: -3 }, said: [['Ihre Abwehr gärt seit Jahren zusammen.', 'Their defence has been fermenting together for years.'], ['Niemand hat sie je vor elf Uhr spielen sehen.', 'Nobody has seen them play before eleven.']] },
  { id: 'fire', name: ['Feuerwehrschule {P}', '{P} Fire College'], lay: ['town', 'works'], styles: ['gegenpress'], bias: { stamina: 4, physical: 2, passing: -3 }, said: [['Sie sind immer zu dritt am Ball. Das haben sie so gelernt.', 'They always arrive in threes. It is how they were taught.'], ['Einmal mussten sie in der 60. Minute weg.', 'They once had to leave after an hour.']] },
  { id: 'circus', name: ['Zirkusschule {P}', '{P} Circus College'], lay: ['plain', 'town'], styles: ['wing', 'possession'], bias: { dribbling: 6, defending: -4 }, said: [['Ihr Linksaußen jongliert, auch wenn er es eilig hat.', 'Their left winger juggles even in a hurry.'], ['Ihr Jubel dauert länger als die Halbzeit.', 'Their celebrations outlast half-time.']] },
  { id: 'music', name: ['Konservatorium {P}', '{P} Conservatory'], lay: ['rich', 'town'], styles: ['possession', 'balanced'], bias: { passing: 5, physical: -4 }, said: [['Sie spielen vom Blatt.', 'They play from the score.'], ['Ihr Kapitän gibt den Takt vor, hörbar.', 'Their captain counts them in, out loud.']] },
  { id: 'glass', name: ['Glasfachschule {P}', '{P} Glassmakers’ College'], lay: ['wood', 'hill', 'works'], styles: ['possession', 'counter'], bias: { passing: 2, shooting: 3, physical: -4 }, said: [['Im Zweikampf klirrt es.', 'Something tinkles in every tackle.'], ['Sie fassen den Ball an, als könnte er zerbrechen.', 'They treat the ball as if it might break.']] },
];

/** First and second halves of invented town names. */
export const TOWN_FRONT: readonly { word: string; lay: readonly Lay[] }[] = [
  { word: 'Torf', lay: ['plain', 'wood'] }, { word: 'Krähen', lay: ['wood', 'plain', 'hill'] }, { word: 'Herings', lay: ['coast'] }, { word: 'Schlick', lay: ['coast', 'river'] }, { word: 'Nebel', lay: ['coast', 'river', 'hill', 'plain'] },
  { word: 'Ziegen', lay: ['hill'] }, { word: 'Distel', lay: ['plain', 'hill'] }, { word: 'Krumm', lay: ['river', 'coast', 'plain'] }, { word: 'Tang', lay: ['coast'] }, { word: 'Schiefer', lay: ['hill'] }, { word: 'Quitten', lay: ['plain', 'river'] },
  { word: 'Otter', lay: ['river', 'wood'] }, { word: 'Möwen', lay: ['coast'] }, { word: 'Zinn', lay: ['hill', 'works'] }, { word: 'Ruß', lay: ['works'] }, { word: 'Lerchen', lay: ['plain'] }, { word: 'Dachs', lay: ['wood', 'hill'] }, { word: 'Hopfen', lay: ['plain', 'river'] },
  { word: 'Anker', lay: ['coast', 'river'] }, { word: 'Schnecken', lay: ['plain', 'river'] }, { word: 'Hammer', lay: ['works', 'hill'] }, { word: 'Pfeffer', lay: ['rich', 'town'] }, { word: 'Trauben', lay: ['rich', 'hill'] }, { word: 'Mücken', lay: ['river', 'plain', 'wood'] },
  { word: 'Grau', lay: ['coast', 'hill', 'works'] }, { word: 'Flaschen', lay: ['town', 'works'] }, { word: 'Kessel', lay: ['works', 'hill'] }, { word: 'Hasel', lay: ['wood', 'plain'] }, { word: 'Silber', lay: ['rich', 'hill'] }, { word: 'Seiden', lay: ['rich', 'river'] }, { word: 'Marmor', lay: ['rich'] },
];
export const TOWN_BACK: readonly { word: string; lay: readonly Lay[] }[] = [
  { word: 'siel', lay: ['coast'] }, { word: 'hude', lay: ['coast', 'river'] }, { word: 'fleet', lay: ['coast', 'river'] }, { word: 'horn', lay: ['coast', 'hill'] }, { word: 'moor', lay: ['plain', 'wood'] }, { word: 'loh', lay: ['wood', 'plain'] }, { word: 'klamm', lay: ['hill'] },
  { word: 'stieg', lay: ['hill', 'wood'] }, { word: 'joch', lay: ['hill'] }, { word: 'wik', lay: ['coast', 'river'] }, { word: 'büttel', lay: ['plain', 'river'] }, { word: 'acker', lay: ['plain'] }, { word: 'brück', lay: ['river', 'town'] }, { word: 'hütte', lay: ['works', 'hill'] },
  { word: 'grube', lay: ['works', 'hill'] }, { word: 'stadt', lay: ['town', 'rich', 'works'] }, { word: 'hain', lay: ['wood', 'rich'] }, { word: 'garten', lay: ['rich', 'plain'] }, { word: 'winkel', lay: ['plain', 'wood', 'town'] },
];
/** Joined names that exist or read badly. */
export const TOWN_NEVER = new Set(['Haselwinkel', 'Hopfengarten', 'Traubenstadt', 'Krummwinkel', 'Krummhorn', 'Nebelhorn', 'Haselhain', 'Mückenloh', 'Hammerhütte', 'Zinnhütte', 'Graustadt', 'Haselbrück', 'Torfmoor', 'Hammerstadt', 'Haselstadt', 'Ankerhorn', 'Ziegenhain', 'Zinngrube', 'Torfhude']);

export const REGION_FRONT = ['Nord', 'Süd', 'Ost', 'West', 'Hoch', 'Nieder', 'Alt'] as const;
export const REGION_BACK = ['wicke', 'marsch', 'forst', 'heide', 'schelfe', 'brook', 'furche', 'gau'] as const;
export const COUNTRY_NAMES = ['Vielland', 'Querland', 'Hinterwieden', 'Ohnmark', 'Überland'] as const;

/** Captains, each with one thing everybody knows about them. */
export const CAPTAIN_LINES: readonly Pair[] = [
  ['zählt beim Einlaufen laut die Gegner', 'counts his opponents out loud in the tunnel'], ['hat noch nie eine Münzwahl gewonnen', 'has never won a coin toss'], ['grüßt den Schiedsrichter mit Vornamen', 'greets the referee by his first name'],
  ['trägt die Binde auch im Unterricht', 'wears the armband in class'], ['trinkt vor jedem Spiel Gurkenwasser', 'drinks pickle juice before every match'], ['spricht mit dem Ball, aber nur gut', 'talks to the ball, kindly'], ['hat seine Schuhe geerbt', 'inherited his boots'],
  ['pfeift, wenn er nervös ist', 'whistles when he is nervous'], ['schreibt Fehler in ein Heft, auch eure', 'writes mistakes in a notebook, yours included'], ['lacht erst am Tag danach', 'only laughs the day after'], ['hebt verlorene Knöpfe auf', 'collects lost buttons'],
  ['kennt jede Regel und alle Ausnahmen', 'knows every rule and all the exceptions'], ['hat einmal einen Elfmeter zurückgegeben', 'once gave a penalty back'], ['friert nie und erwähnt es', 'never feels the cold and mentions it'], ['bindet sich vor jeder Ecke die Schuhe', 'ties his laces before every corner'],
  ['nennt jeden Gegner Kollege', 'calls every opponent colleague'], ['kommt mit dem Traktor', 'arrives by tractor'], ['hat eine Stimme wie ein Nebelhorn', 'has a voice like a foghorn'], ['war schon mal Schulsprecher, drei Tage', 'was head boy once, for three days'], ['liest die Aufstellung wie ein Gedicht vor', 'reads the line-up like a poem'],
  ['tritt jede Flanke mit geschlossenen Augen', 'crosses with his eyes shut'], ['glaubt an die Nummer 4', 'believes in the number 4'], ['bringt zu Auswärtsspielen ein Kissen mit', 'brings a cushion to away matches'], ['hat im Winter kurze Ärmel', 'wears short sleeves in winter'], ['sagt vor jedem Spiel dasselbe Wort', 'says the same word before every match'],
  ['verliert nur beim Kartenspielen', 'loses only at cards'], ['hat zwei linke Füße und beide schießen', 'has two left feet and both can shoot'], ['stoppt seine Sprints mit der Küchenuhr', 'times his sprints with a kitchen timer'], ['kann rückwärts schneller laufen als vorwärts', 'runs faster backwards than forwards'], ['entschuldigt sich beim Pfosten', 'apologises to the post'],
];

/** What people say about a side, tied to how it plays. */
export const STYLE_LINES: Record<SchoolStyle, readonly Pair[]> = {
  possession: [['Wer den Ball will, muss fragen.', 'If you want the ball, you have to ask.'], ['Sie passen, bis man müde wird.', 'They pass until you tire.'], ['Man bekommt den Ball zurück, wenn sie ihn nicht mehr brauchen.', 'You get the ball back once they have finished with it.']],
  gegenpress: [['Nach Ballverlust sind sie schneller da als der Ärger.', 'Lose the ball and they arrive before the regret.'], ['Keine Zeit, kein Platz, keine Gnade.', 'No time, no room, no mercy.'], ['Man hört sie atmen, bevor man sie sieht.', 'You hear them breathing before you see them.']],
  counter: [['Sie lassen dich kommen. Das ist der Trick.', 'They let you come. That is the trick.'], ['Ein langer Ball, und du siehst Rückennummern.', 'One long ball and you are reading shirt numbers.'], ['Vorn stehen zwei und warten auf deinen Fehler.', 'Two men stand up front, waiting for your mistake.']],
  'low-block': [['Elf Mann, sechzehn Meter, kein Durchkommen.', 'Eleven men, eighteen yards, no way through.'], ['Gegen sie fällt das erste Tor spät oder nie.', 'Against them the first goal comes late or never.'], ['Ihr Strafraum ist voller als die Kantine.', 'Their box is busier than the canteen.']],
  wing: [['Außen stehen zwei, die nie nach innen schauen.', 'They keep two men out wide who never look inside.'], ['Flanken wie Regen im November.', 'Crosses like rain in November.'], ['An der Seitenlinie liegt kein Gras mehr.', 'There is no grass left along the touchlines.']],
  balanced: [['Sie können von allem etwas und sagen das auch.', 'They do a bit of everything and say so.'], ['Keine Schwäche, kein Gesicht, drei Punkte.', 'No weakness, no face, three points.'], ['Sie spielen jedes Mal anders. Sie nennen es Plan.', 'They play differently every time. They call it a plan.']],
};

export const GROUND_LINES: Record<'cinder' | 'grass' | 'turf' | 'asphalt' | 'sand' | 'mud', readonly Pair[]> = {
  cinder: [['Asche. Die Knie erinnern sich.', 'Cinder. Your knees will remember.'], ['Ascheplatz. Der Platzwart harkt ein Muster hinein und ist dann beleidigt.', 'A cinder pitch. The groundsman rakes a pattern into it, then takes offence.'], ['Schwarze Asche. Man sieht jedem an, wer gegrätscht hat.', 'Black cinder. You can tell exactly who has been sliding.'], ['Asche. Nach dem Regen ist sie rot, und ihr auch.', 'Cinder. After rain it is red, and so are you.']],
  grass: [['Rasen, von jemandem geliebt.', 'Grass, loved by somebody.'], ['Rasen mit Gefälle. Seitenwahl zählt.', 'Grass on a slope. The toss matters.'], ['Kurzer Rasen, lange Halme an der Eckfahne. Absicht.', 'Short grass, long by the corner flag. On purpose.'], ['Rasen mit Maulwürfen. Sie kennen jeden Hügel.', 'Grass with moles. They know every hill.']],
  turf: [['Kunstrasen, warm wie eine Herdplatte.', 'Artificial turf, warm as a hob.'], ['Kunstrasen. Das Granulat findest du noch im Winter.', 'Artificial turf. You will be finding the pellets until winter.'], ['Kunstrasen mit Linien für sieben Sportarten. Welche ihr spielt, sagt euch keiner.', 'Artificial turf with lines for seven sports. Nobody tells you which one you are playing.'], ['Das Grün stimmt. Alles andere ist Plastik, auch die Gänseblümchen.', 'The green is right. Everything else is plastic, including the daisies.']],
  asphalt: [['Roter Schotter über Teer. Man grätscht einmal.', 'Red grit over tar. You slide once.'], ['Asphalt mit Parkbuchten. Der Strafraum ist Platz 11 bis 16.', 'Tarmac with parking bays. The penalty area is spaces 11 to 16.'], ['Ein Schulhof. Die Mülltonnen stehen im Abseits.', 'A playground. The bins are standing offside.'], ['Teer, frisch. Wer stehen bleibt, bleibt stehen.', 'Tar, fresh. If you stop, you stay.']],
  sand: [['Sand. Der Ball entscheidet selbst.', 'Sand. The ball decides for itself.'], ['Sand. Bei Flut wird das Feld kürzer.', 'Sand. The pitch gets shorter at high tide.'], ['Sand. Die Eckfahne wandert, sagen sie, und zwar immer für uns ungünstig.', 'Sand. The corner flag wanders, they say, and never in our favour.'], ['Sand. Jeder schlägt hier Flanken, keiner weiß, wohin.', 'Sand. Everybody hits crosses here. Nobody knows where to.']],
  mud: [['Nach zehn Minuten haben alle dieselbe Trikotfarbe.', 'After ten minutes everyone wears the same colour.'], ['Im Mittelkreis steht Wasser. Darin wohnt jemand.', 'There is water in the centre circle. Something lives in it.'], ['Der Platzwart verleiht Bretter. Gegen Pfand.', 'The groundsman lends out planks. He takes a deposit.'], ['Letztes Jahr ist hier ein Schuh geblieben. Er spielt noch mit.', 'A boot stayed here last year. It is still in the game.']],
};

/** Shirt colours that stay apart on the pitch: [main, second]. */
export const SCHOOL_COLOURS: readonly (readonly [string, string])[] = [
  ['#1f4e8c', '#f4f1e6'], ['#14524a', '#e8c45a'], ['#6b2d5c', '#f1e7d8'], ['#e0a526', '#23272b'], ['#2f7d4f', '#f6f3ea'], ['#7a1f2b', '#d9c38a'], ['#2b2f38', '#e9e4d4'], ['#3b8ea5', '#16323d'], ['#d9722e', '#26303a'], ['#f2efe4', '#1f3f6b'],
  ['#5a4a9c', '#f0c94a'], ['#8aa83a', '#22301f'], ['#0f6f78', '#f5d9a8'], ['#c9b178', '#3a2c20'], ['#94344a', '#f3efe6'], ['#35618e', '#e36b3a'], ['#4a5a3a', '#e7dcb6'], ['#1d2b4f', '#8fc1d4'], ['#b65a86', '#2a2233'], ['#ece8da', '#2f6b46'],
  ['#6d7f8c', '#f2e9d2'], ['#4b6a8a', '#f0e6cf'], ['#24595e', '#e9893c'], ['#efd34f', '#2b4a7a'], ['#54303a', '#e6b9a0'], ['#3f8f6b', '#1d2a2b'],
];

/** Where the districts of the city come from; the theme decides which quarters they are made of. */
export const DISTRICT_NAMES: readonly { name: Pair; grain: StreetTheme; lay: Lay }[] = [
  { name: ['Ostufer', 'East Bank'], grain: 'rows', lay: 'works' }, { name: ['Altstadt', 'Old Town'], grain: 'old', lay: 'town' }, { name: ['Hafen', 'The Docks'], grain: 'docks', lay: 'coast' }, { name: ['Oberstadt', 'Uptown'], grain: 'villas', lay: 'rich' },
  { name: ['Mühlenfeld', 'Millfield'], grain: 'rows', lay: 'plain' }, { name: ['Gaswerk', 'Gasworks'], grain: 'works', lay: 'works' }, { name: ['Neustadt', 'New Town'], grain: 'blocks', lay: 'town' }, { name: ['Windecke', 'Windy Corner'], grain: 'tower', lay: 'town' },
  { name: ['Am Deich', 'Dykeside'], grain: 'gardens', lay: 'coast' }, { name: ['Kohlhof', 'Coal Yard'], grain: 'works', lay: 'works' }, { name: ['Südwald', 'Southwood'], grain: 'villas', lay: 'wood' }, { name: ['Brauhügel', 'Brewer’s Hill'], grain: 'blocks', lay: 'hill' },
  { name: ['Nordwald', 'Northwood'], grain: 'villas', lay: 'wood' }, { name: ['Ziegelei', 'Brickfields'], grain: 'works', lay: 'works' }, { name: ['Kastanienallee', 'Chestnut Avenue'], grain: 'villas', lay: 'rich' }, { name: ['Neuland', 'Newland'], grain: 'gardens', lay: 'plain' },
  { name: ['Steilweg', 'Steep Lane'], grain: 'old', lay: 'hill' }, { name: ['Winterhafen', 'Winter Harbour'], grain: 'docks', lay: 'coast' }, { name: ['Theaterviertel', 'Theatre Quarter'], grain: 'blocks', lay: 'town' }, { name: ['Flussaue', 'Riverside'], grain: 'rows', lay: 'river' },
];
