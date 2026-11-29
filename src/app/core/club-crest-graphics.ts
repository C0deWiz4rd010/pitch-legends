import { CrestDesign, CrestEmblem, CrestShape } from '../models/visual.model';

interface Pixel { x: number; y: number }

const GLYPHS: Record<Exclude<CrestEmblem, 'initials'>, string[]> = {
  star: ['00100', '10101', '01110', '11111', '01010', '10001', '00000'],
  crown: ['10101', '11111', '10001', '11111', '01110', '00000', '00000'],
  tower: ['10101', '11111', '01110', '01110', '01010', '11111', '00000'],
  phoenix: ['10001', '11011', '01110', '11111', '01110', '01010', '10101'],
  wolf: ['10001', '11011', '11111', '10101', '01110', '01010', '00000'],
  wings: ['10001', '11011', '11111', '01110', '00100', '01010', '00000'],
  bolt: ['00110', '01100', '11110', '00110', '01100', '11000', '00000'],
  wave: ['00000', '10001', '11011', '01110', '00100', '11011', '01110'],
  mountain: ['00100', '01110', '11011', '10001', '11111', '00000', '00000'],
  sun: ['10101', '01110', '11011', '10101', '11011', '01110', '10101'],
  moon: ['01110', '11000', '10000', '10000', '11000', '01110', '00000'],
  anchor: ['00100', '01110', '00100', '10101', '11111', '01110', '00000'],
  football: ['01110', '11011', '10101', '11011', '01110', '00000', '00000'],
  flame: ['00100', '01100', '01110', '11111', '11011', '01110', '00000'],
  oak: ['00100', '11111', '01110', '11111', '00100', '01110', '00000'],
  sword: ['00100', '00100', '01110', '00100', '11111', '00100', '00000'],
  shield: ['11111', '10001', '11011', '10001', '01110', '00100', '00000'],
  comet: ['00001', '00011', '10110', '01100', '11000', '10000', '00000'],
  lion: ['10101', '11111', '01110', '11011', '01110', '10101', '00000'],
  falcon: ['10001', '11011', '01110', '11111', '00100', '01010', '00000'],
  fist: ['10101', '11111', '11111', '01110', '01110', '00100', '00000'],
  rose: ['01010', '11111', '01110', '10101', '00100', '01110', '00000'],
  gear: ['10101', '01110', '11011', '10101', '11011', '01110', '10101'],
};

export function crestPath(shape: CrestShape): string {
  switch (shape) {
    case 'round': return 'M16 2C7 2 3 7 3 16c0 10 6 16 13 18 7-2 13-8 13-18C29 7 25 2 16 2Z';
    case 'diamond': return 'M16 1 30 12 25 28 16 35 7 28 2 12Z';
    case 'banner': return 'M3 3h26v25l-7 7-6-4-6 4-7-7Z';
    case 'tower': return 'M4 2h5v4h4V2h6v4h4V2h5v25L16 35 4 27Z';
    case 'modern': return 'M2 4 16 1 30 4v17c0 7-7 12-14 14C9 33 2 28 2 21Z';
    default: return 'M3 3h26v17c0 8-6 13-13 16C9 33 3 28 3 20Z';
  }
}

export function crestGlyphPixels(emblem: CrestEmblem): Pixel[] {
  if (emblem === 'initials') return [];
  const pixels: Pixel[] = [];
  GLYPHS[emblem].forEach((row, y) => [...row].forEach((cell, x) => {
    if (cell === '1') pixels.push({ x: 11 + x * 2, y: 8 + y * 2 });
  }));
  return pixels;
}

export function drawClubCrest(ctx: CanvasRenderingContext2D, crest: CrestDesign, shortName: string): void {
  const path = new Path2D(crestPath(crest.shape));
  ctx.fillStyle = crest.primary;
  ctx.strokeStyle = crest.accent;
  ctx.lineWidth = crest.border === 'double' ? 3 : 2;
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = crest.secondary;
  switch (crest.pattern) {
    case 'halves': ctx.fillRect(16, 0, 16, 36); break;
    case 'quarters': ctx.fillRect(0, 0, 16, 18); ctx.fillRect(16, 18, 16, 18); break;
    case 'stripe': ctx.fillRect(12, 0, 8, 36); break;
    case 'hoops': ctx.fillRect(0, 8, 32, 5); ctx.fillRect(0, 19, 32, 5); break;
    case 'sash': ctx.fill(new Path2D('M-5 3 1-3 37 31 31 37z')); break;
    case 'chevron': ctx.fill(new Path2D('M1 9 16 22 31 9v7L16 29 1 16z')); break;
  }
  ctx.fillStyle = crest.accent;
  for (const pixel of crestGlyphPixels(crest.emblem)) ctx.fillRect(pixel.x, pixel.y, 2, 2);
  if (crest.emblem === 'initials' || crest.initials) {
    ctx.font = '700 6px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(shortName.slice(0, 3), 16, crest.emblem === 'initials' ? 20 : 30, 25);
  }
  ctx.restore();
  ctx.stroke(path);
}
