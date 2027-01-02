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
import { castPlayer } from './features/match/footballer/casting';
import { gearPartsOf } from './features/match/footballer/figure-shape';
import { headSpot } from './features/match/footballer/head-spots';
import { sample } from './features/match/footballer/looks';
import { FACES, HEAD_BASE, STYLES } from './core/player-casting';
import { createPlayerStyle } from './core/player-style';
import { BOOT_STYLES, createPlayerLook, SOCK_STYLES } from './core/player-appearance';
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
    for (const [detail, most] of [['near', 29_500], ['medium', 10_800], ['far', 3_800]] as const) for (let i = 0; i < 40; i++) {
      const model = figure(`dressed-${i}`, detail, i % 11 === 0);
      expect(model.mesh.geometry.index!.count / 3, `${detail} ${i}`).toBeLessThanOrEqual(most);
      model.destroy();
    }
    for (const detail of ['near', 'medium', 'far'] as const) {
      expect([...assets.parts[detail]!.keys()].length).toBe(HEAD_PARTS.length + GEAR_PARTS.length - (detail === 'far' ? 3 : 0));
      const model = figure('weights', detail);
      expect(checkWeights(model)).toMatchObject({ badWeights: 0, invalid: 0 });
      model.destroy();
    }
  }, 60_000);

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
      expect(high / model.recipe.height, `seed ${seed}`).toBeLessThan(1.12);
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

  /** A seed whose own style puts on the most: gloves, tape, snood, shorts under the shorts. */
  const LOADED = (() => {
    let best = 1, most = -1;
    for (let seed = 1; seed < 4000; seed++) { const s = createPlayerStyle({ ...createPlayerVisualIdentity('x'), seed }), n = +s.gloves + +s.snood * 2 + +s.ankleTape + +s.earring + +s.underShorts; if (n > most) { most = n; best = seed; } }
    return best;
  })();
  const loaded = { ...createPlayerVisualIdentity('x'), seed: LOADED, headAccessory: 'none' as const };
  const lookWith = (shape: number, style: number, beard: number, gear: Partial<PlayerLook['gear']> = {}, body: PlayerLook['body'] = { frame: 'balanced', heightCm: 182 }): PlayerLook => {
    const own = createPlayerLook(loaded);
    return { ...own, face: { ...own.face, shape }, hair: { style, color: 2, beard }, body, gear: { ...own.gear, shirt: 'loose', socks: 'high', headwear: 'none', facewear: 'none', underShorts: true, boot: 'two-tone', ...gear } };
  };

  it('stays within the budget with the heaviest hair, beard, gear and mood', () => {
    for (const [detail, limit] of [['near', 29_500], ['medium', 10_800], ['far', 3_800]] as const) {
      const weight = (name: string) => assets.parts[detail]!.get(name)?.index.length ?? 0;
      const count = (shape: number, style: number, beard: number, gear: Partial<PlayerLook['gear']>, goalkeeper: boolean, mood: 'calm' | 'effort' | 'joy') => {
        const model = createModelledFootballer(assets, { identity: loaded, kit, detail, look: lookWith(shape, style, beard, gear), goalkeeper, captain: true, mood }), { geometry } = model.mesh, name = `${detail} head ${shape} ${STYLES[style]} ${beard} ${mood}`;
        expect(geometry.index!.count / 3, name).toBeLessThanOrEqual(limit);
        expect(Array.from(geometry.getAttribute('position').array).every(Number.isFinite) && Array.from(geometry.getAttribute('normal').array).every(Number.isFinite), name).toBe(true);
        expect(Array.from(geometry.index!.array).reduce((a, b) => Math.max(a, b), 0), name).toBeLessThan(geometry.getAttribute('position').count);
        model.destroy();
      };
      const heaviest = STYLES.map((style, i) => [weight(style), i] as const).sort((a, b) => b[0] - a[0]).slice(0, 2);
      for (const [, style] of heaviest) for (const goalkeeper of [false, true]) count(HEAD_BASE + 1, style, 5, { headwear: 'headband', facewear: 'goggles', gloves: 2 }, goalkeeper, 'joy');
      // Every hairstyle, every head and every beard, one after the other.
      STYLES.forEach((_, style) => count(HEAD_BASE + style % FACES.length, style, style % 6, {}, false, style % 2 ? 'joy' : 'calm'));
    }
  }, 60_000);

  it('does not tear from the leanest boy to the broadest man', () => {
    for (const [frame, age, physical, pace, heightCm] of [['lean', 16, 25, 95, 169], ['powerful', 28, 99, 40, 193], ['compact', 40, 90, 20, 169]] as const) {
      const model = createModelledFootballer(assets, { identity: loaded, facts: { age, physical, pace }, kit, detail: 'medium', look: lookWith(HEAD_BASE + 10, 13, 5, {}, { frame, heightCm }) });
      for (const action of ['sprint', 'shot', 'fall', 'celebrate', 'bicycle-kick'] as const) {
        const state = { ...base, action, actionStartedTick: 80, vy: action === 'sprint' ? 8 : 0, animationDistance: 1.3 };
        expect(checkPose(model, () => { poseFootballer(model, state, 92, 1, true); poseFootballer(model, state, 92, 9, true); }).maxStretch, `${frame} ${age}, ${action}`).toBeLessThan(4.6);
      }
      model.destroy();
    }
  });

  it('knows where forehead, mouth and ears of every head are', () => {
    for (const face of FACES) {
      const man = sample(face), at = (spot: 'forehead' | 'mouth' | 'chin' | 'crown' | 'ear') => headSpot(assets, man, spot);
      expect(at('forehead').z, face).toBeGreaterThan(0.09); expect(at('mouth').z, face).toBeGreaterThan(0.10); expect(at('ear').x, face).toBeGreaterThan(0.10);
      expect(at('chin').y, face).toBeLessThan(at('mouth').y); expect(at('mouth').y, face).toBeLessThan(at('forehead').y); expect(at('forehead').y, face).toBeLessThan(at('crown').y);
    }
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
    // Captain, coach and referee wear the rest; the classic boot is the bare one.
    expect([...seen, 'armband', 'boot-classic', 'collar-polo', 'trainers', 'trousers'].sort()).toEqual([...GEAR_PARTS].sort());
  });

  it('covers the arms of keepers and of players in a base layer, not the others', () => {
    const forearm = (identity: ReturnType<typeof createPlayerVisualIdentity>, goalkeeper: boolean) => {
      const model = createModelledFootballer(assets, { identity, kit, detail: 'medium', goalkeeper });
      const position = model.mesh.geometry.getAttribute('position'), kitA = model.mesh.geometry.getAttribute('kitA');
      let fabric = 0, all = 0;
      for (let i = 0; i < position.count; i++) if (Math.abs(position.getX(i)) > 0.2 && position.getY(i) > 1.07 && position.getY(i) < 1.12) { all++; fabric += +(kitA.getW(i) === Surface.Fabric || goalkeeper && kitA.getW(i) !== Surface.Skin); }
      const layer = model.recipe.style.baseLayer, long = model.recipe.look.gear.longSleeves;
      model.destroy();
      return { share: fabric / all, layer, long };
    };
    const seen = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const identity = createPlayerVisualIdentity(`sleeve-${seed}`), field = forearm(identity, false);
      seen.add(field.long ? 'long' : field.layer);
      // Gloves against the cold and bands end above the wrist.
      if (field.long || field.layer !== 'none') expect(field.share, `seed ${seed}`).toBe(1);
      else expect(field.share, `seed ${seed}`).toBeLessThan(0.3);
      expect(forearm(identity, true).share).toBe(1);
    }
    expect(seen.size).toBeGreaterThan(2);
  });
  it('gives a squad different heads', () => {
    const heads = new Set(Array.from({ length: 22 }, (_, i) => { const { face, hair } = createPlayerLook(createPlayerVisualIdentity(`squad-${i}`)); return `${hair.style}|${hair.beard}|${face.shape}|${face.nose}|${face.eyes}`; }));
    expect(heads.size).toBe(22);
    expect(new Set(Array.from({ length: 80 }, (_, i) => castPlayer(createPlayerVisualIdentity(`squad-${i}`)).face)).size).toBeGreaterThan(8);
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
          if (y > 0.9 || y < 0.16 || x > 0.21) continue;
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
