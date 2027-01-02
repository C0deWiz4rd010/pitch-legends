import { createPracticeTeams } from './core/football/practice';
import { createNewGame } from './data/generators';
import { createPixelRamp, kitSeparationScore, kitVisualSignature, resolveMatchKits } from './core/kit-visuals';

describe('V3 kit visuals', () => {
  it('builds deterministic four-tone ramps for arbitrary club colours', () => {
    expect(createPixelRamp('#e11d48')).toEqual(createPixelRamp('#e11d48'));
    expect(createPixelRamp('#e11d48')).not.toEqual(createPixelRamp('#2563eb'));
    expect(Object.values(createPixelRamp('#050505')).every((colour) => /^#[0-9a-f]{6}$/i.test(colour))).toBe(true);
  });

  it('selects readable fixture and goalkeeper kits without mutating clubs', () => {
    const game = createNewGame({ managerName: 'Kit', clubName: 'Colour City', seed: 15001 });
    const [home, away] = game.teams;
    const before = JSON.stringify([home.visuals.kits, away.visuals.kits]);
    const selection = resolveMatchKits(home, away);

    expect(kitSeparationScore(selection.home, selection.away)).toBeGreaterThanOrEqual(7);
    expect(kitSeparationScore(selection.home, selection.homeGoalkeeper)).toBeGreaterThanOrEqual(6);
    expect(kitSeparationScore(selection.away, selection.awayGoalkeeper)).toBeGreaterThanOrEqual(6);
    expect(JSON.stringify([home.visuals.kits, away.visuals.kits])).toBe(before);
  });

  it('takes the second colour and the shorts for shirt as well, as one sees them from afar', () => {
    const game = createNewGame({ managerName: 'Kit', clubName: 'Colour City', seed: 15003 }), [home, away] = structuredClone(game.teams);
    Object.assign(home.visuals.kits.home, { pattern: 'solid', shirt: '#22d3ee', secondary: '#0b1b2b', shorts: '#0b1b2b' });
    // Navy is the greater contrast to the eye of a sum, but half of it is the blue of the others.
    Object.assign(away.visuals.kits.away, { pattern: 'halves', shirt: '#0a1026', secondary: '#37d8ff', shorts: '#37d8ff' });
    Object.assign(away.visuals.kits.home, { pattern: 'solid', shirt: '#f97316', secondary: '#f8fafc', shorts: '#1f2937' });
    expect(resolveMatchKits(home, away).away.shirt).toBe('#f97316');
    away.visuals.kits.home = { ...away.visuals.kits.away };
    const spare = resolveMatchKits(home, away);
    expect(spare.emergencyAway).toBe(true);
    expect([spare.away.shirt, spare.away.secondary]).not.toContain('#37d8ff');
  });

  it('dresses the opponents of every practice match in their own orange', () => {
    for (const seed of [1, 7, 40, 20260905]) {
      const { home, away } = createPracticeTeams(seed), kits = resolveMatchKits(home, away);
      expect(kits.emergencyAway).toBe(false);
      expect(kits.away).toMatchObject({ shirt: '#f1aa57', secondary: '#6c3048' });
    }
  });

  it('keeps kit signatures sensitive to every visible design field', () => {
    const game = createNewGame({ managerName: 'Kit', clubName: 'Pattern FC', seed: 15002 });
    const kit = game.teams[0].visuals.kits.home;
    expect(kitVisualSignature(kit)).not.toBe(kitVisualSignature({ ...kit, pattern: kit.pattern === 'solid' ? 'stripes' : 'solid' }));
    expect(kitVisualSignature(kit)).not.toBe(kitVisualSignature({ ...kit, number: kit.number === '#ffffff' ? '#000000' : '#ffffff' }));
  });
});
