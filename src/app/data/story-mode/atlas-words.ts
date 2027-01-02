import { BothWords, PlaceKind, SheetScale } from '../../core/schoolworld/map/sheet';
import { StreetTheme } from './street-names';

/** Everything that is printed on the wall maps besides names of streets and towns. */
const w = (de: string, en: string): BothWords => ({ de, en });

export const QUARTER_WORDS: Record<StreetTheme, readonly BothWords[]> = {
  docks: [w('Alte Werft', 'Old Yard'), w('Kranhafen', 'Crane Basin'), w('Fischmarkt', 'Fish Market'), w('Holzhafen', 'Timber Dock'), w('Neue Mole', 'New Pier'), w('Teerhof', 'Tar Yard'), w('Lotsenufer', 'Pilots’ Quay')],
  old: [w('Altstadt', 'Old Town'), w('Glockenviertel', 'Bell Quarter'), w('Gassenviertel', 'The Lanes'), w('Brunnenviertel', 'Well Quarter'), w('Am Markt', 'Market Side')],
  blocks: [w('Gründerviertel', 'Founders’ Blocks'), w('Ofenviertel', 'Ovenside'), w('Linienviertel', 'Tramside'), w('Setzerviertel', 'Printers’ Row'), w('Kohlenviertel', 'Coalside'), w('Waschhausviertel', 'Washhouse'), w('Ostend', 'East End'), w('Mühlenviertel', 'Millside')],
  rows: [w('Vogelsiedlung', 'Birdland'), w('Eisenbahnersiedlung', 'Railway Rows'), w('Heckenviertel', 'Hedgerows'), w('Siedlung am Knick', 'Bend Cottages'), w('Gartenstadt', 'Garden Town')],
  tower: [w('Hochhaus Sieben', 'Tower Seven'), w('Windecke', 'Windy Corner'), w('Betonblüte', 'Concrete Bloom'), w('Aufzugviertel', 'Liftside')],
  gardens: [w('Kleingärten Süd', 'South Allotments'), w('Kolonie Gießkanne', 'Watering Can Colony'), w('Kolonie Abendrot', 'Evening Red Colony'), w('Kolonie Zwergenruh', 'Gnomes’ Rest')],
  villas: [w('Oberstadt', 'Uptown'), w('Kapitänshöhe', 'Captains’ Rise'), w('Rosenhöhe', 'Rose Hill'), w('Lindenufer', 'Lime Bank')],
  works: [w('Gaswerk', 'Gasworks'), w('Schlotgrund', 'Chimney Bottom'), w('Kesselviertel', 'Boilerside'), w('Güterbahnhof', 'Goods Yard'), w('Walzwerk', 'Rolling Mill')],
};

export const PLACE_WORDS: Record<PlaceKind, readonly BothWords[]> = {
  home: [w('Kolleg Endstation', 'Last Stop College')],
  school: [], pitch: [], district: [], town: [], city: [], capital: [],
  cage: [w('Käfig Nord', 'North Cage'), w('Käfig am Parkdeck', 'Car Park Cage'), w('Der Zwinger', 'The Kennel'), w('Käfig Kesselstraße', 'Boiler Street Cage')],
  hall: [w('Alte Turnhalle', 'Old Gym'), w('Fischhalle', 'Fish Hall'), w('Markthalle', 'Market Hall'), w('Halle 3', 'Hall 3')],
  harbour: [w('Kai 7', 'Quay 7'), w('Lotsenhaus', 'Pilot House'), w('Fähranleger', 'Ferry Landing'), w('Seilerkai', 'Ropemakers’ Quay')],
  market: [w('Wochenmarkt', 'Market Square'), w('Fischbude Dreizack', 'Trident Fish Bar'), w('Flohmarkt', 'Flea Market')],
  gardens: [w('Parzelle 14', 'Plot 14'), w('Vereinsheim Kohlrabi', 'Kohlrabi Clubhouse'), w('Parzelle 9 (verpachtet)', 'Plot 9 (taken)')],
  kiosk: [w('Kiosk Spätlese', 'Late Kiosk'), w('Trinkhalle Eck', 'Corner Kiosk'), w('Kiosk am Kiosk', 'Kiosk by the Kiosk')],
  library: [w('Stadtbücherei', 'Town Library'), w('Lesesaal', 'Reading Room'), w('Bücherbus', 'Book Bus')],
  depot: [w('Straßenbahndepot', 'Tram Depot'), w('Wagenhalle 9', 'Car Shed 9')],
  workshop: [w('Werkhof', 'Builders’ Yard'), w('Schrottplatz Klunker', 'Klunker’s Scrapyard'), w('Tischlerei Spahn', 'Spahn’s Joinery')],
  park: [w('Volkspark', 'People’s Park'), w('Ententeich', 'Duck Pond'), w('Stadtpark', 'Town Park')],
  bakery: [w('Backstube Morgenrot', 'Red Dawn Bakery'), w('Bäckerei Krume', 'Crumb’s Bakery')],
  station: [w('Bahnhof Ost', 'East Station'), w('Güterschuppen', 'Goods Shed')],
  church: [w('St. Nebel', 'St Fog'), w('Seemannskirche', 'Seamen’s Church')],
  office: [w('Schulamt', 'School Office'), w('Rathaus', 'Town Hall')],
  works: [w('Gaswerk', 'Gasworks'), w('Kesselschmiede', 'Boiler Works')],
  towers: [w('Dachgarten, 18. Stock', 'Roof Garden, 18th floor'), w('Wäscheplatz', 'Drying Ground')],
  stadium: [w('Hafenstadion', 'Harbour Stadium')],
  lighthouse: [w('Leuchtturm Roter Hans', 'Red Jack Lighthouse')],
};

/** Small remarks at the margin of the print. */
export const NOTES: Record<SheetScale, readonly BothWords[]> = {
  district: [w('hier zieht’s', 'draughty here'), w('Hund', 'dog'), w('guter Ball, schlechte Nachbarn', 'good wall, bad neighbours'), w('Baustelle seit 1987', 'roadworks since 1987'), w('hier lag mal ein Schuh', 'a shoe once lay here'), w('Abkürzung (keine)', 'short cut (it isn’t)'), w('angeblich ein Parkplatz', 'a car park, they say'), w('Katze', 'cat'), w('nicht klingeln', 'do not ring')],
  city: [w('Möwen', 'gulls'), w('Umleitung', 'diversion'), w('Nebel bis Mittag', 'fog until noon'), w('Stau', 'traffic'), w('Aussicht, wenn kein Nebel', 'view, if no fog'), w('hier wendet die 9', 'the 9 turns here')],
  region: [w('Schafe', 'sheep'), w('mehr Schafe', 'more sheep'), w('hier regnet’s', 'rain'), w('sehr flach', 'very flat'), w('noch flacher', 'flatter still'), w('Funkloch', 'no signal'), w('Kühe, freundlich', 'cows, friendly'), w('Wind', 'wind')],
  country: [w('hier wohnt keiner', 'nobody lives here'), w('angeblich schön', 'said to be pretty'), w('Regen', 'rain'), w('Kartenfalte', 'fold, not a road'), w('Ziegen', 'goats'), w('noch nie gewonnen', 'never won a thing')],
};

export const SHEET_WORDS = {
  legend: w('Zeichenerklärung', 'Key'),
  series: w('Brackwicker Schulwandkarten', 'Brackwick School Wall Maps'),
  sheet: w('Blatt', 'Sheet'),
  scale: {
    district: { text: w('Maßstab: 1 Daumen = 1 Ausrede', 'Scale: 1 thumb = 1 excuse'), unit: w('m', 'm'), steps: [0, 50, 100, 200], last: w('zu weit zum Ballholen', 'too far to fetch the ball') },
    city: { text: w('Maßstab: 1 Hand = 1 Fahrschein', 'Scale: 1 hand = 1 ticket'), unit: w('km', 'km'), steps: [0, 0.5, 1, 2], last: w('zu Fuß, sagt der Trainer', 'on foot, says the coach') },
    region: { text: w('Maßstab: 1 Hand = 1 Busfahrt mit Gesang', 'Scale: 1 hand = 1 bus ride with singing'), unit: w('km', 'km'), steps: [0, 10, 20, 40], last: w('mit Umsteigen', 'change twice') },
    country: { text: w('Maßstab: 1 Hand = 1 belegtes Brot', 'Scale: 1 hand = 1 sandwich'), unit: w('km', 'km'), steps: [0, 50, 100, 200], last: w('zwei Brote', 'two sandwiches') },
  },
  publisher: [
    w('Gedruckt in der Hausdruckerei der Abendschule. Irrtümer sind Absicht.', 'Printed by the evening classes. All errors are deliberate.'),
    w('Verlag Kreide & Söhne, Brackwick. Nicht mit nassem Schwamm abwischen.', 'Chalk & Sons, Brackwick. Do not wipe with a wet sponge.'),
    w('Dritte, kaum verbesserte Auflage. Einrollen nur durch den Hausmeister.', 'Third, hardly improved edition. To be rolled up by the caretaker only.'),
    w('Vermessen von der Klasse 12b bei Regen.', 'Surveyed by class 12b in the rain.'),
  ],
  places: w('Orte', 'Places'),
  north: w('N', 'N'),
};

export interface LegendRow { sign: string; text: BothWords }

export const LEGEND: Record<SheetScale, readonly LegendRow[]> = {
  district: [
    { sign: 'school', text: w('Schule (ab 18)', 'College (18 and over)') }, { sign: 'pitch', text: w('Platz, der eigene', 'Pitch, somebody’s') }, { sign: 'cage', text: w('Käfig, offen bis zum Streit', 'Cage, open till the row') },
    { sign: 'tram', text: w('Straßenbahn, kommt gleich', 'Tram, any minute now') }, { sign: 'crane', text: w('Kran', 'Crane') }, { sign: 'garden', text: w('Kleingarten, Ball weg', 'Allotment, ball gone') }, { sign: 'chimney', text: w('Schornstein, Windrichtung', 'Chimney, shows the wind') },
  ],
  city: [
    { sign: 'old', text: w('dicht gebaut', 'packed in') }, { sign: 'tower', text: w('hoch gebaut', 'piled up') }, { sign: 'villa', text: w('teuer gebaut', 'paid for') }, { sign: 'works', text: w('laut', 'loud') },
    { sign: 'tram', text: w('Linie 9', 'Line 9') }, { sign: 'ferry', text: w('Fähre, bei Wetter', 'Ferry, weather permitting') }, { sign: 'school', text: w('Schule', 'College') },
  ],
  region: [
    { sign: 'town', text: w('Stadt mit Mannschaft', 'Town with a team') }, { sign: 'highway', text: w('Autobahn', 'Motorway') }, { sign: 'rail', text: w('Bahn, meistens', 'Railway, mostly') }, { sign: 'forest', text: w('Wald', 'Wood') },
    { sign: 'hill', text: w('Anhöhe (gilt hier als Berg)', 'Rise (counts as a mountain)') }, { sign: 'sheep', text: w('Zuschauer', 'Crowd') }, { sign: 'mill', text: w('Windrad', 'Wind turbine') },
  ],
  country: [
    { sign: 'city', text: w('Großstadt', 'City') }, { sign: 'town', text: w('Stadt', 'Town') }, { sign: 'border', text: w('Landesgrenze der Region', 'Region border') }, { sign: 'mountain', text: w('Gebirge', 'Mountains') },
    { sign: 'forest', text: w('Wald', 'Forest') }, { sign: 'rail', text: w('Fernbahn', 'Main line') }, { sign: 'monster', text: w('nicht amtlich', 'unofficial') },
  ],
};

/** Waters and ranges. */
export const WATER_WORDS = {
  sea: [w('Graue See', 'Grey Sea'), w('Kalte See', 'Cold Sea'), w('Nebelsee', 'Fog Sea'), w('Heringssee', 'Herring Sea')],
  bay: [w('Brackwicker Bucht', 'Brackwick Bay'), w('Möwenbucht', 'Gull Bay'), w('Lotsenbucht', 'Pilots’ Bay')],
  river: ['Brake', 'Delme', 'Wicke', 'Torfau', 'Grauach', 'Krumme', 'Lauter', 'Osse', 'Schlick', 'Mahre', 'Rinne', 'Falbe'],
  canal: [w('Teerkanal', 'Tar Canal'), w('Kohlenkanal', 'Coal Canal'), w('Stichkanal', 'The Cut'), w('Brauereikanal', 'Brewery Canal')],
  lake: [w('Krummer See', 'Crooked Lake'), w('Tiefer See', 'Deep Lake'), w('Ententeich', 'Duck Pond'), w('Spiegelsee', 'Mirror Lake')],
  range: [w('Nebelrücken', 'Fog Ridge'), w('Hohe Schelfe', 'High Shelves'), w('Graue Zähne', 'Grey Teeth'), w('Ziegenkamm', 'Goat Comb'), w('Schieferberge', 'Slate Mountains')],
  wood: [w('Krähenwald', 'Crow Wood'), w('Großer Forst', 'Great Forest'), w('Dachsholz', 'Badger Wood'), w('Finsterlohe', 'Darkloe'), w('Hasenwald', 'Hare Wood')],
  hill: [w('Kahler Buckel', 'Bald Hump'), w('Windberg', 'Windy Hill'), w('Galgenhöhe', 'Gallows Rise'), w('Ochsenkopf', 'Ox Head')],
} as const;
