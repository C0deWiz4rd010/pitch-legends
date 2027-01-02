import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { ArcadeMatch } from './core/services/arcade-match';
import { createPracticeTeams } from './core/football/practice';
import { createClubVisualIdentity, createPlayerVisualIdentity } from './core/visual-identity';
import { sanitizeGraphicsPrefs } from './core/graphics-prefs';
import { PlayerActionState, PlayerRuntimeSnapshot } from './models/match.model';
import { checkPose, checkWeights } from './features/match/animation/rig-check';
import { FigureAssets, GEAR_PARTS, HEAD_PARTS, installFigureAssets, parseFigureAssets } from './features/match/footballer/figure-assets';
import { createCoachFigure, createMatchFootballer, createModelledFootballer } from './features/match/footballer/modelled-footballer';
import { applyWarps, buildWarp, composeFigure, faceWarp, gearPartsOf, headPartsOf } from './features/match/footballer/figure-shape';
import { BOOT_STYLES, createPlayerLook, FACE_WEAR, HEAD_WEAR, SOCK_STYLES } from './core/player-appearance';
import { PLAYER_HAIR_STYLES, PlayerLook } from './models/visual.model';
import { Surface } from './features/match/player-material';
import { figureDetail } from './features/match/player-traces';
import { createAppearanceRecipe, createProceduralFootballer, poseFootballer, ProceduralFootballer } from './features/match/three-player.factory';

const file = (name: string): ArrayBuffer => new Uint8Array(readFileSync(`public/assets/figures/${name}.glb`)).buffer;
const kit = createClubVisualIdentity('Test', 'TST', '#18bb99', '#102844', 3).kits.home;
const { home, away } = createPracticeTeams();
const base: PlayerRuntimeSnapshot = { ...new ArcadeMatch(home, away, home.id).snapshot().players[1], x: 0, y: 0, vx: 0, vy: 0, facingX: 0, facingY: 1, animationDistance: 0, actionStartedTick: 0, contact: undefined };
let assets: FigureAssets;
const figure = (seed: string, detail: 'near' | 'medium' | 'far' = 'medium', goalkeeper = false) => createModelledFootballer(assets, { identity: createPlayerVisualIdentity(seed), kit, detail, goalkeeper });

function posed(model: ProceduralFootballer): { low: number; high: number } {
  model.mesh.updateMatrixWorld(true);
  model.mesh.skeleton.update();
  const point = new THREE.Vector3();
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < model.mesh.geometry.getAttribute('position').count; i++) {
    model.mesh.getVertexPosition(i, point);
    low = Math.min(low, point.y); high = Math.max(high, point.y);
  }
  return { low, high };
}

describe('Modelled footballer', () => {
  beforeAll(async () => { assets = await parseFigureAssets({
    near: { body: file('footballer-near'), heads: file('heads-near'), gear: file('gear-near') }, medium: { body: file('footballer-game'), heads: file('heads-game'), gear: file('gear-game') }, far: { body: file('footballer-far'), heads: file('heads-far'), gear: file('gear-far') },
  }); });
  afterEach(() => installFigureAssets(null));

  it('ships three detail levels within their budget on one skeleton', () => {
    expect(assets.bones).toHaveLength(33);
    // The whole squad, dressed: hair, beard, gear and all. Keepers wear modelled gloves on top.
    for (const [detail, most] of [['near', 29_000], ['medium', 10_500], ['far', 3_800]] as const) for (let i = 0; i < 40; i++) {
      const model = figure(`dressed-${i}`, detail, i % 11 === 0);
      expect(model.mesh.geometry.index!.count / 3, `${detail} ${i}`).toBeLessThanOrEqual(most);
      model.destroy();
    }
    for (const detail of ['near', 'medium', 'far'] as const) {
      expect([...assets.parts[detail]!.keys()].length).toBe(HEAD_PARTS.length + GEAR_PARTS.length - (detail === 'far' ? 5 : 0));
      const model = figure('weights', detail);
      expect(checkWeights(model)).toMatchObject({ badWeights: 0, invalid: 0 });
      model.destroy();
    }
  });

  it('gives every player his own height and stands him on the turf', () => {
    const heights = new Set<number>();
    for (let seed = 0; seed < 24; seed++) {
      const model = figure(`stand-${seed}`, 'far');
      for (const time of [1, 9]) poseFootballer(model, { ...base, action: 'idle' }, 600, time, true);
      const { low, high } = posed(model);
      heights.add(model.recipe.look.body.heightCm);
      expect(low, `seed ${seed}`).toBeGreaterThan(-0.02);
      expect(low, `seed ${seed}`).toBeLessThan(0.015);
      expect(high / model.recipe.height, `seed ${seed}`).toBeGreaterThan(0.97);
      expect(high / model.recipe.height, `seed ${seed}`).toBeLessThan(1.07);
      model.destroy();
    }
    expect(heights.size).toBeGreaterThan(8);
  });

  it('meets the ball with the boot on the contact tick at any height', () => {
    for (const seed of ['kick-1', 'kick-2', 'kick-3', 'kick-4']) {
      const model = figure(seed);
      const state = { ...base, action: 'shot' as const, actionStartedTick: 114, contact: { tick: 120, x: 0, y: 0.56, z: 0.11, kind: 'foot' as const, foot: 'right' as const } };
      for (const time of [1, 9]) poseFootballer(model, state, 120, time, true);
      model.mesh.updateMatrixWorld(true);
      // The laces are at the skin of the ball: a shot meets it with the toes down, so the ankle has no fixed place.
      const ball = model.joints.rightFoot.worldToLocal(new THREE.Vector3(0, 0.11, 0.56));
      const boot = ball.clone().clamp(new THREE.Vector3(-0.045, -0.11, -0.07), new THREE.Vector3(0.045, 0.02, 0.19));
      expect(Math.abs(boot.distanceTo(ball) - 0.11)).toBeLessThan(0.03);
      model.destroy();
    }
  });

  it('keeps the standing boot on the turf through a tackle and a pass, in both figures', () => {
    const identity = createPlayerVisualIdentity('tackle');
    for (const model of [figure('tackle'), createProceduralFootballer(identity, kit, 10)]) {
      for (const [action, reach] of [['standing-tackle', 0.7], ['standing-tackle', 0.95], ['pass', 0.8]] as const) for (let tick = 1000; tick <= 1020; tick += 2) {
        const contact = { tick: 1004, x: 0.1, y: reach, z: 0.11, kind: 'foot' as const, foot: 'right' as const };
        for (const time of [1, 9]) poseFootballer(model, { ...base, action, actionStartedTick: 1000, contact }, tick, time + tick * 10, true);
        expect(posed(model).low, `${action} at ${reach} m, tick ${tick - 1000}`).toBeGreaterThan(-0.03);
      }
      model.destroy();
    }
  });

  it('does not tear in the widest poses, whatever the build and the kit', () => {
    const actions: PlayerActionState[] = ['sprint', 'shot', 'slide', 'fall', 'celebrate', 'bicycle-kick', 'flying-header'];
    for (let seed = 0; seed < 8; seed++) {
      const model = figure(`stretch-${seed}`);
      for (const action of actions) {
        const state = { ...base, action, actionStartedTick: 80, vy: action === 'sprint' ? 8 : 0, animationDistance: 1.3 };
        const { maxStretch, maxExtent } = checkPose(model, () => { poseFootballer(model, state, 92, 1, true); poseFootballer(model, state, 92, 9, true); });
        expect(maxStretch, `seed ${seed}, ${action}`).toBeLessThan(4.6);
        expect(maxExtent, `seed ${seed}, ${action}`).toBeLessThan(3);
      }
      model.destroy();
    }
  });

  const lookOf = (change: { face?: Partial<PlayerLook['face']>; hair?: Partial<PlayerLook['hair']>; gear?: Partial<PlayerLook['gear']>; frame?: PlayerLook['body']['frame'] }): PlayerLook => {
    const look = createPlayerLook(createPlayerVisualIdentity('look'));
    return { ...look, face: { ...look.face, ...change.face }, hair: { ...look.hair, ...change.hair }, gear: { ...look.gear, headwear: 'none', facewear: 'none', ...change.gear }, body: { ...look.body, frame: change.frame ?? 'balanced' } };
  };

  it('has a shape of its own for every hairstyle, beard and piece of headgear', () => {
    const plain = { hair: { style: 0, beard: 0 } };
    expect(headPartsOf(lookOf(plain))).toEqual([]);
    const seen = new Set<string>();
    PLAYER_HAIR_STYLES.forEach((style, index) => {
      const parts = headPartsOf(lookOf({ hair: { style: index, beard: 0 } }));
      expect(parts[0], style).toBe(style === 'bald' ? undefined : style);
      parts.forEach((part) => seen.add(part));
    });
    for (let beard = 0; beard < 6; beard++) headPartsOf(lookOf({ hair: { style: 0, beard } })).forEach((part) => seen.add(part));
    for (const headwear of HEAD_WEAR) headPartsOf(lookOf({ ...plain, gear: { headwear } })).forEach((part) => seen.add(part));
    for (const facewear of FACE_WEAR) headPartsOf(lookOf({ ...plain, gear: { facewear } })).forEach((part) => seen.add(part));
    expect([...seen].sort()).toEqual([...HEAD_PARTS].sort());
    // The padded cap replaces the hair.
    expect(headPartsOf(lookOf({ hair: { style: PLAYER_HAIR_STYLES.indexOf('afro'), beard: 0 }, gear: { headwear: 'protective-cap' } }))).toEqual(['protective-cap']);
  });

  it('stays within the near budget and sound with every hairstyle', () => {
    PLAYER_HAIR_STYLES.forEach((style, index) => {
      const level = composeFigure(assets, 'near', lookOf({ hair: { style: index, beard: 5 }, gear: { facewear: 'goggles' } }), ['shirt-tucked', 'socks-over-knee', 'under-shorts', 'boot-laces', 'boot-two-tone', 'ankle-tape', 'earring', 'snood']), count = level.slot.length;
      // Everything at once, which only the studio can put together.
      expect(level.index.length / 3, style).toBeLessThanOrEqual(32_000);
      expect(Math.max(...level.index), style).toBeLessThan(count);
      expect(level.position.every(Number.isFinite) && level.normal.every(Number.isFinite), style).toBe(true);
    });
  });

  it('has a shape for every way to wear the kit, and none without its part', () => {
    const identity = createPlayerVisualIdentity('gear'), seen = new Set<string>();
    const partsFor = (gear: Partial<PlayerLook['gear']>, keeper = false) => {
      const look = lookOf({ gear }), recipe = createAppearanceRecipe(identity, look);
      const parts = gearPartsOf(recipe.style, look, keeper);
      parts.forEach((part) => { seen.add(part); expect(GEAR_PARTS as readonly string[], part).toContain(part); });
      return parts;
    };
    for (const shirt of ['loose', 'tucked'] as const) expect(partsFor({ shirt })).toContain(`shirt-${shirt}`);
    for (const socks of SOCK_STYLES) expect(partsFor({ socks })).toContain(`socks-${socks}`);
    for (const boot of BOOT_STYLES) expect(partsFor({ boot }).includes('boot-laces'), boot).toBe(boot !== 'collar');
    expect(partsFor({ underShorts: true })).toContain('under-shorts');
    expect(partsFor({ underShorts: false })).not.toContain('under-shorts');
    expect(Array.from({ length: 6 }, (_, gloves) => partsFor({ gloves }, true).filter((part) => part.startsWith('glove')).join())).toEqual(['glove-slim', 'glove-wide', 'glove-long', 'glove-slim', 'glove-wide', 'glove-long']);
    expect(partsFor({ gloves: 1 }).some((part) => part.startsWith('glove'))).toBe(false);
    // The rest comes from the player's own style.
    for (let seed = 0; seed < 60; seed++) { const recipe = createAppearanceRecipe(createPlayerVisualIdentity(`style-${seed}`)); gearPartsOf(recipe.style, recipe.look, false).forEach((part) => seen.add(part)); }
    expect([...seen].sort()).toEqual([...GEAR_PARTS].sort());
  });

  it('bends faces and builds without folding the surface or turning a normal', () => {
    const level = assets.levels.near!;
    const warps = [
      ...Array.from({ length: 32 }, (_, i) => [`face ${i}`, faceWarp({ shape: i % 8, nose: i % 4, eyes: (i >> 2) % 4, brows: (i >> 3) % 4, skin: 0, detailSeed: Math.imul(i + 1, 0x9e3779b1) >>> 0 })] as const),
      ...(['lean', 'compact', 'powerful'] as const).map((frame) => [frame, buildWarp(frame)!] as const),
    ];
    for (const [name, warp] of warps) {
      const position = level.position.slice(), normal = level.normal.slice();
      applyWarps(position, normal, [warp]);
      let moved = 0, turned = 1;
      for (let i = 0; i < position.length; i += 3) {
        moved = Math.max(moved, Math.hypot(position[i] - level.position[i], position[i + 1] - level.position[i + 1], position[i + 2] - level.position[i + 2]));
        turned = Math.min(turned, normal[i] * level.normal[i] + normal[i + 1] * level.normal[i + 1] + normal[i + 2] * level.normal[i + 2]);
      }
      expect(moved, name).toBeGreaterThan(0.002);
      expect(moved, name).toBeLessThan(0.03);
      expect(turned, name).toBeGreaterThan(0.6);
    }
  });

  it('covers the arms of keepers and of players in a base layer, not the others', () => {
    const forearm = (identity: ReturnType<typeof createPlayerVisualIdentity>, goalkeeper: boolean) => {
      const model = createModelledFootballer(assets, { identity, kit, detail: 'medium', goalkeeper });
      const position = model.mesh.geometry.getAttribute('position'), kitA = model.mesh.geometry.getAttribute('kitA');
      let fabric = 0, all = 0;
      for (let i = 0; i < position.count; i++) if (Math.abs(position.getX(i)) > 0.2 && position.getY(i) > 1.02 && position.getY(i) < 1.12) { all++; fabric += +(kitA.getW(i) === Surface.Fabric); }
      const layer = model.recipe.style.baseLayer, long = model.recipe.look.gear.longSleeves;
      model.destroy();
      return { share: fabric / all, layer, long };
    };
    const seen = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const identity = createPlayerVisualIdentity(`sleeve-${seed}`), field = forearm(identity, false);
      seen.add(field.long ? 'long' : field.layer);
      expect(field.share, `seed ${seed}`).toBe(field.long || field.layer !== 'none' ? 1 : 0);
      expect(forearm(identity, true).share).toBe(1);
    }
    expect(seen.size).toBeGreaterThan(2);
  });
  it('gives a squad different heads', () => {
    const heads = new Set(Array.from({ length: 22 }, (_, i) => { const { face, hair } = createPlayerLook(createPlayerVisualIdentity(`squad-${i}`)); return `${hair.style}|${hair.beard}|${face.shape}|${face.nose}|${face.eyes}`; }));
    expect(heads.size).toBe(22);
  });

  it('falls back to the figure built in code without the model, when unwanted and in software rendering', () => {
    const player = home.players[3];
    const isModelled = (wanted: boolean, compact: boolean) => { const model = createMatchFootballer(player, kit, wanted, compact, false, 'medium'); const result = !!model.finishPose; model.destroy(); return result; };
    expect(isModelled(true, false)).toBe(false);
    installFigureAssets(assets);
    expect(isModelled(true, false)).toBe(true);
    expect(isModelled(false, false)).toBe(false);
    expect(isModelled(true, true)).toBe(false);
  });

  it('keeps the middle model in the normal camera and the choice of figures in the preferences', () => {
    expect(figureDetail('medium', 90, true, true)).toBe('medium');
    expect(figureDetail('medium', 240, true, true)).toBe('near');
    expect(figureDetail('near', 206, true, true)).toBe('near');
    expect(figureDetail('near', 240, false, true)).toBe('medium');
    expect(figureDetail('medium', 26, true, true)).toBe('far');
    expect(sanitizeGraphicsPrefs({ figures: 'classic' }).figures).toBe('classic');
    expect('figures' in sanitizeGraphicsPrefs({ figures: 'other' })).toBe(false);
  });

  it('dresses the coach in long trousers, modelled or built in code', () => {
    installFigureAssets(assets);
    for (const modelled of [true, false]) {
      const coach = createCoachFigure(createPlayerVisualIdentity('coach-1'), kit, modelled);
      expect(!!coach.finishPose).toBe(modelled);
      for (const detail of ['far', 'medium', 'near'] as const) {
        coach.setDetail(detail);
        expect(coach.detail).toBe(detail);
        const position = coach.mesh.geometry.getAttribute('position'), surface = coach.mesh.geometry.getAttribute('kitA');
        let widest = 0;
        for (let i = 0; i < position.count; i++) {
          const x = Math.abs(position.getX(i)), y = position.getY(i);
          if (y > 0.9 || y < 0.16 || x > 0.23) continue;
          expect(surface.getW(i), `bare leg at ${y}`).not.toBe(Surface.Skin);
          if (y < 0.6) widest = Math.max(widest, Math.abs(x - 0.108));
        }
        // No hem and no rim of a sock stands out from the leg.
        expect(widest).toBeLessThan(0.095);
      }
      coach.destroy();
    }
  });
});
