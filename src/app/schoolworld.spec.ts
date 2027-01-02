import { describe, expect, it } from 'vitest';
import { choose } from './core/schoolworld/choose';
import { seedFromWord, tidyWord, wordFor } from './core/schoolworld/seed-word';
import { LAYERS, makeTerm, stopOf, termOver, waysFrom } from './core/schoolworld/term-path';
import { schoolWorld } from './core/schoolworld/world';
import { drawCup, closeRound, ownFixture, pickOpponent, strengthOf, US } from './core/story/year';
import { FIRST_NAMES } from './data/story-mode/first-names';
import { theirTeam } from './core/story/match';
import { Rng } from './core/util';
import { HOME_SCHOOL, RIVAL_KEEPERS } from './data/story-mode/written-schools';

const words = Array.from({ length: 120 }, (_, i) => wordFor(i * 7907 + 11));

describe('the world behind a word', () => {
  it('is the same for the same word, however it is typed', () => {
    expect(seedFromWord(' kran kreide_07')).toBe(seedFromWord('KRAN-KREIDE-07'));
    expect(tidyWord('a  b')).toBe('A-B');
    expect(schoolWorld('KRAN-KREIDE-07')).toEqual(schoolWorld('kran kreide 07'));
    expect(schoolWorld('KRAN-KREIDE-07')).not.toEqual(schoolWorld('KRAN-KREIDE-08'));
  });

  it('has seven schools on every step, each with its own name, short name and captain, and no captain who is a woman', () => {
    for (const word of words) {
      const { schools } = schoolWorld(word);
      for (const tier of [1, 2, 3, 4]) expect(schools.filter((s) => s.tier === tier), word).toHaveLength(7);
      for (const read of [(s: (typeof schools)[number]) => s.name.de, (s: (typeof schools)[number]) => s.name.en, (s: (typeof schools)[number]) => s.call.de, (s: (typeof schools)[number]) => s.short, (s: (typeof schools)[number]) => s.captain.lastName]) expect(new Set(schools.map(read)).size, word).toBe(schools.length);
      expect(schools.some((s) => s.short === HOME_SCHOOL.short), word).toBe(false);
      for (const school of schools) {
        expect(school.written || FIRST_NAMES.includes(school.captain.firstName), school.captain.firstName).toBe(true);
        if (word === words[0]) expect(theirTeam(school, 55, false).players.every((p) => FIRST_NAMES.includes(p.firstName) || p.lastName === school.captain.lastName || p.lastName === RIVAL_KEEPERS.voigt.lastName)).toBe(true);
        for (const text of [school.name.de, school.name.en, school.captain.line.de, school.captain.line.en, ...school.said.flatMap((line) => [line.de, line.en])]) { expect(text.trim().length).toBeGreaterThan(1); expect(text).not.toMatch(/undefined|\{|\}| {2}/); }
      }
    }
  });
});

describe('the chooser', () => {
  it('follows the weights and does not repeat itself soon', () => {
    const rng = new Rng(3), memory: Record<string, number> = {}, blocks = [{ id: 'a', weight: 9 }, { id: 'b', weight: 1 }, { id: 'c', weight: 1 }], count: Record<string, number> = {};
    let last = '';
    for (let step = 0; step < 300; step++) {
      const pick = choose(rng, blocks, memory, step * 10, 10)!;
      memory[pick.id] = step * 10;
      count[pick.id] = (count[pick.id] ?? 0) + 1;
      if (step % 2) expect(pick.id === last && blocks.length > 1 && count[pick.id] > 290).toBe(false);
      last = pick.id;
    }
    expect(count['a']).toBeGreaterThan(count['b']);
    expect(choose(rng, [], {}, 0, 10)).toBeFalsy();
  });
});

describe('the way through a term', () => {
  it('always leads to the tournament, past at most two matches, and offers a rest before it', () => {
    for (let seed = 0; seed < 400; seed++) {
      const rng = new Rng(seed), term = makeTerm(rng, { newcomer: seed % 2 === 0, feud: seed % 3 === 0, schools: ['a', 'b', 'c', 'd'] });
      const walk = (ids: string[], matches: number): void => {
        for (const id of ids) {
          const stop = stopOf(term, id), now = matches + (stop.kind === 'friendly' || stop.kind === 'cage' ? 1 : 0);
          expect(now).toBeLessThanOrEqual(2);
          if (stop.layer === LAYERS - 1) expect(stop.to).toHaveLength(0);
          else { expect(stop.to.length).toBeGreaterThanOrEqual(1); expect(stop.to.length).toBeLessThanOrEqual(3); expect(new Set(stop.to.map((to) => stopOf(term, to).kind)).size).toBe(stop.to.length); walk(stop.to, now); }
        }
      };
      walk(waysFrom(term).map((s) => s.id), 0);
      const reached = new Set(term.stops.flatMap((s) => s.to));
      for (const stop of term.stops) { if (stop.layer) expect(reached.has(stop.id)).toBe(true); if (stop.kind === 'friendly' || stop.kind === 'cage') expect(stop.school).toBeTruthy(); }
      expect(term.stops.some((s) => s.layer === LAYERS - 1 && s.kind === 'rest')).toBe(true);
      expect(termOver(term)).toBe(false);
    }
  });
});

describe('the tournaments of a year', () => {
  const world = schoolWorld('KRAN-KREIDE-07'), strength = (id: string): number => strengthOf(world.schools.find((s) => s.id === id)!, 1, 'autumn');
  it('give every side a place, whatever we do', () => {
    for (const part of ['autumn', 'winter', 'spring', 'summer'] as const) for (const year of [1, 2, 3, 6]) for (const tier of [1, 2, 3, 4] as const) for (const [mine, theirs] of [[0, 5], [5, 0], [1, 1]]) {
      const cup = drawCup(world, new Rng(year * 31 + tier), { year, part, tier, met: [], oldBoys: true, night: false, usedNames: [], beatUs: [], houseRules: [] });
      expect(cup.teams).toHaveLength(part === 'summer' ? 8 : 4);
      expect(new Set(cup.teams).size).toBe(cup.teams.length);
      expect(cup.teams).toContain(US);
      if (part === 'winter' || part === 'summer') expect(cup.teams).toContain('mole');
      if (part === 'autumn') expect(cup.teams).not.toContain('mole');
      if (cup.rule === 'pick') pickOpponent(cup, cup.teams.find((id) => id !== US)!);
      let rounds = 0;
      while (cup.place === undefined && rounds < 5) {
        expect(ownFixture(cup), `${part} ${rounds}`).toBeTruthy();
        closeRound(cup, { goals: mine, against: theirs, pens: mine === theirs && (cup.mode !== 'group' || cup.rule === 'no-draws') ? 'won' : undefined, reds: 0 }, strength, 5);
        rounds++;
      }
      expect(rounds).toBe(part === 'winter' ? 2 : 3);
      if (mine > theirs) expect(cup.place).toBe(1);
      if (mine < theirs) expect(cup.place).toBe(cup.teams.length);
      for (const fixture of cup.fixtures) expect(fixture.a).not.toBe(fixture.b);
    }
  });
});
