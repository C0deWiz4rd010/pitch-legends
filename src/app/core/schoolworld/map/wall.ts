import type { Box, Pt } from './shapes';
import type { BothWords, PitchGround, PlaceKind, SheetScale } from './sheet';

/**
 * A school wall map as data: what lies where, how it is called and where something may still be pinned. The painter in
 * features/story/map prints it, the page lays ways, pennants and slips over it. Units of the sheet: 3000 x 2000, y points down.
 */
export const WALL_W = 3000, WALL_H = 2000;
/** Width of the printed margin with the ruler. */
export const WALL_FRAME = 62;

/** What kind of country a world lies in. All four maps of a world agree on it. */
export type LandKind = 'harbour' | 'river' | 'mountain' | 'mine' | 'lakes' | 'islands' | 'mills' | 'hilltown' | 'border';
export const LAND_KINDS: readonly LandKind[] = ['harbour', 'river', 'mountain', 'mine', 'lakes', 'islands', 'mills', 'hilltown', 'border'];

/** One geometry, printed for the distance it is read from: in the room, close up with the small jokes, on the phone with few large names. */
export type PrintMode = 'room' | 'near' | 'phone';
export const PRINT_MODES: readonly PrintMode[] = ['room', 'near', 'phone'];

export type Paint = 'red' | 'ochre' | 'slate' | 'cream' | 'stone' | 'green' | 'rose' | 'white' | 'brick' | 'wood' | 'blue' | 'coal' | 'rock';

export interface WallHouse {
  /** Street front from a to b, as seen from the yard; the footprint goes on clockwise. */
  a: Pt;
  b: Pt;
  deep: number;
  high: number;
  rise: number;
  wall: Paint;
  roof: Paint;
  /** The gable looks at the street; `step` lets it climb in steps. */
  gable?: boolean;
  step?: boolean;
  hip?: number;
  every?: number;
  floor?: number;
  flat?: boolean;
  /** Lowest edge: what is lower on the sheet stands in front. */
  y: number;
  seed: number;
}

/** A drawing with its foot on x/y. What the numbers mean is the business of the sign (see features/story/map/signs). */
export interface WallSign { sign: string; x: number; y: number; size: number; turn?: number; flip?: boolean; paint?: Paint; color?: string; more?: number; seed: number; afloat?: boolean }

export type PatchLook = 'tint' | 'block' | 'field' | 'park' | 'plaza' | 'gravel' | 'sand' | 'pond' | 'wood' | 'meadow' | 'snow' | 'state';
export interface WallPatch { look: PatchLook; ring: Pt[]; color: string; /** Direction and distance of the strokes, if any. */ turn?: number; gap?: number; stroke?: string; tufts?: number; edge?: number; seed: number }

export type ShoreLook = 'quay' | 'beach' | 'cliff' | 'reed' | 'dyke' | 'bank';
export interface WallShore { look: ShoreLook; line: Pt[]; seed: number }

export interface WallRoad { line: Pt[]; wide: number; /** A stream that grows: its width at every point. */ grow?: number[]; look: 'main' | 'road' | 'lane' | 'path' | 'limit' | 'rail' | 'tram' | 'ferry' | 'border' | 'motorway' | 'cable' | 'stream' }
export interface WallBridge { line: Pt[]; wide: number; look: 'arch' | 'stone' | 'wood' | 'rail' }

export type NameLook = 'quarter' | 'water' | 'mark' | 'note' | 'town' | 'city' | 'range' | 'state';
export interface WallName {
  text: BothWords;
  look: NameLook;
  /** Middle of the line the letters stand on. */
  x: number;
  y: number;
  size: number;
  turn?: number;
  on: 'land' | 'water';
  /** Free of everything else, in both languages. */
  box: Box;
  /** A name that follows its river: the line its letters stand around, from left to right, and the small boxes they fill. */
  path?: Pt[];
  boxes?: Box[];
  prints: readonly PrintMode[];
}
/** What a name really covers: a name that runs along a river leaves the corners of its box free. */
export const nameBoxes = (n: Pick<WallName, 'box' | 'boxes'>): readonly Box[] => n.boxes ?? [n.box];

export interface WallPlace {
  id: string;
  kind: PlaceKind;
  name: BothWords;
  /** What everybody calls a school: for the phone and other narrow slips. */
  call?: BothWords;
  /** Where a pin goes in: its first door. */
  x: number;
  y: number;
  /** Everything that belongs to the place. Nothing may cover it. */
  box: Box;
  pitch?: Box;
  ground?: PitchGround;
  /** Free spot for a pennant: its rod hangs at the upper edge. */
  pennant?: Box;
  /** The drawing that stands there, its foot and the colour of its flag. */
  sign: string;
  foot: Pt;
  /** Size of the drawing, 1 on the district map. */
  size?: number;
  color?: string;
  /** Why it stands here. */
  reason?: BothWords;
  km?: number;
  /** Its doors, at most one on every side: the lane from the edge of the pitch or the steps of the house out to the street, and where it meets the net of ways. */
  gates: { edge: number; at: number; lane: Pt[] }[];
}

/** Crossings and the roads between them. Ways of the story run along it, see `waysFrom`. */
export interface WallNet { nodes: Pt[]; edges: { a: number; b: number; line: Pt[] }[] }

export interface WallTitle { box: Box; name: BothWords; sheet: BothWords; dry: BothWords; /** Length of the ruler in sheet units and what it stands for. */ ruler: { long: number; text: BothWords } }

export interface WallMap {
  scale: SheetScale;
  word: string;
  seed: number;
  land: LandKind;
  title: WallTitle;
  /** Middle of the compass rose. */
  rose: { x: number; y: number; r: number };
  /** What the phone shows first, from x to x in full height: own school, nearest school and the way between them. See `phoneView` for any other game. */
  phone: [number, number];
  /** Land, as rings that are filled even-odd. */
  coast: Pt[][];
  shores: WallShore[];
  patches: WallPatch[];
  roads: WallRoad[];
  bridges: WallBridge[];
  houses: WallHouse[];
  signs: WallSign[];
  names: WallName[];
  places: WallPlace[];
  net: WallNet;
  /** What story things must not lie on besides places and names: title, rose, landmark. */
  kept: Box[];
  /** Where remarks may be printed; which ones depends on year and season, see `remarksFor`. */
  margins: WallMargin[];
}
/** A free spot for a remark: middle of its line, size of the letters and the width it may take. */
export interface WallMargin { x: number; y: number; size: number; wide: number; on: 'land' | 'water'; about: RemarkTag; prints: readonly PrintMode[] }
export type RemarkTag = 'sea' | 'lake' | 'shore' | 'field' | 'wood' | 'town' | 'height' | 'works' | 'road';
