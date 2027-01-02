import type { Lay, Pair } from '../../../data/story-mode/school-words';
import type { LandKind, RemarkTag } from './wall';

/** How a quarter is built and what grows there. */
export type Grain = 'old' | 'dense' | 'rows' | 'villa' | 'ware' | 'works' | 'tower' | 'garden' | 'fisher' | 'chalet' | 'miner' | 'field' | 'orchard' | 'vine' | 'wood' | 'meadow' | 'park' | 'marsh';

/** Names for quarters. Proper names without an article, short enough for the phone. */
export const QUARTER_STOCK: Record<Grain, readonly Pair[]> = {
  old: [['Altstadt', 'Old Town'], ['Gassenviertel', 'The Lanes'], ['Schiefe Zeile', 'Crooked Row'], ['Am Pranger', 'Pillory Place'], ['Hinterm Tor', 'Behind the Gate'], ['Krumme Ecke', 'Bent Corner'], ['Sieben Stufen', 'Seven Steps'], ['Zunftgasse', 'Guild Lane']],
  dense: [['Gashof', 'Gas Court'], ['Ofenviertel', 'Ovenside'], ['Waschhaus', 'Washhouse'], ['Neun Höfe', 'Nine Yards'], ['Linienviertel', 'Tramside'], ['Kohlenhof', 'Coal Court'], ['Hinterhofen', 'Backyards'], ['Lampenviertel', 'Lamplight'], ['Treppenviertel', 'Stairs End'], ['Mörtelhof', 'Mortar Yard'], ['Pfandhaus', 'Pawnshop Side']],
  rows: [['Westwiesen', 'West Meadows'], ['Ostsiedlung', 'East Rows'], ['Heckenrand', 'Hedge End'], ['Gartenstadt', 'Garden Town'], ['Briefkasten', 'Letterbox'], ['Am Knick', 'The Bend'], ['Zaunfeld', 'Fencefield'], ['Dreierreihe', 'Three in a Row'], ['Gießkannen', 'Watering Cans'], ['Neue Heimat', 'New Home']],
  villa: [['Lindenufer', 'Lime Bank'], ['Kiesallee', 'Gravel Avenue'], ['Konsulhöhe', 'Consul Hill'], ['Teepavillon', 'Tea Pavilion'], ['Rosenhang', 'Rose Bank'], ['Silberblick', 'Silver View'], ['Kapitänsruh', 'Captains’ Rest']],
  ware: [['Speicherreihe', 'Warehouse Row'], ['Kranhof', 'Crane Yard'], ['Zollufer', 'Customs Side'], ['Teerhof', 'Tar Yard'], ['Ballastkai', 'Ballast Quay'], ['Holzhafen', 'Timber Dock'], ['Stapelplatz', 'Stacking Yard']],
  works: [['Kesselgrund', 'Boiler Bottom'], ['Walzwerk', 'Rolling Mill'], ['Nietenhof', 'Rivet Yard'], ['Dampfecke', 'Steam Corner'], ['Ziegelei', 'Brickworks'], ['Hammerhof', 'Hammer Yard']],
  tower: [['Windecke', 'Windy Corner'], ['Betonblüte', 'Concrete Bloom'], ['Sechs Riesen', 'Six Giants'], ['Aufzugviertel', 'Liftside'], ['Fernblick', 'Far View']],
  garden: [['Kolonie Abendrot', 'Evening Red'], ['Zwergenruh', 'Gnomes’ Rest'], ['Kolonie Kohlrabi', 'Kohlrabi Colony'], ['Bohnenfeld', 'Bean Rows'], ['Regentonne', 'Rain Barrel']],
  fisher: [['Netzhütten', 'Net Huts'], ['Krabbenzeile', 'Shrimp Row'], ['Bootsgasse', 'Boat Lane'], ['Pfahlhäuser', 'Stilt Houses']],
  chalet: [['Oberalm', 'Upper Meadow'], ['Glockenhang', 'Cowbell Bank'], ['Sieben Hütten', 'Seven Huts'], ['Talstation', 'Valley Station']],
  miner: [['Schichtreihe', 'Shift Row'], ['Kumpelzeile', 'Pitmen’s Row'], ['Untertagen', 'Underdays'], ['Lorenweg', 'Tub Lane'], ['Kohlenweiler', 'Coal Hamlet']],
  field: [['Rübenfeld', 'Turnip Field'], ['Weites Feld', 'Wide Field'], ['Kohlacker', 'Cabbage Acre'], ['Langer Acker', 'Long Acre'], ['Hafergrund', 'Oat Ground']],
  orchard: [['Apfelwiesen', 'Apple Meadows'], ['Kirschgarten', 'Cherry Orchard'], ['Pflaumenhof', 'Plum Farm']],
  vine: [['Saurer Hang', 'Sour Slope'], ['Kellerberg', 'Cellar Hill'], ['Traubenstieg', 'Grape Steps']],
  wood: [['Krähenwald', 'Crow Wood'], ['Hasenholz', 'Hare Wood'], ['Dachsbau', 'Badger’s Den'], ['Finsterlohe', 'Darkloe'], ['Pilzgrund', 'Mushroom Ground'], ['Eulenschlag', 'Owl Clearing'], ['Harzwinkel', 'Resin Corner']],
  meadow: [['Kuhtrift', 'Cow Common'], ['Schafweide', 'Sheep Pasture'], ['Butterwiese', 'Butter Meadow'], ['Drachenwiese', 'Kite Meadow'], ['Gänseanger', 'Goose Green']],
  park: [['Volkspark', 'People’s Park'], ['Stadtpark', 'Town Park'], ['Ententeich', 'Duck Pond']],
  marsh: [['Froschgrund', 'Frog Bottom'], ['Schilfecke', 'Reed Corner'], ['Nasse Wiesen', 'Wet Meadows']],
};

/** One big thing everybody steers by. `sign` is its drawing, `near` where it likes to stand. */
export const LANDMARKS: readonly { sign: string; wide: number; high: number; near: 'shore' | 'hub' | 'edge' | 'works' | 'high'; lands?: readonly LandKind[]; names: readonly Pair[] }[] = [
  { sign: 'wheel', wide: 170, high: 200, near: 'shore', names: [['Großes Rad', 'Big Wheel'], ['Rad ohne Aussicht', 'Wheel, No View']] },
  { sign: 'castle', wide: 210, high: 200, near: 'high', lands: ['hilltown', 'mountain', 'border', 'river', 'lakes'], names: [['Burg Zugluft', 'Draughty Castle'], ['Burg Halbhoch', 'Half-High Castle']] },
  { sign: 'cathedral', wide: 180, high: 230, near: 'hub', names: [['Dom, unvollendet', 'Cathedral, Unfinished'], ['Schiefer Dom', 'Leaning Cathedral']] },
  { sign: 'bigball', wide: 130, high: 170, near: 'hub', names: [['Der große Ball', 'The Great Ball'], ['Denkmal Nullnull', 'Nil-Nil Monument']] },
  { sign: 'gasometer', wide: 130, high: 140, near: 'works', lands: ['harbour', 'mine', 'river', 'mills'], names: [['Gasometer', 'Gasometer'], ['Dicker Otto', 'Fat Otto']] },
  { sign: 'watertower', wide: 90, high: 190, near: 'edge', names: [['Wasserturm', 'Water Tower'], ['Langer Durst', 'Long Thirst']] },
  { sign: 'pithead', wide: 150, high: 200, near: 'works', lands: ['mine', 'mountain'], names: [['Zeche Spätschicht', 'Late Shift Pit'], ['Schacht Sieben', 'Shaft Seven']] },
  { sign: 'giantmill', wide: 130, high: 200, near: 'edge', lands: ['mills', 'harbour', 'lakes'], names: [['Mühle Übermut', 'Cocky Mill'], ['Die lange Liese', 'Long Lizzie']] },
  { sign: 'observatory', wide: 140, high: 140, near: 'high', names: [['Sternwarte', 'Observatory'], ['Sternwarte, bewölkt', 'Observatory, Cloudy']] },
  { sign: 'goalkeeper', wide: 120, high: 210, near: 'shore', names: [['Der steinerne Torwart', 'The Stone Keeper'], ['Alter Festhalter', 'Old Hold-Fast']] },
  { sign: 'radio', wide: 90, high: 230, near: 'high', names: [['Funkturm', 'Radio Mast'], ['Sender Rauschen', 'Static FM']] },
  { sign: 'palace', wide: 230, high: 130, near: 'edge', names: [['Schloss Nebenan', 'Palace Next Door'], ['Schlösschen', 'Small Palace']] },
  { sign: 'gate', wide: 150, high: 150, near: 'hub', lands: ['hilltown', 'river', 'border', 'harbour', 'mine'], names: [['Schmales Tor', 'Narrow Gate'], ['Tor ohne Netz', 'Gate Without a Net']] },
  { sign: 'silo', wide: 150, high: 180, near: 'shore', lands: ['harbour', 'river', 'mills', 'islands', 'border'], names: [['Kornspeicher', 'Grain Silo'], ['Müsliturm', 'Muesli Tower']] },
];

/** Under the title of the three larger sheets. */
export const WIDE_LINES: Record<'city' | 'region' | 'country', Pair> = { city: ['Stadt mit allen Bezirken', 'City, All Districts'], region: ['Umland bis Endstation', 'Region to the Last Stop'], country: ['Das ganze Land', 'The Whole Country'] };
/** What the country is called under the title. */
export const LAND_LINES: Record<LandKind, Pair> = {
  harbour: ['Bezirk am Hafen', 'Harbour District'], river: ['Bezirk am Fluss', 'River District'], mountain: ['Bezirk am Berg', 'Mountain District'], mine: ['Bezirk über der Kohle', 'District on the Coal'], lakes: ['Bezirk an den Seen', 'Lake District'],
  islands: ['Bezirk auf Inseln', 'Island District'], mills: ['Bezirk im Wind', 'Windmill District'], hilltown: ['Bezirk mit Mauer', 'Walled District'], border: ['Bezirk an der Grenze', 'Border District'],
};

/** The line under the ruler: what a thumb on this sheet stands for, or a warning of the publisher. */
export const DRY_LINES: readonly Pair[] = [
  ['1 Daumen = 1 Ausrede', '1 thumb = 1 excuse'], ['Norden ist oben, meistens', 'North is up, mostly'], ['Vermessen bei Regen', 'Surveyed in the rain'], ['Nicht nass abwischen', 'Do not wipe wet'], ['Dritte, kaum bessere Auflage', 'Third, barely better edition'], ['Falten sind keine Straßen', 'Folds are not roads'],
  ['Irrtümer sind Absicht', 'Errors are deliberate'], ['Rollt der Hausmeister', 'Caretaker rolls this up'], ['Gilt bis zum Umbau', 'Valid until the roadworks'], ['Zeichner war verliebt', 'The draughtsman was in love'], ['Ein Haus fehlt, sagt Wrede', 'One house missing, says Wrede'], ['Fuß, Bahn, Fuß', 'Walk, tram, walk'],
  ['Kaffee gehört nicht dazu', 'Coffee not part of the map'], ['1 Hand = 1 Fahrschein', '1 hand = 1 ticket'], ['Nach dem Gedächtnis', 'Drawn from memory'], ['Auch von hinten schön', 'Nice from behind as well'], ['Gezählt: alle Häuser, zweimal', 'All houses counted, twice'], ['Wer sie findet, hängt sie auf', 'Finder hangs it up'],
  ['Maßstab: ungefähr', 'Scale: roughly'], ['Zeigestock erlaubt', 'Pointer allowed'], ['Der Hund ist nicht amtlich', 'The dog is unofficial'], ['Mit ohne Gewähr', 'No warranty whatsoever'], ['Gedruckt in der Nachtschicht', 'Printed on the night shift'], ['Entfernung in müden Beinen', 'Distance in tired legs'],
  ['Die Farbe Blau war teuer', 'Blue ink was expensive'], ['Prüfung: Wo ist Süden?', 'Exam: where is south?'], ['Aus der Mitte gelesen', 'To be read from the middle'], ['1 Spanne = 1 Halbzeit', '1 span = 1 half'], ['Letzter Stand: gestern', 'Last updated: yesterday'], ['Bitte nicht umrühren', 'Please do not stir'],
];

/** Why a school stands where it stands, by what it needs. */
export const REASONS: Record<Lay, readonly Pair[]> = {
  coast: [['Steht am Wasser, weil der Gründer nicht weiter kam.', 'Stands by the water because the founder could go no further.'], ['Am Ufer gebaut. Der Keller weiß es.', 'Built on the shore. The cellar knows.'], ['Steht am Wasser, seit das Schulschiff leckt.', 'By the water ever since the school ship began to leak.']],
  river: [['Steht am Fluss, weil die Fähre hier hielt.', 'Stands on the river because the ferry stopped here.'], ['Am Ufer, damit verschossene Bälle ein Ziel haben.', 'On the bank, so that stray balls have somewhere to go.'], ['Früher ein Lagerhaus. Man riecht die Zwiebeln noch.', 'Once a warehouse. You can still smell the onions.']],
  hill: [['Oben gebaut, weil der Grund unten teurer war.', 'Built high because low ground cost more.'], ['Steht am Hang. Eine Halbzeit spielt man bergauf.', 'Stands on a slope. One half is played uphill.'], ['Wegen der Aussicht gebaut, wegen des Nebels vergessen.', 'Built for the view, forgotten for the fog.']],
  wood: [['Steht am Wald, weil das Holz gleich da war.', 'Stands by the wood because the timber was at hand.'], ['Zwischen Bäumen, damit niemand die Ergebnisse sieht.', 'Among trees, so that nobody sees the results.'], ['Der Wald war zuerst da und erwähnt es.', 'The wood was here first and mentions it.']],
  plain: [['Steht am Rand, weil dort noch Platz für einen Platz war.', 'Stands at the edge, where there was still room for a pitch.'], ['Auf einer Wiese gebaut. Die Kühe haben zugestimmt.', 'Built on a meadow. The cows agreed.'], ['Hier war nichts. Dann kam ein Schulamt.', 'There was nothing here. Then came a school office.']],
  town: [['Steht mitten in der Stadt, weil alle zu Fuß kommen.', 'In the middle of town because everybody walks.'], ['Zwischen zwei Höfe geklemmt und stolz darauf.', 'Wedged between two courtyards and proud of it.'], ['Früher ein Badehaus. Die Kabinen waren schon da.', 'Once a bathhouse. The changing rooms were there already.']],
  works: [['Steht neben dem Werk, weil das Werk sie bezahlt hat.', 'Stands by the works because the works paid for it.'], ['An den Gleisen, denn die Lehrlinge kamen mit dem Zug.', 'By the tracks, because the apprentices came by train.'], ['Gebaut aus Ziegeln, die das Werk nicht wollte.', 'Built of bricks the works did not want.']],
  rich: [['Steht, wo die Aussicht am teuersten ist.', 'Stands where the view costs most.'], ['Der Stifter wohnte nebenan und wollte zusehen.', 'The donor lived next door and wished to watch.'], ['Mit Blick auf alle anderen, und das ist Absicht.', 'With a view of all the others, and that is the point.']],
};
export const HOME_REASON: Pair = ['Steht, wo die Linie 9 wendet. Weiter wollte keiner.', 'Stands where line 9 turns round. Nobody wanted to go further.'];

export const SEA_STOCK: readonly Pair[] = [['Tiefe See', 'Deep Sea'], ['Kalte See', 'Cold Sea'], ['Graue See', 'Grey Sea'], ['Salzige See', 'Salty Sea'], ['Weite See', 'Wide Sea'], ['Heringssee', 'Herring Sea']];
export const LAKE_STOCK: readonly Pair[] = [['Tiefer See', 'Deep Lake'], ['Krummer See', 'Crooked Lake'], ['Spiegelsee', 'Mirror Lake'], ['Kalter See', 'Cold Lake'], ['Hechtsee', 'Pike Lake'], ['Stiller See', 'Quiet Lake'], ['Mondsichel', 'Crescent Lake']];
export const STREAM_STOCK: readonly Pair[] = [['Alte Rinne', 'Old Channel'], ['Grauach', 'Grauach'], ['Krumme', 'Krumme'], ['Schlickau', 'Schlickau'], ['Brake', 'Brake'], ['Osse', 'Osse'], ['Lauter', 'Lauter'], ['Falbe', 'Falbe'], ['Wicke', 'Wicke']];
export const BASIN_STOCK: readonly Pair[] = [['Hafenbecken', 'Harbour Basin'], ['Winterhafen', 'Winter Dock'], ['Binnenhafen', 'Inner Dock'], ['Alter Hafen', 'Old Harbour']];
export const RANGE_STOCK: readonly Pair[] = [['Graue Zähne', 'Grey Teeth'], ['Ziegenkamm', 'Goat Comb'], ['Hohe Schelfe', 'High Shelves'], ['Nebelrücken', 'Fog Ridge'], ['Krähenzacken', 'Crow Crags']];

/** Small remarks at the edge, by what lies around them. Twenty of every kind: one season each for five years. */
export const REMARKS: Record<RemarkTag, readonly Pair[]> = {
  sea: [
    ['Seeschlange: nett', 'sea serpent: nice'], ['hier zieht’s', 'draughty here'], ['Fähre, meistens', 'ferry, mostly'], ['Wasser, sehr viel', 'water, quite a lot'], ['ein Ball, treibt noch', 'one ball, still afloat'], ['Fische, scheu', 'fish, shy'], ['nicht gründlich vermessen', 'not surveyed with care'], ['Wellen (Beispiel)', 'waves (sample)'], ['Möwen stehlen', 'gulls steal'], ['Kapitän grüßt zurück', 'captain waves back'],
    ['Seekrank ab hier', 'seasick from here'], ['Flaschenpost, leer', 'message bottle, empty'], ['angeblich ein Wal', 'a whale, allegedly'], ['Nebel von Beruf', 'fog, professional'], ['Anker verloren 1931', 'lost an anchor, 1931'], ['salzig, geprüft', 'salty, tested'], ['Horizont, nicht ganz', 'horizon, not quite'], ['hier sang mal wer', 'someone once sang here'], ['zu tief zum Ballholen', 'too deep to fetch a ball'], ['Ebbe nach Absprache', 'low tide on request'],
  ],
  lake: [
    ['Hecht, beleidigt', 'pike, offended'], ['friert pünktlich', 'freezes on time'], ['Ruderer, im Kreis', 'rower, in circles'], ['ein Schuh, Größe 46', 'one shoe, size 46'], ['Enten haben Vorfahrt', 'ducks have priority'], ['Steine hüpfen 7-mal', 'stones skip 7 times'], ['Ungeheuer, klein', 'monster, small'], ['Badesteg, kalt', 'jetty, cold'], ['tiefer als gedacht', 'deeper than it looks'], ['Angler schweigen', 'anglers keep quiet'],
    ['Schwan, arrogant', 'swan, arrogant'], ['Ball kam zurück', 'the ball came back'], ['Mückentreffpunkt', 'midges meet here'], ['spiegelt schön', 'reflects nicely'], ['Boot gehört Gustl', 'Gustl’s boat'], ['Wasser kommt von oben', 'water comes from above'], ['hier taucht einer', 'somebody is diving'], ['Seerosen, betreten', 'lilies, trodden on'], ['Eis trägt (nein)', 'ice will hold (no)'], ['Frosch, laut', 'frog, loud'],
  ],
  shore: [
    ['Strandkorb 9, frei', 'deckchair 9, free'], ['Muscheln, gezählt', 'shells, counted'], ['Sand in allem', 'sand in everything'], ['guter Kai, schlechter Kaffee', 'good quay, bad coffee'], ['hier landet der Ball', 'the ball ends up here'], ['Leinen los, sagt er', 'cast off, he says'], ['Netze trocknen', 'nets drying'], ['Baden auf eigene Gefahr', 'swim at your own risk'], ['Boot zu verschenken', 'boat, free to a good home'], ['riecht nach Teer', 'smells of tar'],
    ['Poller, bequem', 'bollard, comfortable'], ['Fischbrötchen', 'fish rolls'], ['Burg bis zur Flut', 'castle until high tide'], ['Steg endet plötzlich', 'jetty ends abruptly'], ['Schwimmring, eckig', 'lifebuoy, square'], ['Möwe Klaus', 'Klaus the gull'], ['hier wartet jemand', 'somebody is waiting'], ['Ufer, wandert', 'bank, moving'], ['Kran schläft', 'crane asleep'], ['Schlick, tückisch', 'mud, treacherous'],
  ],
  field: [
    ['Schafe', 'sheep'], ['mehr Schafe', 'more sheep'], ['Rüben, stolz', 'turnips, proud'], ['Maulwurf 1 : 0', 'mole leads 1-0'], ['sehr flach', 'very flat'], ['Kühe, freundlich', 'cows, friendly'], ['Vogelscheuche im Tor', 'scarecrow in goal'], ['Traktor parkt seit 1987', 'tractor parked since 1987'], ['hier wächst was', 'something grows here'], ['Bauer schaut', 'farmer watching'],
    ['Heu, nicht anzünden', 'hay, do not light'], ['Hase, schneller als Luca', 'hare, faster than Luca'], ['Kohl, gekränkt', 'cabbage, hurt'], ['Loch im Zaun', 'hole in the fence'], ['Kuh Nr. 9', 'cow no. 9'], ['Weg nur nach Regen', 'path only after rain'], ['Drachen verfangen', 'kite stuck'], ['Gans regiert', 'goose in charge'], ['Kürbis, gewinnt', 'pumpkin, prize-winning'], ['Feldweg, beleidigt', 'track, in a mood'],
  ],
  wood: [
    ['Pilze, fraglich', 'mushrooms, doubtful'], ['Eule, müde', 'owl, tired'], ['dunkel, auch mittags', 'dark, even at noon'], ['Baum 1 bis 400', 'trees 1 to 400'], ['Specht probt', 'woodpecker rehearsing'], ['hier pfeift keiner', 'nobody whistles here'], ['Wildschwein, Libero', 'boar, sweeper'], ['Abkürzung (keine)', 'short cut (it isn’t)'], ['Förster verlaufen', 'forester lost'], ['Echo, antwortet spät', 'echo, slow to answer'],
    ['Zapfen fallen links', 'cones fall left'], ['Fuchs kennt alle', 'the fox knows everyone'], ['Lichtung, belegt', 'clearing, occupied'], ['Moos, weich', 'moss, soft'], ['Räuber im Ruhestand', 'robbers, retired'], ['Ball hängt in Baum 212', 'ball stuck in tree 212'], ['Dachs, nicht stören', 'badger, do not disturb'], ['Wegweiser lügt', 'signpost lies'], ['rauscht ohne Grund', 'rustles for no reason'], ['Holz, noch stehend', 'timber, still standing'],
  ],
  town: [
    ['nicht klingeln', 'do not ring'], ['Hund, lieb', 'dog, kind'], ['Hund, nicht lieb', 'dog, not kind'], ['Katze schaut zu', 'cat looking on'], ['hier wohnt der Schiri', 'the referee lives here'], ['Baustelle seit 1987', 'roadworks since 1987'], ['guter Ball, schlechte Nachbarn', 'good wall, bad neighbours'], ['Fenster, schon ersetzt', 'window, already replaced'], ['Wäsche hängt noch', 'washing still out'], ['Uhr geht vor', 'clock runs fast'],
    ['Friseur, nur Seiten', 'barber, sides only'], ['Parkplatz, angeblich', 'car park, they say'], ['hier roch’s nach Kuchen', 'smelled of cake here'], ['Balkon mit Meinung', 'balcony with opinions'], ['Posaune ab 6 Uhr', 'trombone from 6 a.m.'], ['Hausnummer 7 fehlt', 'number 7 is missing'], ['Ball im Hof, seit März', 'ball in yard since March'], ['Tante Hilde sieht alles', 'Aunt Hilde sees all'], ['Klingel klemmt', 'doorbell sticks'], ['Einbahnstraße, beidseitig', 'one-way, both ways'],
  ],
  height: [
    ['Ziegen', 'goats'], ['Aussicht, wenn kein Nebel', 'view, if no fog'], ['oben ist es kalt', 'cold at the top'], ['Gipfelbuch voll', 'summit book full'], ['Schnee von gestern', 'yesterday’s snow'], ['Echo spielt mit', 'echo joins in'], ['Steinbock, eitel', 'ibex, vain'], ['Hütte, ausgebucht', 'hut, fully booked'], ['Seil ist neu, sagt er', 'new rope, he says'], ['noch höher: nichts', 'higher up: nothing'],
    ['Lawine, abgesagt', 'avalanche, cancelled'], ['Wanderer, stolz', 'hiker, proud'], ['hier rollt der Ball allein', 'the ball rolls by itself'], ['Murmeltier pfeift ab', 'marmot blows for time'], ['Wolke, festgebunden', 'cloud, tied down'], ['Käse, sehr alt', 'cheese, very old'], ['dünne Luft, dicke Socken', 'thin air, thick socks'], ['Gipfel, fast', 'summit, nearly'], ['bergab geht’s leichter', 'easier going down'], ['Adler hat Dienst', 'eagle on duty'],
  ],
  works: [
    ['Schicht bis zehn', 'shift ends at ten'], ['Rauch, gehört Werk 2', 'smoke, property of Works 2'], ['laut', 'loud'], ['noch lauter', 'louder still'], ['Pause seit Montag', 'on break since Monday'], ['Kiste 14, nicht öffnen', 'crate 14, do not open'], ['Kran grüßt Kran', 'crane greets crane'], ['Rost, denkmalgeschützt', 'rust, listed'], ['Werkstor klemmt', 'works gate sticks'], ['Kohle, echt', 'coal, genuine'],
    ['Schrauben übrig', 'screws left over'], ['Helm vergessen', 'forgot his helmet'], ['Dampf ablassen hier', 'let off steam here'], ['Gabelstapler, schüchtern', 'forklift, shy'], ['Sirene übt', 'siren practising'], ['Meister sagt nein', 'foreman says no'], ['läuft, warum auch immer', 'works, nobody knows why'], ['Lager 3, leer, bewacht', 'store 3, empty, guarded'], ['Ersatzteil kommt', 'spare part on its way'], ['Gleis 4, nur montags', 'track 4, Mondays only'],
  ],
  road: [
    ['hier wendet die 9', 'the 9 turns here'], ['Umleitung der Umleitung', 'diversion of the diversion'], ['Stau, gemütlich', 'traffic jam, cosy'], ['Schlagloch Hans', 'Hans the pothole'], ['Bus kommt gleich', 'bus any minute'], ['Tempo 30, gefühlt', 'speed limit, more or less'], ['rechts vor links vor Kuh', 'give way, also to cows'], ['Ampel, nur rot', 'traffic light, red only'], ['Anhalter seit Juni', 'hitchhiker since June'], ['Radweg, kurz', 'cycle path, brief'],
    ['hier links, sagt Tammo', 'left here, says Tammo'], ['Brückenzoll: 1 Witz', 'toll: one joke'], ['Reifen gefunden', 'found a tyre'], ['Schild fehlt', 'sign missing'], ['dieses Schild auch', 'this one too'], ['Haltestelle ohne Linie', 'stop without a line'], ['Kurve, unerwartet', 'bend, unexpected'], ['Rollsplitt, dekorativ', 'loose chippings, decorative'], ['Schranke, launisch', 'barrier, moody'], ['Endstation (nicht die)', 'last stop (not that one)'],
  ],
};
