import * as THREE from 'three';
import { createPracticeTeams } from './core/football/practice';
import { createPlayerLook } from './core/player-appearance';
import { ArcadeMatch } from './core/services/arcade-match';
import { createPlayerVisualIdentity, mixHex } from './core/visual-identity';
import { createProceduralFootballer, poseFootballer, ProceduralFootballer } from './features/match/three-player.factory';
import { PlayerLook } from './models/visual.model';

const { home, away } = createPracticeTeams();
const state = new ArcadeMatch(home, away, home.id).snapshot().players[0];
const kit = {
  ...home.visuals.kits.home, sleeve: 'raglan' as const,
  shirt: '#25c1a1', secondary: '#ee8bc1', shorts: '#4451a8', trim: '#fc8b51',
};

type Graph = Map<string, Set<string>>;

function connect(graph: Graph, from: string, to: string): void {
  if (!graph.has(from)) graph.set(from, new Set());
  if (!graph.has(to)) graph.set(to, new Set());
  graph.get(from)!.add(to);
  graph.get(to)!.add(from);
}

function countComponents(graph: Graph): number {
  const remaining = new Set(graph.keys());
  let count = 0;
  for (const start of remaining) {
    count++;
    const pending = [start];
    remaining.delete(start);
    while (pending.length) {
      for (const next of graph.get(pending.pop()!)!) {
        if (remaining.delete(next)) pending.push(next);
      }
    }
  }
  return count;
}

function checkGarment(model: ProceduralFootballer): number[][] {
  const geometry = model.mesh.geometry, triangles = geometry.getIndex()!;
  const position = geometry.getAttribute('position'), color = geometry.getAttribute('color');
  const skinIndex = geometry.getAttribute('skinIndex');
  const legBones = new Set(model.mesh.skeleton.bones.flatMap((bone, i) => /Thigh$|Shin$/.test(bone.name) ? [i] : []));
  const liner = mixHex(kit.shorts, kit.trim, 0.17);
  const paint = new THREE.Color();
  const vertices = new Map<string, Set<number>>();
  const edges = new Map<string, { from: string; to: string; count: number; winding: number }>();
  const cloth: Graph = new Map(), openings: Graph = new Map();
  const classify = (i: number) => '#' + paint.setRGB(color.getX(i), color.getY(i), color.getZ(i)).getHexString();
  const keyOf = (i: number) => [position.getX(i), position.getY(i), position.getZ(i)].map(n => Math.round(n * 1e6)).join(',');

  for (let i = 0; i < triangles.count; i += 3) {
    const face = [triangles.getX(i), triangles.getX(i + 1), triangles.getX(i + 2)];
    const shade = classify(face[0]);
    const collar = shade === kit.trim && face.every(v => Math.abs(position.getX(v)) < 0.1
      && position.getY(v) > model.hipHeight + 0.44 * model.recipe.height / 1.82);
    const waistband = shade === kit.trim && face.every(v => position.getY(v) > model.hipHeight + 0.045 && position.getY(v) < model.hipHeight + 0.095);
    const visibleLeg = (shade === model.recipe.skin || shade === liner) && face.every(v => legBones.has(skinIndex.getX(v)));
    if (shade !== kit.shirt && shade !== kit.secondary && shade !== kit.shorts && !collar && !waistband && !visibleLeg) continue;

    const keys = face.map(keyOf);
    face.forEach((vertex, corner) => {
      const from = keys[corner], to = keys[(corner + 1) % 3];
      if (!vertices.has(from)) vertices.set(from, new Set());
      vertices.get(from)!.add(vertex);
      connect(cloth, from, to);
      const key = from < to ? from + '/' + to : to + '/' + from;
      const edge = edges.get(key) ?? { from, to, count: 0, winding: 0 };
      edge.count++;
      edge.winding += from < to ? 1 : -1;
      edges.set(key, edge);
    });
  }
  for (const edge of edges.values()) {
    if (edge.count === 1) connect(openings, edge.from, edge.to);
    else {
      expect(edge.count).toBe(2);
      expect(edge.winding).toBe(0);
    }
  }
  expect(countComponents(cloth)).toBe(1);
  expect([...openings.values()].every(neighbors => neighbors.size === 2)).toBe(true);
  // Neck, both cuffs and the two sock openings. The waist and shorts hems are stitched all the way around.
  expect(countComponents(openings)).toBe(5);
  return [...vertices.values()].filter(copies => copies.size > 1).map(copies => [...copies]);
}

describe('Player kit seams', () => {
  it.each([
    [169, 'lean', 'slim', 'crew', 'tucked', false], [169, 'lean', 'slim', 'v', 'loose', true],
    [181, 'balanced', 'average', 'v', 'tucked', true], [181, 'compact', 'strong', 'polo', 'loose', false],
    [193, 'powerful', 'strong', 'crew', 'tucked', false], [193, 'powerful', 'strong', 'v', 'loose', true],
  ] as const)('keeps the kit connected at %i cm with a %s frame (%s, %s, %s shirt, compression: %s)', (heightCm, frame, bodyBuild, collar, shirt, underShorts) => {
    const identity = { ...createPlayerVisualIdentity('kit-seams'), bodyBuild };
    const base = createPlayerLook(identity);
    const look: PlayerLook = { ...base, body: { heightCm, frame }, gear: { ...base.gear, shirt, longSleeves: false, underShorts } };
    const model = createProceduralFootballer(identity, { ...kit, collar }, 9, false, true, false, '', look);
    const first = new THREE.Vector3(), copy = new THREE.Vector3();
    for (const detail of ['near', 'medium', 'far'] as const) {
      model.setDetail(detail);
      const seams = checkGarment(model);
      expect(seams.length).toBeGreaterThanOrEqual(32);
      const geometry = model.mesh.geometry;
      const positions = geometry.getAttribute('position'), bones = geometry.getAttribute('skinIndex');
      const weights = geometry.getAttribute('skinWeight');
      const hemY = model.hipHeight - 0.54 * model.thighLength;
      const hem = seams.filter(([vertex]) => Math.abs(positions.getY(vertex) - hemY) < 1e-6);
      expect(hem).toHaveLength(detail === 'near' ? 20 : 16);
      const liningY = model.hipHeight - 0.66 * model.thighLength;
      const lining = seams.filter(([vertex]) => Math.abs(positions.getY(vertex) - liningY) < 1e-6);
      expect(lining).toHaveLength(underShorts ? hem.length : 0);
      const waistY = model.hipHeight + (shirt === 'tucked' ? 0.081 : -0.029) * model.recipe.height / 1.82;
      const waist = seams.filter(([vertex]) => Math.abs(positions.getY(vertex) - waistY) < 1e-6);
      expect(waist).toHaveLength(detail === 'near' ? 12 : 8);
      for (const copy of waist.flat()) {
        expect(model.mesh.skeleton.bones[bones.getX(copy)].name).toBe('hips');
        if (weights.getY(copy) > 0) expect(model.mesh.skeleton.bones[bones.getY(copy)].name).toBe('spine');
      }
      for (const action of ['sprint', 'shot', 'slide', 'bicycle-kick', 'flying-header', 'keeper-catch', 'keeper-dive'] as const) {
        model.goalkeeper = action.startsWith('keeper-');
        for (const elapsed of [6, 14, 22]) {
          const frame = { ...state, action, actionStartedTick: 80, animationDistance: elapsed / 10, vx: 0, vy: 6, facingX: 0, facingY: 1 };
          poseFootballer(model, frame, 80 + elapsed, 1, true);
          poseFootballer(model, frame, 80 + elapsed, 3, true);
          model.mesh.updateMatrixWorld(true);
          model.mesh.skeleton.update();
          let gap = 0;
          for (const [vertex, ...duplicates] of seams) {
            model.mesh.getVertexPosition(vertex, first);
            for (const duplicate of duplicates) {
              model.mesh.getVertexPosition(duplicate, copy);
              gap = Math.max(gap, first.distanceTo(copy));
            }
          }
          expect(gap, `${detail}, ${action} at tick ${elapsed}`).toBeLessThan(1e-5);
        }
      }
    }
    model.destroy();
  });
});
