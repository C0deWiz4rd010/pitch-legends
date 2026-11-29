import { createPracticeTeams } from './core/football/practice';
import { applyExhibitionFigure, regenerateExhibitionLooks } from './core/football/exhibition-figures';
import { createPlayerLook, normalizePlayerLook, resolvePlayerLook, rollPlayerLook, setPlayerAppearance } from './core/player-appearance';
import { createPlayerVisualIdentity } from './core/visual-identity';
import { HAIR_CATALOG } from './data/player-look-catalog';
import { createAppearanceRecipe, createPlayerFootballer } from './features/match/three-player.factory';

describe('Player appearance construction', () => {
  it('keeps locked parts exactly the same and produces reproducible visible changes', () => {
    const base = rollPlayerLook(182);
    const rolled = rollPlayerLook(431, base, ['hair', 'motion']);
    expect(rolled).toEqual(rollPlayerLook(431, base, ['hair', 'motion']));
    expect(rolled.face).toEqual(base.face);
    expect(rolled.body).toEqual(base.body);
    expect(rolled.gear).toEqual(base.gear);
    expect(rolled.hair.style).not.toBe(base.hair.style);
    expect(rolled.motion.run).not.toBe(base.motion.run);
  });

  it('copies a preset onto a player, keeps the original and resolves equipment separately', () => {
    const { home } = createPracticeTeams();
    const player = home.players[0];
    const original = structuredClone(player);
    const preset = rollPlayerLook(440);
    setPlayerAppearance(player, preset);
    preset.hair.style = (preset.hair.style + 1) % HAIR_CATALOG.length;
    expect(player.appearanceOverride?.hair.style).not.toBe(preset.hair.style);
    expect(resolvePlayerLook(player.visuals, player.appearanceOverride, 'neon').gear.bootColor).toBe('#7dff3c');
    setPlayerAppearance(player, null);
    expect(player).toEqual(original);
  });

  it('recovers individual missing fields without discarding a valid override or identity', () => {
    const identity = createPlayerVisualIdentity('old-player');
    const original = createPlayerLook(identity);
    const bad = { ...original, face: { ...original.face, eyes: -4 }, hair: { ...original.hair, style: 23 } };
    const look = resolvePlayerLook(identity, bad);
    expect(look.face.eyes).toBe(original.face.eyes);
    expect(look.hair.style).toBe(23);
    const legacy = { ...look, gear: { ...look.gear, underShorts: undefined } };
    expect(normalizePlayerLook(legacy, original).gear.underShorts).toBe(original.gear.underShorts);
  });

  it('recreates unlocked groups from the same seed and hair family across different drafts', () => {
    const original = rollPlayerLook(44);
    const other = rollPlayerLook(49);
    const options = { hairFamily: 'braids', varyFromCurrent: false } as const;
    const one = rollPlayerLook(599, original, ['hair', 'body'], options);
    const two = rollPlayerLook(599, other, ['hair', 'body'], options);
    expect(one.face).toEqual(original.face);
    expect(two.face).toEqual(other.face);
    expect(one.hair).toEqual(two.hair);
    expect(one.body).toEqual(two.body);
    expect(HAIR_CATALOG[one.hair.style].family).toBe('braids');
  });

  it('keeps legacy height and round-trips the edited size in a different identity', () => {
    const identity = createPlayerVisualIdentity('older-body');
    const before = createPlayerLook(identity);
    const legacy = { ...before, body: { frame: 'lean' } };
    expect(normalizePlayerLook(legacy, before).body).toEqual({ frame: 'lean', heightCm: before.body.heightCm });
    const tall = { ...before, body: { ...before.body, heightCm: 193 } };
    const other = createPlayerVisualIdentity('other-player');
    expect(createAppearanceRecipe(other, tall).height).toBe(1.93);
    expect(normalizePlayerLook({ ...tall, body: { ...tall.body, heightCm: '193' } }, before).body.heightCm).toBe(before.body.heightCm);
  });

  it('uses an exhibition slot without changing its ratings or accepting an incompatible position', () => {
    const { home } = createPracticeTeams();
    const slot = home.formation.slots[0];
    const player = home.players.find(entry => entry.id === slot.playerId)!;
    const original = structuredClone(player);
    const look = rollPlayerLook(37);
    look.gear.underShorts = !createPlayerLook(player.visuals).gear.underShorts;
    const figure = { id: 'saved', seed: 37, firstName: 'Noa', lastName: 'Verne', group: player.positionGroup, look };
    expect(applyExhibitionFigure(home, slot.id, { ...figure, group: player.positionGroup === 'GK' ? 'MID' : 'GK' })).toBe(false);
    expect(applyExhibitionFigure(home, slot.id, figure)).toBe(true);
    expect(player.id).toBe(original.id);
    expect(player.attributes).toEqual(original.attributes);
    expect(player.lastName).toBe('Verne');
    const model = createPlayerFootballer(player, home.visuals.kits.home);
    expect(model.recipe.look).toEqual(figure.look);
    expect(model.recipe.style.underShorts).toBe(figure.look.gear.underShorts);
    model.destroy();
  });

  it('rerolls only exhibition visuals, deterministically for either side', () => {
    const { home } = createPracticeTeams();
    const copy = structuredClone(home);
    regenerateExhibitionLooks(home, 96);
    regenerateExhibitionLooks(copy, 96);
    expect(home).toEqual(copy);
    const [player] = home.players;
    const original = createPracticeTeams().home.players[0];
    expect(player.visuals).not.toEqual(original.visuals);
    expect({ ...player, visuals: original.visuals }).toEqual(original);
  });
});
