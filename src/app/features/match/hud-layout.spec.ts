import { describe, expect, it } from 'vitest';
import { MINIMAP_PLACES } from '../../core/hud-prefs';
import { CAPTION_BOTTOM, HudRect, HudView, fitText, hudLayout, minimapCorner, overlaps, reservedAreas } from './hud-layout';

const view = (width: number, height: number, touch: boolean, pixelRatio = 1): HudView => ({ width, height, touch, pixelRatio, mapAspect: 68 / 105 });
const VIEWS = [view(1440, 900, false), view(1280, 720, false, 1.5), view(1024, 640, false), view(844, 390, true, 2), view(932, 430, true, 2)];
const SCALES = [0.8, 1, 1.4];

describe('match HUD layout', () => {
  for (const v of VIEWS) for (const scale of SCALES) for (const minimap of [null, ...MINIMAP_PLACES]) {
    it(`keeps everything apart at ${v.width}x${v.height}, scale ${scale}, minimap ${minimap ?? 'automatic'}`, () => {
      const layout = hudLayout(v, { scale, minimap });
      const own: [string, HudRect][] = [['card', layout.card], ['caption', layout.caption], ['restart', layout.restart]];
      if (layout.map) own.push(['map', layout.map]);
      expect(!!layout.map).toBe(minimap !== 'off');
      const fixed = reservedAreas(v, scale).map((area, index): [string, HudRect] => [`reserved ${index}`, area]);
      own.forEach(([name, rect], index) => {
        expect(rect.x >= 0 && rect.y >= 0 && rect.x + rect.w <= v.width && rect.y + rect.h <= v.height, `${name} inside the picture`).toBe(true);
        for (const [other, area] of [...own.slice(index + 1), ...fixed]) {
          expect(overlaps(rect, area), `${name} ${JSON.stringify(rect)} and ${other} ${JSON.stringify(area)}`).toBe(false);
        }
      });
    });
  }

  it('picks the corner that suits the input and obeys a chosen one', () => {
    expect(minimapCorner(null, false)).toBe('bottom-right');
    expect(minimapCorner(null, true)).toBe('top-right');
    expect(minimapCorner('top-left', true)).toBe('top-left');
    const map = hudLayout(VIEWS[0], { scale: 1, minimap: null }).map!;
    expect(map.x + map.w).toBeCloseTo(1420, 0);
    expect(map.y + map.h).toBeCloseTo(880, 0);
  });

  it('keeps the card in the bottom left corner with a mouse and the caption above it', () => {
    for (const scale of SCALES) {
      const { card, caption } = hudLayout(VIEWS[0], { scale, minimap: null });
      expect(card.x).toBe(20);
      expect(card.y + card.h).toBeCloseTo(880, 0);
      expect(caption.y + caption.h).toBeCloseTo(900 - CAPTION_BOTTOM, 0);
    }
  });

  it('moves the card below the buttons at the top left on touch', () => {
    const { card } = hudLayout(VIEWS[3], { scale: 1, minimap: null });
    expect(card.x).toBe(10);
    expect(card.y).toBe(60);
  });

  it('shortens long names to the room of the card', () => {
    const measure = (text: string) => text.length * 10;
    expect(fitText('Thomas', 60, measure)).toBe('Thomas');
    expect(fitText('Fonseca Duarte', 90, measure)).toBe('Fonseca…');
  });

  it('places everything on whole canvas pixels', () => {
    const v = view(1280, 720, false, 1.5), layout = hudLayout(v, { scale: 1.1, minimap: null });
    for (const rect of [layout.card, layout.map!]) expect(Math.abs(rect.x * 1.5 - Math.round(rect.x * 1.5))).toBeLessThan(1e-6);
  });
});
