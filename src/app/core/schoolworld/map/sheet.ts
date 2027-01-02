import { Box, Pt } from './shapes';

/** The four maps on the rail, from the streets around the school to the whole country. */
export type SheetScale = 'district' | 'city' | 'region' | 'country';
export const SHEET_SCALES: readonly SheetScale[] = ['district', 'city', 'region', 'country'];

export const SHEET_WIDTH = 3600;
export const SHEET_HEIGHT = 2400;
/** Paper around the printed map: left, top, right, bottom. */
export const SHEET_MARGIN: Box = [96, 92, 96, 138];
export const MAP_BOX: Box = [SHEET_MARGIN[0], SHEET_MARGIN[1], SHEET_WIDTH - SHEET_MARGIN[2], SHEET_HEIGHT - SHEET_MARGIN[3]];

export type Season = 'autumn' | 'winter' | 'spring' | 'summer';
export interface BothWords { de: string; en: string }

export type AreaLook =
  | 'land' | 'water' | 'basin' | 'block' | 'yard' | 'grass' | 'park' | 'plaza' | 'gravel' | 'cinder' | 'turf' | 'meadow' | 'asphalt' | 'sand' | 'mud'
  | 'field-a' | 'field-b' | 'field-c' | 'field-d' | 'garden' | 'forest' | 'town' | 'rail' | 'hill' | 'tint-a' | 'tint-b' | 'tint-c' | 'tint-d' | 'tint-e' | 'snow';

/** Flat print under everything that stands. Rings are filled even-odd, so an island in a lake is the second ring. */
export interface Area {
  look: AreaLook;
  rings: Pt[][];
  box: Box;
  /** Ink outline; 0 or missing means none. */
  edge?: number;
}

export type LineLook =
  | 'quay' | 'coast' | 'shore' | 'depth' | 'river' | 'brook' | 'street' | 'lane' | 'path' | 'road' | 'highway' | 'rail' | 'tram' | 'ferry' | 'hedge' | 'fence'
  | 'bridge' | 'pitch' | 'wire' | 'border' | 'furrow' | 'track' | 'contour';

export interface Line {
  look: LineLook;
  line: Pt[];
  width: number;
  box: Box;
}

/** Something that stands on the ground and hides what is behind it. Sorted by `y`, the line where it touches the ground. */
export interface Thing {
  look: 'house' | 'sprite' | 'tower' | 'crane' | 'mast' | 'net' | 'tank' | 'hill' | 'mountain' | 'wash';
  x: number;
  y: number;
  box: Box;
  seed: number;
  /** House: the footprint, clockwise, with the street side first. */
  ring?: Pt[];
  high?: number;
  roof?: 'gable' | 'hip' | 'flat' | 'saw' | 'lean';
  rise?: number;
  /** Colour number of roof and wall in the painter's lists. */
  tint?: number;
  wall?: number;
  /** Sprite: which drawing, how large. */
  sprite?: string;
  size?: number;
  angle?: number;
}

export type LetterLook = 'quarter' | 'water' | 'street' | 'place' | 'note' | 'town' | 'capital' | 'range' | 'state';

export interface Letter {
  text: BothWords;
  look: LetterLook;
  size: number;
  /** The line the letters stand on; it is long enough for both languages. */
  line: Pt[];
  box: Box;
}

export type PlaceKind =
  | 'home' | 'school' | 'pitch' | 'cage' | 'hall' | 'harbour' | 'market' | 'gardens' | 'kiosk' | 'library' | 'depot' | 'workshop' | 'park' | 'bakery' | 'station'
  | 'church' | 'office' | 'works' | 'towers' | 'district' | 'stadium' | 'town' | 'city' | 'lighthouse' | 'capital';

/** Somewhere the story can send you. */
export interface Place {
  id: string;
  kind: PlaceKind;
  name: BothWords;
  x: number;
  y: number;
  /** Ground of a school's pitch. */
  ground?: PitchGround;
  ring?: Pt[];
  /** How one travels there from home, along roads and tracks. */
  way?: Pt[];
}

export type PitchGround = 'cinder' | 'grass' | 'turf' | 'asphalt' | 'sand' | 'mud';

/** A line something travels along in the living layer. */
export interface Route {
  look: 'tram' | 'train' | 'ferry' | 'road';
  line: Pt[];
}

export interface Sheet {
  scale: SheetScale;
  seed: number;
  number: number;
  title: BothWords;
  subtitle: BothWords;
  areas: Area[];
  lines: Line[];
  things: Thing[];
  letters: Letter[];
  places: Place[];
  routes: Route[];
  /** Chimneys that smoke. */
  smoke: Pt[];
  /** Where the legend and the title lie, kept free of anything that matters. */
  cartouche: Box;
  legend: Box;
  /** Everything a footprint or a road must not touch is water here. */
  isWater: (x: number, y: number) => boolean;
  /** The ways between places, as the crow does not fly. */
  km: (a: Pt, b: Pt) => number;
}
