import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createPlayerStyle, PlayerStyle, showsThighTape } from './core/player-style';
import { createClubVisualIdentity, createPlayerVisualIdentity, hash32 } from './core/visual-identity';
import { FigureAssets, installFigureAssets, parseFigureAssets } from './features/match/footballer/figure-assets';
import { createCoachFigure, createModelledFootballer } from './features/match/footballer/modelled-footballer';
import { newSkinMarks, setSkinMarks } from './features/match/footballer/skin-marks';
import { createSurfacePixels, SURFACE_SIZE, TATTOO_MOTIFS } from './features/match/footballer/surface-texture';
import { acquirePrint, createCompactFootballerMaterial, createFootballerMaterial, PrintCell, printCellsInUse, Surface } from './features/match/player-material';
import { figureDetail, figurePixels, fitDetail } from './features/match/player-traces';
import { createAppearanceRecipe, createProceduralFootballer, FootballerDetail } from './features/match/three-player.factory';

const kit = createClubVisualIdentity('Test', 'TST', '#18bb99', '#102844', 3).kits.home;
const file = (name: string): ArrayBuffer => new Uint8Array(readFileSync(`public/assets/figures/${name}.glb`)).buffer;
const DETAILS = ['near', 'medium', 'far'] as const;

/** jsdom draws nothing: a context that accepts every call is enough to hand out cells. */
function stubCanvas() {
  const context = new Proxy({}, { get: () => () => undefined, set: () => true });
  return vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
}

describe('Shirt prints', () => {
  afterEach(() => vi.restoreAllMocks());

  it('hands out 64 cells, reports the first shirt without one and only that, and survives a second release', () => {
    stubCanvas();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const cells: PrintCell[] = [];
    for (let i = 0; i < 64; i++) cells.push(acquirePrint(kit, i, `Player ${i}`)!);
    expect(cells.every(Boolean)).toBe(true);
    expect(new Set(cells.map((cell) => cell.uv.join())).size).toBe(64);
    expect(printCellsInUse()).toBe(64);
    expect(warn).not.toHaveBeenCalled();
    expect(acquirePrint(kit, 9, 'Late')).toBeNull();
    expect(acquirePrint(kit, 9, 'Later')).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('64 of 64');
    cells[5].release();
    const next = acquirePrint(kit, 9, 'Next')!;
    expect(next.uv).toEqual(cells[5].uv);
    // The old owner releases once more: the cell belongs to somebody else by now.
    cells[5].release();
    expect(printCellsInUse()).toBe(64);
    next.release();
    cells.forEach((cell) => cell.release());
    expect(printCellsInUse()).toBe(0);
  });
});

describe('Level of detail by true size', () => {
  it('measures device pixels from distance, lens, picture height and pixel ratio', () => {
    // At this distance the picture is exactly as high as the figure.
    const distance = 1.8 / (2 * Math.tan(20 * Math.PI / 180));
    expect(figurePixels(1.8, distance, 40, 900, 1)).toBeCloseTo(900, 6);
    expect(figurePixels(1.8, distance * 2, 40, 900, 1)).toBeCloseTo(450, 6);
    expect(figurePixels(1.8, distance, 40, 900, 1.75 * 0.8)).toBeCloseTo(1260, 6);
    expect(Number.isFinite(figurePixels(1.8, 0, 40, 900, 1))).toBe(true);
  });

  it('keeps the middle level in the match camera at pixel ratio 1', () => {
    // Measured heights of the figures at 1600x900, from the far line to the nearest man: 39 to 129 pixels.
    for (const pixels of [39, 74, 104, 129, 200]) expect(figureDetail('medium', pixels, true, true)).toBe('medium');
    // Integrated graphics draw at three quarters of that.
    for (const pixels of [39, 74, 104]) expect(figureDetail('medium', pixels * 0.75, true, true)).toBe('medium');
    // The same men on a dense screen: only the closest get the full figure.
    expect(figureDetail('medium', 74 * 1.75, true, true)).toBe('medium');
    expect(figureDetail('medium', 140 * 1.75, true, true)).toBe('near');
  });

  it('holds a level for a moment, but follows a cut of the camera at once', () => {
    expect(figureDetail('medium', 245, true, true, 0.1)).toBe('medium');
    expect(figureDetail('medium', 245, true, true, 0.35)).toBe('near');
    expect(figureDetail('near', 200, true, true, 0.1)).toBe('near');
    expect(figureDetail('near', 200, true, true, 0.35)).toBe('medium');
    expect(figureDetail('medium', 540, true, true, 0)).toBe('near');
    expect(figureDetail('near', 60, true, true, 0)).toBe('medium');
    expect(figureDetail('near', 15, true, true, 0)).toBe('far');
    // The profile takes the full figure away without waiting.
    expect(figureDetail('near', 260, false, true, 0)).toBe('medium');
  });

  it('does not flicker when the size trembles around a threshold', () => {
    let detail: FootballerDetail = 'medium', switches = 0;
    const figure = { get detail() { return detail; }, setDetail(level: FootballerDetail) { detail = level; switches++; }, finishPose: () => undefined };
    for (let frame = 0; frame < 600; frame++) fitDetail(figure, 222 + 40 * Math.sin(frame * 2.1), true, frame / 60);
    expect(switches).toBeLessThanOrEqual(10 / 0.3 + 1);
    switches = 0;
    for (let frame = 600; frame < 1200; frame++) fitDetail(figure, 222 + 15 * Math.sin(frame * 2.1), true, frame / 60);
    expect(switches).toBeLessThanOrEqual(1);
  });
});

describe('Surface texture', () => {
  const pixels = createSurfacePixels(), at = (x: number, y: number, channel: number) => pixels[((y & 255) * SURFACE_SIZE + (x & 255)) * 4 + channel];

  it('is the same every time, neutral on average and without a seam', () => {
    expect(createSurfacePixels()).toEqual(pixels);
    for (let channel = 0; channel < 3; channel++) {
      let sum = 0, inner = 0, edge = 0;
      for (let y = 0; y < SURFACE_SIZE; y++) for (let x = 0; x < SURFACE_SIZE; x++) {
        sum += at(x, y, channel);
        const step = Math.abs(at(x + 1, y, channel) - at(x, y, channel)) + Math.abs(at(y, x + 1, channel) - at(y, x, channel));
        if (x === SURFACE_SIZE - 1) edge += step / SURFACE_SIZE; else inner += step / SURFACE_SIZE / (SURFACE_SIZE - 1);
      }
      expect(sum / SURFACE_SIZE / SURFACE_SIZE, `mean ${channel}`).toBeGreaterThan(122);
      expect(sum / SURFACE_SIZE / SURFACE_SIZE, `mean ${channel}`).toBeLessThan(133);
      expect(inner, `contrast ${channel}`).toBeGreaterThan(4);
      // A border that did not tile would jump far more than the pattern itself does; the knit has its groove there.
      expect(edge, `seam ${channel}`).toBeLessThan(inner * 2.6);
    }
  });

  it('has a drawing of its own in every tattoo cell, clear of its neighbours', () => {
    const drawings = TATTOO_MOTIFS.map((_, cell) => {
      let ink = 0, text = '';
      for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) {
        const value = at(cell * 64 + x, y, 3);
        ink += value / 255; text += value > 127 ? '#' : '.';
        if (x === 0 || x === 63 || y < 2 || y > 125) expect(value, `${TATTOO_MOTIFS[cell]} ${x} ${y}`).toBe(0);
      }
      expect(ink / 8192, TATTOO_MOTIFS[cell]).toBeGreaterThan(0.05);
      expect(ink / 8192, TATTOO_MOTIFS[cell]).toBeLessThan(0.4);
      return text;
    });
    expect(new Set(drawings).size).toBe(TATTOO_MOTIFS.length);
  });
});

describe('Marks on the skin', () => {
  const KEYS = ['frame', 'shirt', 'baseLayer', 'socks', 'ankleTape', 'underShorts', 'wrist', 'gloves', 'snood', 'face', 'earring', 'thighTape', 'boots', 'accent'] as const;

  it('adds tattoos and scars without changing any trait a player had before', () => {
    const styles = Array.from({ length: 400 }, (_, i) => { const style = createPlayerStyle(createPlayerVisualIdentity(`pinned-${i}`)); return KEYS.map((key) => style[key]).join('|'); });
    // Taken from the state before step O.
    expect(hash32(styles.join('\n'))).toBe(4083512275);
  });

  it('keeps them rare: a tattoo on about one in six, a scar on about one in twelve', () => {
    const styles = Array.from({ length: 6000 }, (_, i) => createPlayerStyle(createPlayerVisualIdentity(`ink-${i}`)));
    const share = (test: (style: PlayerStyle) => boolean) => styles.filter(test).length / styles.length;
    expect(Math.abs(share((style) => style.tattoo !== 'none') - 1 / 6)).toBeLessThan(0.02);
    expect(Math.abs(share((style) => style.scar !== 'none') - 1 / 12)).toBeLessThan(0.015);
    expect(new Set(styles.map((style) => style.tattoo)).size).toBe(6);
    expect(new Set(styles.map((style) => style.scar)).size).toBe(4);
  });

  it('hides them under cloth and shows scars only from close up', () => {
    const marks = newSkinMarks(), bare = { armsCovered: false, trousers: false };
    const recipe = createAppearanceRecipe(createPlayerVisualIdentity('marks'));
    const look = (change: Partial<PlayerStyle>, cover = bare, detail: FootballerDetail = 'near') => {
      setSkinMarks(marks, { ...recipe, style: { ...recipe.style, socks: 'high', underShorts: false, thighTape: 'none', tattoo: 'none', scar: 'none', ...change } }, cover, detail, 'captain');
      return { tape: marks.tape.w, ink: marks.ink.x, scar: marks.scar.w };
    };
    expect(look({})).toEqual({ tape: 0, ink: 0, scar: 0 });
    expect(look({ thighTape: 'left' }).tape).toBe(1);
    expect(look({ thighTape: 'right' }, bare, 'far').tape).toBe(-1);
    expect(look({ thighTape: 'left', underShorts: true }).tape).toBe(0);
    expect(look({ thighTape: 'left', socks: 'over-knee' }).tape).toBe(0);
    expect(look({ thighTape: 'left' }, { ...bare, trousers: true }).tape).toBe(0);
    expect(['compass', 'branch', 'peaks', 'feather', 'band'].map((tattoo) => look({ tattoo: tattoo as PlayerStyle['tattoo'] }).ink)).toEqual([1, 2, 3, 4, 5]);
    expect(look({ tattoo: 'band' }, { ...bare, armsCovered: true }).ink).toBe(0);
    for (const scar of ['brow', 'cheek', 'knee'] as const) {
      expect(look({ scar }).scar).toBeGreaterThan(0);
      expect(look({ scar }, bare, 'medium').scar).toBe(0);
    }
    expect(look({ scar: 'knee', socks: 'over-knee' }).scar).toBe(0);
    expect(look({ scar: 'knee' }, { ...bare, trousers: true }).scar).toBe(0);
    expect(showsThighTape({ thighTape: 'left', underShorts: false, socks: 'low' })).toBe(true);
  });
});

describe('Surfaces of the modelled footballer', () => {
  let assets: FigureAssets;
  beforeAll(async () => {
    const set = (level: string) => ({ body: file(`footballer-${level}`), heads: file(`heads-${level}`), gear: file(`gear-${level}`) });
    assets = await parseFigureAssets({ near: set('near'), medium: set('game'), far: set('far') });
  });
  afterEach(() => vi.restoreAllMocks());

  it('ships less than 6 MB of model data', () => {
    let bytes = 0;
    for (const kind of ['footballer', 'heads', 'gear']) for (const level of ['near', 'game', 'far']) bytes += file(`${kind}-${level}`).byteLength;
    expect(bytes).toBeGreaterThan(1_000_000);
    expect(bytes).toBeLessThan(6_000_000);
  });

  it('fixes the close-up detail when the material is made and leaves it off for the figures of phones and software rendering', () => {
    const plain = createFootballerMaterial(), full = createFootballerMaterial(true);
    expect(plain.material.defines).not.toHaveProperty('FOOTBALLER_SURFACE');
    expect(full.material.defines).toHaveProperty('FOOTBALLER_SURFACE');
    expect(full.material.customProgramCacheKey()).not.toBe(plain.material.customProgramCacheKey());
    expect(createCompactFootballerMaterial().defines ?? {}).not.toHaveProperty('FOOTBALLER_SURFACE');
    const model = createModelledFootballer(assets, { identity: createPlayerVisualIdentity('surface'), kit, detail: 'medium' });
    const classic = createProceduralFootballer(createPlayerVisualIdentity('surface'), kit, 9);
    const material = model.mesh.material as THREE.MeshStandardMaterial, version = material.version;
    expect(material.defines).toHaveProperty('FOOTBALLER_SURFACE');
    expect((classic.mesh.material as THREE.MeshStandardMaterial).defines).not.toHaveProperty('FOOTBALLER_SURFACE');
    for (const detail of DETAILS) model.setDetail(detail);
    expect(material.version).toBe(version);
    model.destroy(); classic.destroy();
  });

  it('makes boots and keeper gloves of leather, but no ear stud, without a strip of skin between two kinds', () => {
    const studded = Array.from({ length: 200 }, (_, i) => createPlayerVisualIdentity(`stud-${i}`)).find((identity) => createPlayerStyle(identity).earring && !createPlayerStyle(identity).gloves)!;
    for (const identity of [createPlayerVisualIdentity('leather'), studded]) for (const goalkeeper of [false, true]) for (const detail of DETAILS) {
      const model = createModelledFootballer(assets, { identity, kit, detail, goalkeeper });
      const { geometry } = model.mesh, position = geometry.getAttribute('position'), kitA = geometry.getAttribute('kitA'), index = geometry.index!;
      let boots = 0, gloves = 0;
      for (let i = 0; i < position.count; i++) if (kitA.getW(i) === Surface.Leather) { if (position.getY(i) < 0.3) boots++; else { gloves++; expect(position.getY(i), detail).toBeLessThan(1.5); } }
      expect(boots, detail).toBeGreaterThan(20);
      expect(gloves > 20, detail).toBe(goalkeeper);
      for (let i = 0; i < index.count; i += 3) {
        const kinds = [0, 1, 2].map((k) => kitA.getW(index.getX(i + k)));
        if (kinds.includes(Surface.Leather)) expect(new Set(kinds).size, detail).toBe(1);
      }
      model.destroy();
    }
  });

  it('gives every corner of the shirt the cell of the print, and keeps the print off the sleeves', () => {
    stubCanvas();
    const before = printCellsInUse();
    for (let seed = 0; seed < 8; seed++) for (const detail of DETAILS) {
      const model = createModelledFootballer(assets, { identity: createPlayerVisualIdentity(`print-${seed}`), kit, kitNumber: 7, backName: 'PRINT', detail });
      const { geometry } = model.mesh, position = geometry.getAttribute('position'), kitA = geometry.getAttribute('kitA'), print = geometry.getAttribute('printUv'), index = geometry.index!;
      let printed = 0;
      for (let i = 0; i < index.count; i += 3) {
        const corners = [0, 1, 2].map((k) => index.getX(i + k)), cells = corners.map((corner) => print.getX(corner) >= 0);
        expect(new Set(cells).size, `seed ${seed}, ${detail}`).toBe(1);
        if (cells[0]) printed++;
      }
      expect(printed).toBeGreaterThan(50);
      // The shader prints up to |u| = 0.625 on the back; the sleeves (outside 0.2 m, below the shoulder) lie beyond that.
      for (let i = 0; i < position.count; i++) if (print.getX(i) >= 0 && Math.abs(position.getX(i)) > 0.2) expect(Math.abs(kitA.getX(i))).toBeGreaterThan(0.7);
      model.destroy();
    }
    expect(printCellsInUse()).toBe(before);
  });

  it('puts no tattoo on covered arms and no tape on the trousers of the coach', () => {
    const uniforms = (model: { mesh: THREE.Mesh }) => {
      const shader = { uniforms: {} as Record<string, { value: THREE.Vector4 }>, vertexShader: '', fragmentShader: '' };
      (model.mesh.material as THREE.MeshStandardMaterial).onBeforeCompile(shader as never, null as never);
      return shader.uniforms;
    };
    let inked = 0;
    for (let i = 0; i < 60; i++) {
      const identity = createPlayerVisualIdentity(`cover-${i}`);
      const field = createModelledFootballer(assets, { identity, kit, detail: 'far' }), { style, look } = field.recipe;
      const covered = look.gear.longSleeves || style.baseLayer !== 'none';
      expect(uniforms(field)['playerInk'].value.x > 0).toBe(style.tattoo !== 'none' && !covered);
      inked += +(uniforms(field)['playerInk'].value.x > 0);
      const keeper = createModelledFootballer(assets, { identity, kit, detail: 'far', goalkeeper: true });
      expect(uniforms(keeper)['playerInk'].value.x).toBe(0);
      field.destroy(); keeper.destroy();
    }
    expect(inked).toBeGreaterThan(2);
    installFigureAssets(assets);
    const taped = Array.from({ length: 200 }, (_, i) => createPlayerVisualIdentity(`taped-${i}`)).find((identity) => showsThighTape(createPlayerStyle(identity)))!;
    const player = createModelledFootballer(assets, { identity: taped, kit, detail: 'far' }), coach = createCoachFigure(taped, kit, true);
    expect(uniforms(player)['playerTape'].value.w).not.toBe(0);
    expect(uniforms(coach)['playerTape'].value.w).toBe(0);
    installFigureAssets(null);
    player.destroy(); coach.destroy();
  });
});
