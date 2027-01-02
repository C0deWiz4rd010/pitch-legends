import type { TouchLayout } from '../../core/controls/control-prefs';
import type { MinimapPlace } from '../../core/hud-prefs';

/** What the page tells the renderer about the match display. */
export interface HudViewOptions {
  scale: number;
  /** `null` picks the corner that suits the input. */
  minimap: MinimapPlace | null;
  safeColors: boolean;
  highContrast: boolean;
  /** Marker of the team-mate a pass would go to, and the scatter of a charged shot, on the grass. */
  passTarget: boolean;
  shotCone: boolean;
  /** Marks of the men the switch button takes next. */
  switchMarks: boolean;
  /** The panel of a drill already says what restart this is: no second sign over the men in the box. */
  named?: boolean;
  /** Paused or quick tactics open: nothing of the HUD is drawn. */
  quiet: boolean;
  /** Size and side of the thumb buttons. */
  thumbs?: Pick<TouchLayout, 'scale' | 'leftHanded' | 'lift'>;
}

export const DEFAULT_HUD_VIEW: HudViewOptions = { scale: 1, minimap: null, safeColors: false, highContrast: false, passTarget: true, shotCone: true, switchMarks: true, quiet: false };

/** CSS pixels of the picture, from its top left corner. */
export interface HudRect { x: number; y: number; w: number; h: number; }

export interface HudView {
  width: number;
  height: number;
  /** HUD canvas pixels per CSS pixel; places are rounded to whole canvas pixels so lines stay sharp. */
  pixelRatio: number;
  touch: boolean;
  /** Pitch width divided by pitch length. */
  mapAspect: number;
}

export interface HudLayout {
  /** Drawing unit: 1 at a 1000px wide picture and scale 1. */
  unit: number;
  /** Panel of the minimap; the pitch fills it up to `MAP_PADDING`. */
  map: HudRect | null;
  card: HudRect;
  restart: HudRect;
  /** Room kept free for the DOM caption (lower third). It hangs at the bottom edge of this area with a mouse, at the top edge on touch. */
  caption: HudRect;
  /** Baseline start of the replay label. */
  replay: { x: number; y: number };
}

/**
 * Distance of the caption from the bottom edge (mouse), clear of the player card in its corner at every scale.
 * A minimap at the bottom left or a narrow window moves card and caption further up: `HudLayout.caption` is always right.
 */
export const CAPTION_BOTTOM = 124;
/** Largest caption the layout keeps room for. */
export const CAPTION_SIZE = { mouse: { w: 420, h: 100 }, touch: { w: 240, h: 86 } } as const;
/** Key hints at the bottom centre: largest width, height at scale 1 and distance from the bottom edge. */
export const HINTS_AREA = { w: 560, h: 40, bottom: 16 } as const;
/** Largest score at scale 1, centred at the top. */
export const SCORE_AREA = { w: 400, h: 46, top: { mouse: 12, touch: 6 } } as const;
/** Navigation buttons at the top left and the stick at the bottom left, measured from the edges of the picture. */
export const TOUCH_AREAS = { nav: { w: 98, h: 52 }, stick: { w: 140, h: 130 } } as const;
/** Menu button at the top right with a mouse. */
export const MENU_AREA = { w: 60, h: 56 } as const;
/** The arc of buttons under the right thumb in its own unit (see touch-controls.component.scss), and the ultimate button on top of it. */
const TOUCH_ARC = { w: 58.6, h: 39.4, ultimate: { right: 17.8, w: 12.4, h: 53.2 }, edge: 10 };

export const MAP_PADDING = 8;
/** Below this the engine slows a player down, so card and tag warn. */
export const LOW_STAMINA = 35;
export const MAP_WIDTH = 150;
const CARD_WIDTH = 180, CARD_HEIGHT = 56, RESTART_WIDTH = 160, RESTART_HEIGHT = 30;
const GAP = 8;
/** Pixels of distance from its corner that shrinking the minimap to nothing would be worth. */
const SHRINK_COST = 400;

export function overlaps(a: HudRect, b: HudRect, gap = 0): boolean {
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
}

/** Moving inwards covers more of the game than moving along the side of the picture, so it counts twice. */
const detour = (place: HudRect, wanted: HudRect): number => 2 * Math.abs(place.x - wanted.x) + Math.abs(place.y - wanted.y);

/** The free place closest to the wanted one. It always touches the wanted lines or the edge of an obstacle, so only those are tried. */
function nearestFree(wanted: HudRect, taken: readonly HudRect[], view: HudView, margin: number): HudRect {
  const { w, h } = wanted;
  const xs = [wanted.x], ys = [wanted.y];
  for (const area of taken) {
    xs.push(area.x - GAP - w, area.x + area.w + GAP);
    ys.push(area.y - GAP - h, area.y + area.h + GAP);
  }
  let best = wanted, distance = Infinity;
  for (const x of xs) for (const y of ys) {
    if (x < margin || y < margin || x + w > view.width - margin || y + h > view.height - margin) continue;
    const place = { x, y, w, h }, way = detour(place, wanted);
    if (way >= distance) continue;
    if (taken.some(area => overlaps(place, area, GAP - 0.01))) continue;
    best = place; distance = way;
  }
  return best;
}

export function hudUnit(width: number, scale: number): number {
  return Math.max(0.9, Math.min(1.1, width / 1000)) * scale;
}

/** Shortens a text to the room it has. */
export function fitText(text: string, room: number, measure: (text: string) => number): string {
  if (measure(text) <= room) return text;
  let length = text.length - 1;
  while (length > 1 && measure(`${text.slice(0, length).trimEnd()}…`) > room) length--;
  return `${text.slice(0, length).trimEnd()}…`;
}

export function minimapCorner(place: MinimapPlace | null, touch: boolean): MinimapPlace {
  return place ?? (touch ? 'top-right' : 'bottom-right');
}

/** The areas other parts of the page own; the HUD stays clear of them. */
export function reservedAreas(view: HudView, scale: number): HudRect[] {
  const { width, height, touch } = view;
  const scoreWidth = SCORE_AREA.w * scale, hintsHeight = HINTS_AREA.h * Math.max(1, scale);
  const areas: HudRect[] = [
    { x: (width - scoreWidth) / 2, y: touch ? SCORE_AREA.top.touch : SCORE_AREA.top.mouse, w: scoreWidth, h: SCORE_AREA.h * scale },
    { x: (width - HINTS_AREA.w) / 2, y: height - HINTS_AREA.bottom - hintsHeight, w: HINTS_AREA.w, h: hintsHeight },
  ];
  if (!touch) areas.push({ x: width - MENU_AREA.w, y: 0, w: MENU_AREA.w, h: MENU_AREA.h });
  else {
    const { nav, stick } = TOUCH_AREAS, { ultimate, edge } = TOUCH_ARC;
    const u = Math.max(3.58, Math.min(4.6, height / 100));
    areas.push(
      { x: 0, y: 0, w: nav.w, h: nav.h },
      { x: 0, y: height - stick.h, w: stick.w, h: stick.h },
      { x: width - edge - TOUCH_ARC.w * u, y: height - edge - TOUCH_ARC.h * u, w: TOUCH_ARC.w * u + edge, h: TOUCH_ARC.h * u + edge },
      { x: width - edge - (ultimate.right + ultimate.w) * u, y: height - edge - ultimate.h * u, w: ultimate.w * u, h: ultimate.h * u },
    );
  }
  return areas;
}

/** How far from its middle the picture is free, upwards and downwards, 0 to 1. `waiting`: play stands still, with a sign for it below the score unless a drill names it itself. */
export function clearHeight(height: number, { touch, scale, waiting, named, drill }: { touch: boolean; scale: number; waiting: boolean; named?: boolean; drill: boolean }): { top: number; bottom: number } {
  // Whoever takes a restart has his name over his head, and a drill says at the lower edge what is to be done.
  const above = SCORE_AREA.top[touch ? 'touch' : 'mouse'] + (SCORE_AREA.h + (waiting ? named ? 18 : 56 : 0)) * scale, below = drill ? 120 * scale : 30;
  return { top: Math.max(0.45, 1 - 2 * above / height), bottom: Math.max(0.38, 1 - 2 * below / height) };
}

/** What lies over the corners of the picture, for the camera: here man and ball are as good as gone. */
export function coveredCorners({ width, height, touch }: HudView, { map, card }: HudLayout, { scale, leftHanded, lift }: NonNullable<HudViewOptions['thumbs']> = { scale: 1, leftHanded: false, lift: 0 }): HudRect[] {
  const areas = map ? [map, card] : [card];
  if (!touch) return areas;
  const { edge } = TOUCH_ARC, u = Math.min(Math.max(3.58, Math.min(4.6, height / 100)) * scale, (height - 58 - Math.min(lift, height * 0.27)) / 53.2, (width / 2 - 30) / 58.6), stick = Math.max(72, Math.min(116, height * 0.23)) * scale, w = TOUCH_ARC.w * u, h = TOUCH_ARC.h * u;
  const floor = height - edge - lift, side = (own: number, left: boolean) => left ? edge : width - edge - own;
  return [...areas, { x: side(stick, !leftHanded), y: floor - stick, w: stick, h: stick }, { x: side(w, leftHanded), y: floor - h, w, h }];
}

/** Areas of the picture in the measures of the camera: -1 to 1, upwards. `spare` is a rim around each (px). */
export const inShares = (areas: readonly HudRect[], { width, height }: HudView, spare = 0): { left: number; right: number; top: number; bottom: number }[] => areas.map(({ x, y, w, h }) => (
  { left: 2 * (x - spare) / width - 1, right: 2 * (x + w + spare) / width - 1, top: 1 - 2 * (y - spare) / height, bottom: 1 - 2 * (y + h + spare) / height }));

export function hudLayout(view: HudView, options: Pick<HudViewOptions, 'scale' | 'minimap'>): HudLayout {
  const { width, height, touch } = view;
  const unit = hudUnit(width, options.scale);
  const margin = touch ? 10 : 20;
  const top = touch ? TOUCH_AREAS.nav.h + GAP : margin;
  const taken = reservedAreas(view, options.scale);
  const score = taken[0];
  const restart = { x: (width - RESTART_WIDTH * unit) / 2, y: score.y + score.h + GAP, w: RESTART_WIDTH * unit, h: RESTART_HEIGHT * unit };
  taken.push(restart);
  const claim = (wanted: HudRect): HudRect => {
    const place = nearestFree(wanted, taken, view, margin);
    taken.push(place);
    return place;
  };

  const corner = minimapCorner(options.minimap, touch);
  const claimMap = (): HudRect | null => {
    if (corner === 'off') return null;
    let best: HudRect | null = null, cost = Infinity;
    // Between score and thumbs a slightly smaller map near its corner beats a full-size one in the middle of the pitch.
    for (let share = 1; share >= (touch ? 0.65 : 1); share -= 0.05) {
      const w = (MAP_WIDTH + 2 * MAP_PADDING) * unit * share, h = (MAP_WIDTH * view.mapAspect + 2 * MAP_PADDING) * unit * share;
      const wanted = { x: corner.endsWith('left') ? margin : width - margin - w, y: corner.startsWith('top') ? top : height - margin - h, w, h };
      const place = nearestFree(wanted, taken, view, margin);
      const way = detour(place, wanted) + (1 - share) * SHRINK_COST;
      if (way < cost - 0.01) { best = place; cost = way; }
    }
    if (best) taken.push(best);
    return best;
  };
  // A minimap in the corner of the card keeps the corner; everywhere else it gives way to card and caption.
  const mapFirst = corner === (touch ? 'top-left' : 'bottom-left');
  let map = mapFirst ? claimMap() : null;
  const cardHeight = CARD_HEIGHT * unit;
  const card = claim({ x: margin, y: touch ? top : height - margin - cardHeight, w: CARD_WIDTH * unit, h: cardHeight });
  const size = touch ? CAPTION_SIZE.touch : CAPTION_SIZE.mouse;
  const captionY = touch ? card.y + card.h + GAP : Math.min(card.y - GAP, height - CAPTION_BOTTOM) - size.h;
  const caption = claim({ x: card.x, y: captionY, w: size.w, h: size.h });
  if (!mapFirst) map = claimMap();

  const snap = (rect: HudRect): HudRect => {
    const r = view.pixelRatio;
    return { x: Math.round(rect.x * r) / r, y: Math.round(rect.y * r) / r, w: Math.round(rect.w * r) / r, h: Math.round(rect.h * r) / r };
  };
  return {
    unit, map: map && snap(map), card: snap(card), restart: snap(restart), caption: snap(caption),
    replay: { x: margin, y: Math.max(height * REPLAY_BAR, touch ? TOUCH_AREAS.nav.h : 0) + 24 * unit },
  };
}

/** Height of the cinema bars of a replay, as a share of the picture. */
export const REPLAY_BAR = 0.075;
