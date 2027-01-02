import type { Season } from '../../../core/schoolworld/map/sheet';

/**
 * The printing colours of the wall maps. Everything is drawn in the colours of spring; `dye` turns them into those of the season, the way a
 * printer changes his inks and not his plates.
 */
export const INK = '#20333c', PAPER = '#f1e5c9', LAND = '#eedfbd', STREET = '#f6ecd4', SEA = '#9cc4bd', BLUE = '#3f7f88', DEEP = '#2c6a74';
export const RED = '#cf5f3e', RED2 = '#a8442f', OCHRE = '#e0b152', OCHRE2 = '#b98534', GREEN = '#a9bc70', GREEN2 = '#6f8f55', SLATE = '#7fa39f', SLATE2 = '#54807f', CREAM = '#fbf3df', STONE = '#dccba3', ROSE = '#e9a79a', BLOSSOM = '#f2c6b6';

/** Light, middle and shaded side of every building material. */
export const SHADES = {
  red: [RED, '#bf5235', RED2], ochre: [OCHRE, '#d2a045', OCHRE2], slate: [SLATE, '#6c9390', SLATE2], cream: [CREAM, '#efe0bb', '#d9c292'], stone: ['#efe2c2', STONE, '#bfa877'], green: [GREEN, '#93a95f', GREEN2], rose: ['#f0c4ab', '#e2a98d', '#bf7f67'],
  white: ['#fffaf0', '#f3ead4', '#d8cdb0'], brick: ['#d98a63', '#c87450', '#a05539'], wood: ['#c79a68', '#b08352', '#8a6340'], blue: ['#8fb4c4', '#749eb0', '#527c8f'], snow: ['#fbfaf3', '#e9eeea', '#b9cccd'], coal: ['#6b6f6c', '#565b5a', '#3e4546'], rock: ['#d9ccae', '#bdb08f', '#8f8a78'],
} as const;
export type Shade = keyof typeof SHADES;

let season: Season = 'spring', dyed = new Map<string, string>();
export const seasonNow = (): Season => season;
export function useSeason(next: Season): void { season = next; dyed = new Map(); }

/** The colour the season makes of a colour. Hues turn, nothing is laid over the sheet, so ink and lettering keep their contrast. */
export function dye(color: string): string {
  if (season === 'spring' || color[0] !== '#') return color;
  let out = dyed.get(color);
  if (out === undefined) dyed.set(color, out = mixed(color));
  return out;
}

const RECIPES: Record<Exclude<Season, 'spring'>, { green: readonly [string, number]; yellow: readonly [string, number]; paper: readonly [string, number]; water: readonly [string, number]; red: readonly [string, number] }> = {
  summer: { green: ['#8fae4a', 0.5], yellow: ['#edc75a', 0.34], paper: ['#f7e3ae', 0.36], water: ['#79c3c4', 0.5], red: ['#d9552f', 0.25] },
  autumn: { green: ['#c98f3c', 0.62], yellow: ['#d1933f', 0.38], paper: ['#ecd2a2', 0.42], water: ['#86aaa4', 0.55], red: ['#b04a2c', 0.3] },
  winter: { green: ['#dfe7e0', 0.74], yellow: ['#e6e2d0', 0.66], paper: ['#eceee6', 0.72], water: ['#8fb3bd', 0.62], red: ['#b85f4a', 0.25] },
};

function mixed(color: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)), high = Math.max(r, g, b), low = Math.min(r, g, b), span = high - low, recipe = RECIPES[season as Exclude<Season, 'spring'>];
  if (high < 100) return color; // key ink stays key ink
  const hue = !span ? 0 : high === r ? ((g - b) / span) * 60 : high === g ? 120 + ((b - r) / span) * 60 : 240 + ((r - g) / span) * 60, full = span / high;
  const kind = full < 0.34 && hue > 15 && hue < 75 ? recipe.paper : hue >= 54 && hue < 150 ? recipe.green : hue >= 150 && hue < 260 ? recipe.water : hue >= 32 && hue < 54 ? recipe.yellow : recipe.red;
  const [to, much] = kind, light = high / 235, share = color === CREAM || color === '#fffaf0' ? 0.12 : much;
  return '#' + [r, g, b].map((v, i) => Math.round(Math.max(0, Math.min(255, v + (Math.min(255, parseInt(to.slice(1 + i * 2, 3 + i * 2), 16) * (0.35 + 0.65 * light)) - v) * share))).toString(16).padStart(2, '0')).join('');
}
