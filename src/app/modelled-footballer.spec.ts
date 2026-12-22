import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { ArcadeMatch } from './core/services/arcade-match';
import { createPracticeTeams } from './core/football/practice';
import { createClubVisualIdentity, createPlayerVisualIdentity } from './core/visual-identity';
import { sanitizeGraphicsPrefs } from './core/graphics-prefs';
import { PlayerActionState, PlayerRuntimeSnapshot } from './models/match.model';
import { checkPose, checkWeights } from './features/match/animation/rig-check';
import { FigureAssets, installFigureAssets, parseFigureAssets } from './features/match/footballer/figure-assets';
import { createMatchFootballer, createModelledFootballer } from './features/match/footballer/modelled-footballer';
import { figureDetail } from './features/match/player-traces';
import { createProceduralFootballer, poseFootballer, ProceduralFootballer } from './features/match/three-player.factory';

const file = (name: string): ArrayBuffer => new Uint8Array(readFileSync(`public/assets/figures/footballer-${name}.glb`)).buffer;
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
  beforeAll(async () => { assets = await parseFigureAssets({ near: file('near'), medium: file('game'), far: file('far') }); });
  afterEach(() => installFigureAssets(null));

  it('ships three detail levels within their budget on one skeleton', () => {
    expect(assets.bones).toHaveLength(33);
    expect(assets.levels.near.index.count / 3).toBeLessThanOrEqual(25_000);
    expect(assets.levels.medium.index.count / 3).toBeLessThanOrEqual(9_100);
    expect(assets.levels.far.index.count / 3).toBeLessThanOrEqual(3_500);
    for (const detail of ['near', 'medium', 'far'] as const) {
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
      const foot = model.joints.rightFoot.getWorldPosition(new THREE.Vector3());
      expect(foot.distanceTo(new THREE.Vector3(0, 0.11, 0.25))).toBeLessThan(0.02);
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

  it('does not tear in the widest poses, whatever the build', () => {
    const actions: PlayerActionState[] = ['sprint', 'shot', 'slide', 'celebrate', 'bicycle-kick', 'flying-header'];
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

  it('shares the shape between players and leaves it intact when one of them goes', () => {
    const one = figure('one'), two = figure('two');
    const shape = two.mesh.geometry.getAttribute('position');
    expect(one.mesh.geometry.getAttribute('position')).toBe(shape);
    expect(one.mesh.geometry.getAttribute('color')).not.toBe(two.mesh.geometry.getAttribute('color'));
    const lost: string[] = [], geometry = one.mesh.geometry;
    geometry.addEventListener('dispose', () => lost.push(...Object.keys(geometry.attributes)));
    one.destroy();
    expect(lost.sort()).toEqual(['color', 'kitB', 'printUv']);
    expect(two.mesh.geometry.getAttribute('position')).toBe(shape);
    two.destroy();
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
    expect(figureDetail('medium', 200, true, true)).toBe('near');
    expect(figureDetail('near', 200, false, true)).toBe('medium');
    expect(figureDetail('medium', 30, true, true)).toBe('far');
    expect(sanitizeGraphicsPrefs({ figures: 'classic' }).figures).toBe('classic');
    expect('figures' in sanitizeGraphicsPrefs({ figures: 'other' })).toBe(false);
  });
});
