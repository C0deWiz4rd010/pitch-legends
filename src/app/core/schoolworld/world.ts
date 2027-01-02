import {
  CAPTAIN_LINES, COUNTRY_NAMES, DISTRICT_NAMES, GROUND_LINES, Lay, Pair, REGION_BACK, REGION_FRONT, SCHOOL_COLOURS, SCHOOL_TYPES, STYLE_LINES, SchoolStyle, SchoolType, TOWN_BACK, TOWN_FRONT, TOWN_NEVER,
} from '../../data/story-mode/school-words';
import { HOME_CITY, HOME_DISTRICT, WRITTEN_SCHOOLS } from '../../data/story-mode/written-schools';
import { PEOPLE } from '../../data/story-mode/people';
import { FIRST_NAMES } from '../../data/story-mode/first-names';
import { generatePersonName } from '../../data/world-generator';
import { Rng } from '../util';
import { hash32 } from '../visual-identity';
import { BothWords, PitchGround } from './map/sheet';
import { tidyWord } from './seed-word';

/** How far the ladder reaches: the district, the city, the region, the country. */
export type Tier = 1 | 2 | 3 | 4;
export const TIERS: readonly Tier[] = [1, 2, 3, 4];

export interface Captain {
  firstName: string;
  lastName: string;
  /** What everybody knows about him, as the end of a sentence that starts with his name. */
  line: BothWords;
}

export interface School {
  id: string;
  name: BothWords;
  /** Short and without an article: what people shout and what stands in tables. */
  call: BothWords;
  short: string;
  tier: Tier;
  /** District, town or city it stands in. */
  place: string;
  lay: Lay;
  km: number;
  primary: string;
  secondary: string;
  style: SchoolStyle;
  ground: PitchGround;
  bias: SchoolType['bias'];
  /** Points above or below the others of its tier. */
  edge: number;
  captain: Captain;
  /** What people say: about the side, about its ground, about the way it plays. */
  said: BothWords[];
  /** Written by hand: has scenes of its own. */
  written?: boolean;
}

export interface Town {
  name: string;
  lay: Lay;
}

export interface SchoolWorld {
  word: string;
  seed: number;
  city: string;
  district: BothWords;
  districts: { name: BothWords; lay: Lay }[];
  region: string;
  regions: string[];
  towns: Town[];
  cities: Town[];
  country: string;
  schools: School[];
}

const both = ([de, en]: Pair): BothWords => ({ de, en });
const KM: Record<Tier, [number, number]> = { 1: [0.5, 3.2], 2: [3.5, 12], 3: [18, 78], 4: [110, 460] };

/** Names the written people already have. */
const KNOWN = new Set([...PEOPLE.map((person) => person.firstName), ...WRITTEN_SCHOOLS.map((school) => school.captain.firstName)]);

/** The whole world of a seed word. The written schools and the home city are always there, everything else belongs to the seed. */
export function schoolWorld(word: string): SchoolWorld {
  const tidy = tidyWord(word), seed = hash32(`world|${tidy}`), rng = new Rng(hash32(`${seed}|schools-v1`)), names = new Set<string>([HOME_CITY]);
  const town = (lays: readonly Lay[]): Town => {
    const lay = rng.pick(lays);
    for (;;) {
      const front = rng.pick(TOWN_FRONT.filter((part) => part.lay.includes(lay))), back = rng.pick(TOWN_BACK.filter((part) => part.lay.includes(lay) && !front.word.toLowerCase().endsWith(part.word[0])));
      const name = front.word + back.word;
      if (TOWN_NEVER.has(name) || names.has(name) || [...names].some((other) => other.startsWith(front.word))) { if (rng.bool(0.02)) return { name: uniqueTown(names, lay), lay }; continue; }
      names.add(name);
      return { name, lay };
    }
  };
  const districts = [DISTRICT_NAMES[0], ...rng.shuffle(DISTRICT_NAMES.slice(1)).slice(0, 7)].map((d) => ({ name: both(d.name), lay: d.lay }));
  const towns = (['coast', 'river', 'hill', 'wood', 'plain', 'works', 'plain', 'coast'] as const).map((lay) => town([lay]));
  const cities = (['hill', 'rich', 'coast', 'works', 'river', 'wood', 'plain', 'rich'] as const).map((lay) => town([lay]));
  const regions = new Set<string>();
  while (regions.size < 6) regions.add(rng.pick(REGION_FRONT) + rng.pick(REGION_BACK));
  const colours = rng.shuffle(SCHOOL_COLOURS), lines = rng.shuffle(CAPTAIN_LINES), firsts = rng.shuffle(FIRST_NAMES.filter((name) => !KNOWN.has(name))), types = new Map<string, number>(), captains = new Set<string>(), shorts = new Set<string>(['END']);
  const schools: School[] = WRITTEN_SCHOOLS.map((school) => { shorts.add(school.short); captains.add(school.captain.lastName); return structuredClone(school); });
  const add = (tier: Tier, place: BothWords, lay: Lay, call?: BothWords): void => {
    const index = schools.length, said = (text: string): string[] => text.toLowerCase().match(/[a-zäöü]{5,}/g) ?? [],
      // No Railway College at the Railway Triangle.
      fits = SCHOOL_TYPES.filter((type) => type.lay.includes(lay) && !said(type.name[1].replace('{P}', '')).some((word) => word !== 'college' && said(place.en).includes(word))), least = Math.min(...fits.map((type) => types.get(type.id) ?? 0));
    const type = rng.pick(fits.filter((candidate) => (types.get(candidate.id) ?? 0) === least)), style = rng.pick(type.styles), ground = groundFor(rng, lay, tier), colour = colours[index % colours.length];
    types.set(type.id, least + 1);
    let person = generatePersonName(seed, `captain-${index}`);
    for (let guard = 1; captains.has(person.lastName) || /[\s'’]/.test(person.lastName); guard++) person = generatePersonName(seed, `captain-${index}-${guard}`);
    captains.add(person.lastName);
    const firstName = firsts[index % firsts.length], name = { de: type.name[0].replace('{P}', place.de), en: type.name[1].replace('{P}', place.en) };
    schools.push({
      id: `s${index}`, name, call: call ?? place, short: shortFor(place.de, shorts), tier, place: place.de, lay, km: Math.round(rng.float(...KM[tier]) * (tier < 3 ? 10 : 1)) / (tier < 3 ? 10 : 1), primary: colour[0], secondary: colour[1], style, ground,
      bias: type.bias, edge: rng.int(-3, 3), captain: { firstName, lastName: person.lastName, line: both(lines[index % lines.length]) }, said: [both(rng.pick(type.said)), both(rng.pick(STYLE_LINES[style])), both(rng.pick(GROUND_LINES[ground]))],
    });
  };
  // The district has seven others, the city, the region and the country seven more each; the written ones are among them.
  const quarters: { place: BothWords; lay: Lay }[] = [
    { place: both(['Gleisdreieck', 'Railway Triangle']), lay: 'works' }, { place: both(['Vogelsiedlung', 'Birdland']), lay: 'plain' }, { place: both(['Brunnenviertel', 'Well Quarter']), lay: 'town' }, { place: both(['Lotsenufer', 'Pilots’ Quay']), lay: 'coast' }, { place: both(['Setzerviertel', 'Printers’ Row']), lay: 'town' }, { place: both(['Schlotgrund', 'Chimney Bottom']), lay: 'works' },
    { place: both(['Seilerbahn', 'Ropewalk']), lay: 'works' }, { place: both(['Gärtnerplatz', 'Gardeners’ Green']), lay: 'plain' }, { place: both(['Leuchtturmweg', 'Lighthouse Lane']), lay: 'coast' }, { place: both(['Sonnenhang', 'Sunny Bank']), lay: 'hill' }, { place: both(['Fährhaus', 'Ferry House']), lay: 'river' }, { place: both(['Glockenplatz', 'Bell Square']), lay: 'town' },
  ];
  for (const quarter of rng.shuffle(quarters).slice(0, 7 - schools.filter((s) => s.tier === 1).length)) add(1, quarter.place, quarter.lay);
  for (const d of districts.slice(1)) if (schools.filter((s) => s.tier === 2).length < 7 && !schools.some((s) => s.tier === 2 && s.place === d.name.de)) add(2, d.name, d.lay);
  for (const t of towns.slice(0, 7)) add(3, { de: t.name, en: t.name }, t.lay);
  for (const c of cities.slice(0, 7)) add(4, { de: c.name, en: c.name }, c.lay);
  return { word: tidy, seed, city: HOME_CITY, district: both(HOME_DISTRICT), districts, region: [...regions][0], regions: [...regions], towns, cities, country: rng.pick(COUNTRY_NAMES), schools };
}

function uniqueTown(names: Set<string>, lay: Lay): string {
  for (const front of TOWN_FRONT) for (const back of TOWN_BACK) { const name = front.word + back.word; if (front.lay.includes(lay) && back.lay.includes(lay) && !names.has(name) && !TOWN_NEVER.has(name)) { names.add(name); return name; } }
  throw new Error(`no town name left for ${lay}`);
}

function groundFor(rng: Rng, lay: Lay, tier: Tier): PitchGround {
  const grounds: Record<Lay, readonly PitchGround[]> = { coast: ['sand', 'grass', 'grass'], river: ['mud', 'grass'], hill: ['grass', 'cinder'], wood: ['mud', 'grass'], plain: ['grass', 'grass', 'mud'], town: ['turf', 'asphalt', 'cinder'], works: ['cinder', 'asphalt'], rich: ['turf', 'grass'] };
  return tier === 4 && rng.bool(0.6) ? 'grass' : rng.pick(grounds[lay]);
}

function shortFor(name: string, taken: Set<string>): string {
  const letters = name.toUpperCase().replace(/Ä/g, 'A').replace(/Ö/g, 'O').replace(/Ü/g, 'U').replace(/ß/g, 'S').replace(/[^A-Z]/g, '');
  for (let i = 1; i < letters.length; i++) for (let k = i + 1; k < letters.length; k++) { const code = letters[0] + letters[i] + letters[k]; if (!taken.has(code)) { taken.add(code); return code; } }
  const code = `${letters.slice(0, 2)}${taken.size % 10}`;
  taken.add(code);
  return code;
}

export const schoolOf = (world: SchoolWorld, id: string): School => world.schools.find((school) => school.id === id)!;

/** Two schools of one place, or next door to each other. */
export const neighbours = (a: Pick<School, 'tier' | 'km'>): boolean => a.tier === 1 && a.km <= 1.6;
