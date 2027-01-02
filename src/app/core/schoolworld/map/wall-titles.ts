import type { Pair } from '../../../data/story-mode/school-words';
import { Rng } from '../../util';
import { hash32 } from '../../visual-identity';
import type { SchoolWorld } from '../world';
import type { BothWords } from './sheet';
import type { LandKind } from './wall';

/** A name of the waters and hills: German, English, and how it sounds after "an der", "in der" (rivers and seas) or as a whole phrase (lakes and ranges). */
type Name = readonly [de: string, en: string, of: string, at?: string];

/** All of them are women, as rivers are: "an der Krumme". */
const RIVERS: readonly Name[] = [
  ['Alte Rinne', 'Old Channel', 'Alten Rinne'], ['Grauach', 'Grauach', 'Grauach'], ['Krumme', 'Krumme', 'Krumme'], ['Schlickau', 'Schlickau', 'Schlickau'], ['Brake', 'Brake', 'Brake'], ['Falbe', 'Falbe', 'Falbe'], ['Wicke', 'Wicke', 'Wicke'], ['Trödel', 'Dawdle', 'Trödel'], ['Zauder', 'Dither', 'Zauder'], ['Murre', 'Mutter', 'Murre'],
  ['Gurgel', 'Gurgle', 'Gurgel'], ['Knurre', 'Grumble', 'Knurre'], ['Tunke', 'Tunke', 'Tunke'], ['Bummel', 'Amble', 'Bummel'], ['Schlure', 'Shuffle', 'Schlure'], ['Kleie', 'Kleie', 'Kleie'], ['Schmolle', 'Sulk', 'Schmolle'], ['Blinde Au', 'Blind Brook', 'Blinden Au'], ['Rostach', 'Rostach', 'Rostach'], ['Seifach', 'Soapwater', 'Seifach'],
  ['Nebelach', 'Nebelach', 'Nebelach'], ['Kalte Rinne', 'Cold Channel', 'Kalten Rinne'], ['Zwiebelach', 'Onion Brook', 'Zwiebelach'], ['Lulle', 'Lull', 'Lulle'], ['Plapper', 'Babble', 'Plapper'], ['Döse', 'Doze', 'Döse'], ['Kichere', 'Giggle', 'Kichere'], ['Tintenach', 'Inkwater', 'Tintenach'],
];
const SEAS: readonly Name[] = [
  ['Tiefe See', 'Deep Sea', 'Tiefen See'], ['Kalte See', 'Cold Sea', 'Kalten See'], ['Graue See', 'Grey Sea', 'Grauen See'], ['Salzige See', 'Salty Sea', 'Salzigen See'], ['Weite See', 'Wide Sea', 'Weiten See'], ['Heringssee', 'Herring Sea', 'Heringssee'], ['Große Pfütze', 'Big Puddle', 'Großen Pfütze'],
  ['Nasse Ecke', 'Wet Corner', 'Nassen Ecke'], ['Grobe See', 'Rough Sea', 'Groben See'], ['Faule See', 'Lazy Sea', 'Faulen See'], ['Möwensee', 'Gull Sea', 'Möwensee'], ['Lange Welle', 'Long Wave', 'Langen Welle'], ['Blaue Tasse', 'Blue Cup', 'Blauen Tasse'],
];
const LAKES: readonly Name[] = [
  ['Tiefer See', 'Deep Lake', '', 'am Tiefen See'], ['Krummer See', 'Crooked Lake', '', 'am Krummen See'], ['Spiegelsee', 'Mirror Lake', '', 'am Spiegelsee'], ['Kalter See', 'Cold Lake', '', 'am Kalten See'], ['Hechtsee', 'Pike Lake', '', 'am Hechtsee'], ['Stiller See', 'Quiet Lake', '', 'am Stillen See'], ['Mondsichel', 'Crescent Lake', '', 'an der Mondsichel'],
  ['Entensee', 'Duck Lake', '', 'am Entensee'], ['Pfannkuchen', 'Pancake Lake', '', 'am Pfannkuchen'], ['Suppenteller', 'Soup Plate', '', 'am Suppenteller'], ['Brillensee', 'Spectacle Lake', '', 'am Brillensee'], ['Waldauge', 'Wood’s Eye', '', 'am Waldauge'], ['Langer See', 'Long Lake', '', 'am Langen See'], ['Froschsee', 'Frog Lake', '', 'am Froschsee'], ['Flachwasser', 'Shallows', '', 'am Flachwasser'],
];
const RANGES: readonly Name[] = [
  ['Graue Zähne', 'Grey Teeth', '', 'unter den Grauen Zähnen'], ['Ziegenkamm', 'Goat Comb', '', 'am Ziegenkamm'], ['Hohe Schelfe', 'High Shelves', '', 'an der Hohen Schelfe'], ['Nebelrücken', 'Fog Ridge', '', 'am Nebelrücken'], ['Krähenzacken', 'Crow Crags', '', 'an den Krähenzacken'], ['Hexenstufen', 'Witch Steps', '', 'an den Hexenstufen'], ['Sieben Riesen', 'Seven Giants', '', 'unter den Sieben Riesen'],
  ['Kalter Buckel', 'Cold Hump', '', 'am Kalten Buckel'], ['Lange Nase', 'Long Nose', '', 'unter der Langen Nase'], ['Donnerlatz', 'Thunder Bib', '', 'am Donnerlatz'],
];

/** What the waters and mountains of a world are called, once and for all four sheets. */
export interface WorldNames { river: BothWords; sea: BothWords; lake: BothWords; range: BothWords; /** Second and third rivers and lakes, never the name of the first. */ rivers: BothWords[]; lakes: BothWords[] }
const plain = ([de, en]: Name): BothWords => ({ de, en });
const of = (world: SchoolWorld): Record<'river' | 'sea' | 'lake' | 'range', Name> & { rivers: Name[]; lakes: Name[] } => {
  const rng = new Rng(hash32(`${world.seed}|waters`)), rivers = rng.shuffle(RIVERS), lakes = rng.shuffle(LAKES);
  return { river: rivers[0], sea: rng.pick(SEAS), lake: lakes[0], range: rng.pick(RANGES), rivers: rivers.slice(1), lakes: lakes.slice(1) };
};
export function worldNames(world: SchoolWorld): WorldNames { const n = of(world); return { river: plain(n.river), sea: plain(n.sea), lake: plain(n.lake), range: plain(n.range), rivers: n.rivers.map(plain), lakes: n.lakes.map(plain) }; }

/** Second line of the district, by the basic plan of the land: {r} is its river, {s} its sea, {l} "at its lake", {m} "under its mountains". */
const LINES: Record<LandKind, readonly Pair[]> = {
  harbour: [['Hafen an der {r}', 'Harbour on the {r}'], ['Bucht an der {s}', 'Bay on the {s}'], ['Landspitze, {S}', 'Headland, {s}'], ['Haff an der {s}', 'Lagoon on the {s}'], ['Förde der {s}', 'Inlet of the {s}']],
  river: [['an der {r}', 'on the {r}'], ['beidseits der {r}', 'astride the {r}'], ['in der Schleife der {r}', 'in the Loop of the {r}'], ['Insel in der {r}', 'Island in the {r}'], ['{R} trifft {Q}', '{r} meets {q}'], ['am Rand der {r}', 'beside the {r}']],
  mountain: [['{l}', 'on {l}'], ['rund um den See', 'around {l}'], ['am Pass der {r}', 'at the {r} Pass'], ['{m}', 'below the {m}']],
  mine: [['Zechen an der {r}', 'Pits on the {r}'], ['Kanalkreuz der {r}', '{r} Canal Junction'], ['Gruben voll Wasser', 'Pits Full of Water'], ['Kohle an der {r}', 'Coal on the {r}']],
  lakes: [['{l}', 'on {l}'], ['rund um den See', 'around {l}'], ['{l}', 'along {l}'], ['zwischen sechs Seen', 'Between Six Lakes'], ['{l}', 'looking over {l}']],
  islands: [['Inseln der {s}', 'Islands of the {s}'], ['Vier in der {s}', 'Four in the {s}'], ['Inseln der {s}', 'Islands of the {s}'], ['Zwei Hälften, {S}', 'Two Halves, {s}'], ['Halbmond der {s}', 'Half-Moon, {s}'], ['Oben und unten, {S}', 'Upper and Lower, {s}']],
  mills: [['Wind von der {s}', 'Wind off the {s}'], ['Viereck der {r}', 'Square on the {r}'], ['Koog an der {s}', 'Polder on the {s}'], ['Deiche der {r}', 'Dykes of the {r}']],
  hilltown: [['Mauer über der {r}', 'Walls above the {r}'], ['hoch über der {r}', 'High above the {r}'], ['umarmt von der {r}', 'Hugged by the {r}'], ['Mauer {l}', 'Walls on {l}']],
  border: [['Grenze an der {r}', 'Border on the {r}'], ['Zollbrücke, {r}', 'Toll Bridge, {r}'], ['Grenze {l}', 'Border on {l}'], ['Hufeisen der {r}', 'Horseshoe of the {r}']],
};
const fill = ([de, en]: Pair, n: ReturnType<typeof of>): BothWords => ({ de: de.replace('{r}', n.river[2]).replace('{R}', n.river[0]).replace('{Q}', n.rivers[0][0]).replace('{S}', n.sea[0]).replace('{s}', n.sea[2]).replace('{l}', n.lake[3]!).replace('{m}', n.range[3]!), en: en.replace('{r}', n.river[1]).replace('{q}', n.rivers[0][1]).replace('{s}', n.sea[1]).replace('{l}', n.lake[1]).replace('{m}', n.range[1]) });
export const districtLine = (world: SchoolWorld, kind: LandKind, plan: number): BothWords => fill(LINES[kind][plan % LINES[kind].length], of(world));

const CITY: readonly Pair[] = [['an der {r}', 'on the {r}'], ['neunzehn Linien, eine fährt', 'nineteen lines, one running'], ['groß genug an der {r}', 'big enough, on the {r}'], ['alle Bezirke an der {r}', 'all districts on the {r}'], ['die Stadt an der {r}', 'the city on the {r}'], ['laut an der {r}', 'loud, on the {r}']], ISLAND_CITY: readonly Pair[] = [['Stadt in der {s}', 'City in the {s}'], ['mitten in der {s}', 'out in the {s}'], ['nass an der {s}', 'wet, by the {s}']];
export const cityLine = (world: SchoolWorld, kind: LandKind): BothWords => { const list = kind === 'islands' ? ISLAND_CITY : CITY; return fill(list[hash32(`${world.seed}|cityline`) % list.length], of(world)); };
/** The region is known by its ends. */
export const regionLine = (near: string, far: string): BothWords => ({ de: `von ${near} bis ${far}`, en: `${near} to ${far}` });
const COUNTRY: readonly Pair[] = [
  ['Das ganze Land', 'The whole country'], ['Sechs Länder, ein Schiri', 'Six states, one referee'], ['mit allen Kurven', 'with every bend'], ['breiter als hoch', 'wider than tall'], ['Hauptstadt: strittig', 'Capital: disputed'], ['bis zur Kante', 'right to the edge'], ['ohne das Ausland', 'not including abroad'], ['Stand: Abpfiff', 'as of the final whistle'],
  ['zu Fuß unterschätzt', 'underrated on foot'], ['alles hier erfunden', 'all invented here'], ['nass im {W}', 'wet in the {W}'], ['von oben gesehen', 'seen from above'],
];
export const countryLine = (world: SchoolWorld, sea: 'n' | 'e' | 's' | 'w'): BothWords => { const [de, en] = COUNTRY[hash32(`${world.seed}|landline`) % COUNTRY.length], i = 'nesw'.indexOf(sea); return { de: de.replace('{W}', ['Norden', 'Osten', 'Süden', 'Westen'][i]), en: en.replace('{W}', ['north', 'east', 'south', 'west'][i]) }; };
