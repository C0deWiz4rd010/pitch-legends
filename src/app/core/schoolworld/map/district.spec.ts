import { districtSheet } from './district';
import { boxesOf } from './letters';
import { MAP_BOX, Sheet } from './sheet';
import { boxesMeet, inside } from './shapes';

const words = (text: string) => ({ de: text, en: text });
const sheet = (seed: number): Sheet => districtSheet({
  seed, number: 1, name: words('Probe'), schools: [
    { id: 'own', own: true, name: words('Kolleg Endstation'), ground: 'cinder' }, { id: 'a', name: words('Neue Mole'), ground: 'turf', grain: 'villas' },
    { id: 'b', name: words('Werft Drei'), ground: 'asphalt', grain: 'works' }, { id: 'c', name: words('Fischmarkt'), ground: 'grass', grain: 'old' },
  ],
});

/** What must be true of every district, whatever its seed. Returns what is wrong. */
export function faults(map: Sheet, schools: number): string[] {
  const wrong: string[] = [], campus = map.places.filter((place) => place.kind === 'home' || place.kind === 'school');
  if (campus.length !== schools) wrong.push(`${campus.length} schools`);
  for (const place of map.places) {
    if (place.kind !== 'harbour' && map.isWater(place.x, place.y)) wrong.push(`${place.id} in the water`);
    if (place.x < MAP_BOX[0] || place.x > MAP_BOX[2] || place.y < MAP_BOX[1] || place.y > MAP_BOX[3]) wrong.push(`${place.id} off the sheet`);
    if (place.ring && map.places.some((other) => other !== place && inside(place.ring!, other.x, other.y))) wrong.push(`something on the pitch of ${place.id}`);
  }
  map.letters.forEach((letter, i) => { for (const other of map.letters.slice(i + 1)) if (boxesOf(letter).some((a) => boxesOf(other).some((b) => boxesMeet(a, b)))) wrong.push(`${letter.text.de} over ${other.text.de}`); });
  return wrong;
}

describe('district map', () => {
  it('has every school on dry land and no lettering over lettering', () => {
    for (let seed = 1; seed <= 10; seed++) expect(faults(sheet(seed), 4), `seed ${seed}`).toEqual([]);
  });

  it('draws the same map for the same seed and another one for another', () => {
    const plain = (map: Sheet) => JSON.stringify([map.things, map.letters, map.places]);
    expect(plain(sheet(7))).toBe(plain(sheet(7)));
    expect(plain(sheet(7))).not.toBe(plain(sheet(8)));
  });
});
