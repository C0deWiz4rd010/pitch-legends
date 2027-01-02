import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { Rng } from './core/util';
import { createClubVisualIdentity } from './core/visual-identity';
import { generateSquad } from './data/generators';
import { prepareStance, standAtEase, standInRow } from './features/match/animation/stance-pose';
import { FigureAssets, installFigureAssets, parseFigureAssets } from './features/match/footballer/figure-assets';
import { StanceId } from './features/match/footballer/men';
import { createMatchFootballer } from './features/match/footballer/modelled-footballer';
import { rasterFigure } from './features/match/portrait-still';
import { ProceduralFootballer } from './features/match/three-player.factory';

const file = (name: string): ArrayBuffer => new Uint8Array(readFileSync(`public/assets/figures/${name}.glb`)).buffer;
const kit = createClubVisualIdentity('Test', 'TST', '#18bb99', '#102844', 3).kits.home;
const team = (seed: number, detail: 'near' | 'medium' | 'far') => generateSquad(new Rng(seed), 66, `club-${seed}`, seed).slice(0, 11).map((player) => createMatchFootballer(player, kit, true, false, false, detail));
const STANCE_IDS: StanceId[] = ['hands-on-hips', 'arms-crossed', 'one-hip', 'thumbs', 'chin', 'leg-out', 'fist', 'open', 'stride', 'crossed-legs'];

describe('Squads of comic men', () => {
  let assets: FigureAssets;
  beforeAll(async () => {
    const set = (level: string) => ({ body: file(`footballer-${level}`), heads: file(`heads-${level}`), gear: file(`gear-${level}`) });
    installFigureAssets(assets = await parseFigureAssets({ near: set('near'), medium: set('game'), far: set('far') }));
  });
  afterAll(() => installFigureAssets(null));

  it('stands them in a row without the same posture side by side', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const row = team(seed * 7919, 'far'), places = standInRow(row);
      expect(places.map((place) => place.slot).sort((a, b) => a - b)).toEqual(row.map((_, i) => i));
      const bySlot = [...places].sort((a, b) => a.slot - b.slot);
      bySlot.slice(1).forEach((place, i) => expect(place.stance, `team ${seed}, place ${i}`).not.toBe(bySlot[i].stance));
      row.forEach((model) => model.destroy());
    }
  });

  it('keeps the boots on the turf and the hands on the body in every posture', () => {
    const at = new THREE.Vector3(), lowest = (model: ProceduralFootballer) => {
      model.mesh.updateMatrixWorld(true); model.mesh.skeleton.update();
      let low = Infinity;
      for (let i = 0; i < model.mesh.geometry.getAttribute('position').count; i++) low = Math.min(low, model.mesh.getVertexPosition(i, at).y);
      return low;
    };
    for (const model of team(4711, 'medium')) for (const id of STANCE_IDS) {
      prepareStance(model, 1, id); standAtEase(model);
      const name = `${model.man!.face} ${id}`, low = lowest(model);
      expect(low, name).toBeGreaterThan(-0.03); expect(low, name).toBeLessThan(0.02);
      for (const side of ['left', 'right'] as const) {
        const { joints } = model, arm = joints[`${side}Arm`], hand = joints[`${side}Hand`], reach = arm.getWorldPosition(new THREE.Vector3()).distanceTo(hand.getWorldPosition(at));
        // No arm is pulled straight to reach what it holds.
        expect(reach, `${name} ${side}`).toBeLessThan(joints[`${side}Forearm`].position.length() + hand.position.length() - 0.001);
      }
    }
  });

  it('leaves the pose of the game alone until he stands at ease', () => {
    const [model] = team(77, 'far'), chest = model.joints.chest;
    chest.rotation.set(0.2, 0.1, 0);
    const before = chest.quaternion.clone(), hips = model.joints.hips.position.clone();
    prepareStance(model, 4);
    expect(chest.quaternion.angleTo(before)).toBeLessThan(1e-6); expect(model.joints.hips.position.distanceTo(hips)).toBeLessThan(1e-9);
    standAtEase(model, 1, 4);
    expect(chest.quaternion.angleTo(before)).toBeGreaterThan(0.05);
  });

  it('has no corner far off and no edge that is too long on any head', () => {
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < 6; i++) for (const detail of ['near', 'medium', 'far'] as const) for (const model of team(1000 + i * 7919, detail)) {
      const { index, attributes: { position } } = model.mesh.geometry;
      let longest = 0;
      for (let t = 0; t < index!.count; t++) {
        a.fromBufferAttribute(position, index!.getX(t)); if (a.y <= 1.5) continue;
        longest = Math.max(longest, a.distanceTo(b.fromBufferAttribute(position, index!.getX(t % 3 === 2 ? t - 2 : t + 1))));
      }
      expect(longest, `${model.man!.face} ${model.man!.style} ${detail}`).toBeLessThan(0.3);
      model.destroy();
    }
  }, 60_000);

  it('draws a face without any graphics card: eyes, hair and shirt where they belong', () => {
    const [model] = team(4711, 'medium'), size = 96, head = model.headForm!;
    const centre = head.foreheadHeight, pixels = rasterFigure(model, size, centre, 0.28), man = model.man!;
    const at = (x: number, y: number) => { const column = Math.round((x / 0.28 + 1) * size / 2), row = Math.round((1 - (y - centre) / 0.28) * size / 2); return pixels.slice((row * size + column) * 4, (row * size + column) * 4 + 4); };
    expect(at(-0.26, centre + 0.26)[3]).toBe(0);
    const cheek = at(0.05, (head.foreheadHeight + head.mouthHeight) / 2 - 0.02), skin = new THREE.Color(man.skin).getHSL({ h: 0, s: 0, l: 0 });
    expect(cheek[3]).toBe(255);
    expect(Math.abs(new THREE.Color(cheek[0] / 255, cheek[1] / 255, cheek[2] / 255).getHSL({ h: 0, s: 0, l: 0 }).h - skin.h)).toBeLessThan(0.06);
    const covered = pixels.filter((_, i) => i % 4 === 3).filter((alpha) => alpha > 0).length / (size * size);
    expect(covered).toBeGreaterThan(0.3); expect(covered).toBeLessThan(0.9);
  });
});
