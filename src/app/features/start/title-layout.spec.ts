import { Box, foundingLayout, PICTURES, titleLayout } from './title-layout';

const WINDOWS = [[320, 568], [360, 640], [375, 667], [390, 844], [412, 915], [600, 960], [768, 1024], [820, 1180], [1024, 768], [568, 320], [667, 375], [844, 390], [932, 430], [1280, 720], [1366, 768], [1440, 900], [1920, 1080], [2560, 1080], [3440, 1440], [900, 900]];
const apart = (a: Box, b: Box) => a.x + a.w <= b.x + 1 || b.x + b.w <= a.x + 1 || a.y + a.h <= b.y + 1 || b.y + b.h <= a.y + 1;

describe('title layout', () => {
  for (const [width, height] of WINDOWS) for (const zoom of [1, 1.3]) for (const career of [false, true]) {
    const w = width / zoom, h = height / zoom, name = `${width}x${height} at ${zoom}${career ? ' with a career' : ''}`;

    it(`keeps everything in the window and apart: ${name}`, () => {
      const layout = titleLayout(w, h, career, zoom), { logo, signs, ticket, lead, rows, hint, prize, picture } = layout;
      const boxes = { logo, signs, lead, rows, hint, prize, ...(career || layout.kind !== 'upright' ? { ticket } : {}) };
      for (const [key, box] of Object.entries(boxes)) {
        expect(box.w, key).toBeGreaterThan(20);
        expect(box.h, key).toBeGreaterThan(key === 'hint' ? 14 : 20);
        expect(box.x, key).toBeGreaterThanOrEqual(0);
        expect(box.y, key).toBeGreaterThanOrEqual(0);
        expect(box.x + box.w, key).toBeLessThanOrEqual(w + .5);
        expect(box.y + box.h, key).toBeLessThanOrEqual(h + .5);
      }
      const list = Object.entries(boxes);
      for (const [i, [key, box]] of list.entries()) for (const [other, next] of list.slice(i + 1)) {
        // The cup stands on the ledge and may reach over the picture, but never over writing.
        expect(apart(box, next), `${key} and ${other}`).toBe(true);
      }
      // Large text may not make a word smaller than it was.
      const before = titleLayout(width, height, career);
      expect(layout.letters * zoom, 'letters').toBeGreaterThan(before.letters - .1);
      expect(layout.leadLetters * zoom, 'first line').toBeGreaterThan(before.leadLetters - .1);
      expect(layout.row * zoom).toBeGreaterThanOrEqual(height < 340 ? 34 : 43.9);
      // The picture fills the window at every edge that is not covered by the parapet.
      const { size: [full, tall] } = PICTURES[picture.name];
      expect(picture.x).toBeGreaterThanOrEqual(-.5);
      expect(picture.x + w / picture.scale).toBeLessThanOrEqual(full + .5);
      expect(picture.y).toBeGreaterThanOrEqual(-.5);
      expect(picture.y + (layout.ledge || h) / picture.scale).toBeLessThanOrEqual(tall + .5);
    });

    it(`gives the founding sheet room: ${name}`, () => {
      const { rows, picture, ledge } = foundingLayout(w, h), { size: [full, tall] } = PICTURES[picture.name];
      expect(rows.w).toBeGreaterThanOrEqual(Math.min(w, 300));
      expect(rows.x + rows.w).toBeLessThanOrEqual(w + .5);
      expect(rows.y + rows.h).toBeLessThanOrEqual(h + .5);
      expect(rows.h).toBeGreaterThan(h * .5);
      expect(picture.x).toBeGreaterThanOrEqual(-.5);
      expect(picture.x + w / picture.scale).toBeLessThanOrEqual(full + .5);
      expect(picture.y).toBeGreaterThanOrEqual(-.5);
      expect(picture.y + (ledge || h) / picture.scale).toBeLessThanOrEqual(tall + .5);
    });
  }
});
