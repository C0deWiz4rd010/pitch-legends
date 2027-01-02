/** How the match display and the menus look on this device; kept in the browser's preferences, not in a career save. */
export type MinimapPlace = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left' | 'off';
export type TextScale = 1 | 1.15 | 1.3;
export type CameraView = 'ARCADE' | 'TV' | 'TAKTIK' | 'SPIELER';
export type CameraZoom = 'tight' | 'close' | 'wide';

export interface HudPrefs {
  /** Size of score, player card, minimap and key hints, 0.8 to 1.4. */
  scale: number;
  /** `null` picks the corner that suits the input: bottom right with a mouse, top right under thumbs. */
  minimap: MinimapPlace | null;
  /** Shows what the action keys do right now. */
  hints: boolean;
  /** Marks the team-mate a pass would go to (never with manual assistance). */
  passTarget: boolean;
  /** Shows how far a shot may scatter while it is charged (never with manual assistance). */
  shotCone: boolean;
  /** Marks the two men the switch button takes next while the opponents have the ball. */
  switchMarks: boolean;
  /** Both teams in blue and orange on the minimap, the score and the charts, whatever their shirts look like. */
  safeColors: boolean;
  /** Solid panels, brighter text and stronger outlines. */
  highContrast: boolean;
  /** Size of menus and reports. */
  textScale: TextScale;
  /** Calm menus and camera on this device, in addition to the career setting and the system's own. */
  reducedMotion: boolean;
  /** Short vibration of phone or gamepad on contacts, goals and fouls. */
  vibration: boolean;
  /** One on one and at penalties the player stands in goal himself. */
  keeperByHand: boolean;
  /** The camera of every match on this device, and how close each view goes. */
  cameraView: CameraView;
  cameraZoom: CameraZoom;
  /** A start with a career opens the title; otherwise it goes straight to the office. */
  titleFirst: boolean;
}

export const HUD_PREFS_KEY = 'pitch-legends:hud:v1';
export const MINIMAP_PLACES: readonly MinimapPlace[] = ['bottom-right', 'bottom-left', 'top-right', 'top-left', 'off'];
export const TEXT_SCALES: readonly TextScale[] = [1, 1.15, 1.3];
/** The views of the match camera, in the order both menus offer them. */
export const CAMERA_VIEWS: readonly { key: CameraView; de: string; en: string; hintDe: string; hintEn: string }[] = [
  { key: 'ARCADE', de: 'Arcade', en: 'Arcade', hintDe: 'Folgt Ball und Spieler, der Standard', hintEn: 'Follows ball and player, the default' },
  { key: 'TV', de: 'TV', en: 'TV', hintDe: 'Mehr Abstand, wie im Fernsehen', hintEn: 'Further away, as on television' },
  { key: 'TAKTIK', de: 'Taktik', en: 'Tactics', hintDe: 'Weit weg, mit Blick auf die Räume', hintEn: 'Far away, with an eye for space' },
  { key: 'SPIELER', de: 'Spieler', en: 'Player', hintDe: 'Folgt dem Spieler, den du steuerst', hintEn: 'Follows the player you control' },
];
/** From the closest to the widest. `factor` is how much larger the figures are than in the middle step. */
export const CAMERA_ZOOMS: readonly { key: CameraZoom; factor: number; de: string; en: string; hintDe: string; hintEn: string }[] = [
  { key: 'tight', factor: 1.2, de: 'Hautnah', en: 'Tight', hintDe: 'Große Figuren; Karte und Pfeile am Rand zeigen den Rest', hintEn: 'Large figures; the map and the arrows at the edge show the rest' },
  { key: 'close', factor: 1, de: 'Nah', en: 'Close', hintDe: 'Nah am Spiel, der Standard', hintEn: 'Close to the play, the default' },
  { key: 'wide', factor: 0.75, de: 'Weit', en: 'Wide', hintDe: 'Mehr Feld, kleinere Figuren', hintEn: 'More of the pitch, smaller figures' },
];
export const zoomFactor = (zoom: CameraZoom): number => CAMERA_ZOOMS.find((entry) => entry.key === zoom)!.factor;
/** The key and the controller button walk through the steps and start again at the closest. */
export const nextZoom = (zoom: CameraZoom): CameraZoom => CAMERA_ZOOMS[(CAMERA_ZOOMS.findIndex((entry) => entry.key === zoom) + 1) % CAMERA_ZOOMS.length].key;
/** Blue and orange stay apart with every common colour vision deficiency, and in brightness. */
export const SAFE_TEAM_COLORS = { home: '#5cb8ff', away: '#ff9f2e' } as const;

export const DEFAULT_HUD_PREFS: HudPrefs = {
  scale: 1, minimap: null, hints: true, passTarget: true, shotCone: true, switchMarks: true, safeColors: false, highContrast: false, textScale: 1, reducedMotion: false, vibration: true, keeperByHand: false, titleFirst: true, cameraView: 'ARCADE', cameraZoom: 'close',
};

/** Anything that is not a valid choice falls back to the default for that field. */
export function sanitizeHudPrefs(value: unknown): HudPrefs {
  const input = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const flag = (key: 'hints' | 'passTarget' | 'shotCone' | 'switchMarks' | 'safeColors' | 'highContrast' | 'reducedMotion' | 'vibration' | 'keeperByHand' | 'titleFirst') =>
    typeof input[key] === 'boolean' ? (input[key] as boolean) : DEFAULT_HUD_PREFS[key];
  const scale = input['scale'];
  return {
    scale: typeof scale === 'number' && Number.isFinite(scale) ? Math.min(1.4, Math.max(0.8, scale)) : DEFAULT_HUD_PREFS.scale,
    minimap: MINIMAP_PLACES.includes(input['minimap'] as MinimapPlace) ? (input['minimap'] as MinimapPlace) : null,
    hints: flag('hints'),
    passTarget: flag('passTarget'),
    shotCone: flag('shotCone'),
    switchMarks: flag('switchMarks'),
    safeColors: flag('safeColors'),
    highContrast: flag('highContrast'),
    textScale: TEXT_SCALES.includes(input['textScale'] as TextScale) ? (input['textScale'] as TextScale) : 1,
    reducedMotion: flag('reducedMotion'),
    vibration: flag('vibration'),
    keeperByHand: flag('keeperByHand'),
    titleFirst: flag('titleFirst'),
    cameraView: CAMERA_VIEWS.some((entry) => entry.key === input['cameraView']) ? (input['cameraView'] as CameraView) : DEFAULT_HUD_PREFS.cameraView,
    cameraZoom: CAMERA_ZOOMS.some((entry) => entry.key === input['cameraZoom']) ? (input['cameraZoom'] as CameraZoom) : DEFAULT_HUD_PREFS.cameraZoom,
  };
}
