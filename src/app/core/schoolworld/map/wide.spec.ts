import { schoolWorld } from '../world';
import { boxesOf } from './letters';
import { MAP_BOX, Sheet } from './sheet';
import { boxesMeet, dist } from './shapes';
import { WideScale, wideSheet } from './wide';

const SCALES: readonly WideScale[] = ['city', 'region', 'country'];

/** What must be true of every wide map, whatever its word. Returns what is wrong. */
export function faults(map: Sheet, schools: readonly { id: string; km: number }[]): string[] {
  const wrong: string[] = [], home = map.places.find((place) => place.kind === 'home')!;
  for (const school of schools) {
    const place = map.places.find((candidate) => candidate.id === school.id);
    if (!place) { wrong.push(`${school.id} is missing`); continue; }
    if (!map.letters.some((letter) => letter.text === place.name)) wrong.push(`${school.id} has no name on the map`);
    const way = place.way ?? [];
    if (way.length < 2 || dist(way[0], home) > 1 || dist(way[way.length - 1], place) > 1) wrong.push(`no way to ${school.id}`);
    if (way.some((p) => map.isWater(p.x, p.y))) wrong.push(`the way to ${school.id} leads through water`);
    for (const other of schools) { const there = map.places.find((candidate) => candidate.id === other.id); if (there && school.km > other.km * 1.9 + 1 && dist(home, place) < dist(home, there)) wrong.push(`${school.id} looks nearer than ${other.id}`); }
  }
  for (const place of map.places) {
    if (map.isWater(place.x, place.y)) wrong.push(`${place.id} in the water`);
    if (place.x < MAP_BOX[0] || place.x > MAP_BOX[2] || place.y < MAP_BOX[1] || place.y > MAP_BOX[3]) wrong.push(`${place.id} off the sheet`);
    for (const letter of map.letters) if (boxesOf(letter).some((box) => box[0] < place.x + 8 && box[2] > place.x - 8 && box[1] < place.y + 8 && box[3] > place.y - 8)) wrong.push(`${letter.text.de} covers ${place.id}`);
  }
  map.letters.forEach((letter, i) => { for (const other of map.letters.slice(i + 1)) if (boxesOf(letter).some((a) => boxesOf(other).some((b) => boxesMeet(a, b)))) wrong.push(`${letter.text.de} over ${other.text.de}`); });
  if (/undefined/.test(JSON.stringify([map.letters, map.title]))) wrong.push('a word is missing');
  return wrong;
}

describe('maps of city, region and country', () => {
  it('put every school on dry land, with its name, a way there and the right distance', () => {
    for (let i = 1; i <= 4; i++) {
      const world = schoolWorld(`PROBE-${i}`);
      for (const scale of SCALES) {
        const tiers = { city: [1, 2], region: [3], country: [4] }[scale];
        expect(faults(wideSheet(world, scale), world.schools.filter((s) => tiers.includes(s.tier))), `${scale} ${i}`).toEqual([]);
      }
    }
  });

  it('draw the same map for the same word', () => {
    const plain = (word: string) => { const map = wideSheet(schoolWorld(word), 'region'); return JSON.stringify([map.places, map.letters, map.things, map.lines]); };
    expect(plain('ALPHA-7')).toBe(plain('ALPHA-7'));
    expect(plain('ALPHA-7')).not.toBe(plain('ALPHA-8'));
  });
});
