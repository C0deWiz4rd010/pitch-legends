import { CrestDesign, CrestEmblem, CrestShape } from '../models/visual.model';

/** One tooth after the other around a wheel with a hole in it. */
function gearPath(teeth = 8): string {
  const at = (radius: number, turn: number) => `${(12 + Math.cos(turn) * radius).toFixed(2)} ${(12 + Math.sin(turn) * radius).toFixed(2)}`, step = Math.PI / teeth;
  const rim = Array.from({ length: teeth }, (_, tooth) => { const middle = tooth * step * 2; return `${at(8, middle - step * .62)}L${at(11, middle - step * .38)}L${at(11, middle + step * .38)}L${at(8, middle + step * .62)}`; });
  return `M${rim.join('L')}ZM12 8.2A3.8 3.8 0 1 0 12 15.8 3.8 3.8 0 1 0 12 8.2Z`;
}

/** The emblems as they are sewn on: one shape each on a field of 24 by 24, what lies inside another line is cut out. */
const EMBLEMS: Record<Exclude<CrestEmblem, 'initials'>, string> = {
  star: 'M12 1.5 15.1 8.6 22.8 9.3 17 14.4 18.7 22 12 18 5.3 22 7 14.4 1.2 9.3 8.9 8.6Z',
  crown: 'M2 6.4 7.1 11.4 12 3 16.9 11.4 22 6.4 20 17.3H4ZM4.2 18.8H19.8V21.6H4.2Z',
  tower: 'M5 2.5H8.2V5.2H10.4V2.5H13.6V5.2H15.8V2.5H19V9.4L17 11V18.6L19.6 21.8H4.4L7 18.6V11L5 9.4ZM10.2 21.8H13.8V17.4Q12 14.6 10.2 17.4ZM11 10.2V13.6H13V10.2Z',
  phoenix: 'M12 2.2C13.6 2.2 14.6 3.4 14.4 4.8L13.6 7.2C16.5 7.6 19 6 20.5 2.8 22.6 8 20.6 12.6 15.6 14L16.8 17.4 20 18.6 16.4 19.2 14.6 22 13 18.6 12 22.8 11 18.6 9.4 22 7.6 19.2 4 18.6 7.2 17.4 8.4 14C3.4 12.6 1.4 8 3.5 2.8 5 6 7.5 7.6 10.4 7.2L9.4 4.9 7.4 4.6 9.6 3Q10.6 2.2 12 2.2Z',
  wolf: 'M3.5 1.8 8.6 6.8Q12 5.6 15.4 6.8L20.5 1.8 20.9 10.2 22.2 14 17.6 17 14.4 22H9.6L6.4 17 1.8 14 3.1 10.2ZM6.6 10.6 7.6 13.8 10.4 13.3ZM17.4 10.6 16.4 13.8 13.6 13.3ZM10.4 18 12 20 13.6 18Z',
  wings: 'M11 7.5C7.5 3.6 4 3 .8 4 1.5 7 3 8.6 5 9.4 3.9 9.6 3 9.5 2.2 9.2 3.1 11.8 4.8 13 6.8 13.2L4.4 13.4C6 16.2 8.6 17 11 15.8ZM13 7.5C16.5 3.6 20 3 23.2 4 22.5 7 21 8.6 19 9.4 20.1 9.6 21 9.5 21.8 9.2 20.9 11.8 19.2 13 17.2 13.2L19.6 13.4C18 16.2 15.4 17 13 15.8ZM12 17 14.4 21.4H9.6Z',
  bolt: 'M14.8.8 4.2 13.6H10.4L8.2 23.2 19.8 9.4H12.9Z',
  wave: 'M1.2 14.6C5.2 14.6 5.6 4.6 13.2 4.6 18.4 4.6 22 7.8 22 12.2 19.8 9.6 16.8 9.6 15.6 11.4 14.4 13.4 16.6 15.6 22.8 15V20.6H1.2Z',
  mountain: 'M.8 20.6 8.6 5.4 12.2 12 15 7.8 23.2 20.6ZM8.6 5.4 6 10.5 7.9 9.9 9 11.6 11 9.8Z',
  sun: 'M12 7A5 5 0 1 0 12 17 5 5 0 1 0 12 7ZM10.4 5.4 12 .8 13.6 5.4ZM10.4 18.6 12 23.2 13.6 18.6ZM5.4 10.4.8 12 5.4 13.6ZM18.6 10.4 23.2 12 18.6 13.6ZM15.6 6.1 20 4 17.9 8.4ZM17.9 15.6 20 20 15.6 17.9ZM8.4 17.9 4 20 6.1 15.6ZM6.1 8.4 4 4 8.4 6.1Z',
  moon: 'M15.4 2.2A10.1 10.1 0 1 0 21.9 15.6 8.4 8.4 0 0 1 15.4 2.2Z',
  anchor: 'M12 1.2A3.1 3.1 0 0 1 13.6 7V8.9H17.2V11.5H13.6V18.4C16.1 17.8 17.7 16.2 18.2 14L16.2 14.9 19.6 10.4 22.2 15.3 20.6 14.6C19.7 19.2 16.4 21.8 12 23 7.6 21.8 4.3 19.2 3.4 14.6L1.8 15.3 4.4 10.4 7.8 14.9 5.8 14C6.3 16.2 7.9 17.8 10.4 18.4V11.5H6.8V8.9H10.4V7A3.1 3.1 0 0 1 12 1.2ZM12 3.1A1.2 1.2 0 1 0 12 5.5 1.2 1.2 0 1 0 12 3.1Z',
  football: 'M12 1.6A10.4 10.4 0 1 0 12 22.4 10.4 10.4 0 1 0 12 1.6ZM12 7.4 16.5 10.7 14.8 15.9H9.2L7.5 10.7ZM8.9 3.5 12 5.3 15.1 3.5 13 3H11ZM20.7 9.4 18.6 11.2 19.4 15.2 20.6 13.2ZM3.3 9.4 5.4 11.2 4.6 15.2 3.4 13.2ZM13.8 20.6 15.9 17.8 18 17.9 16.4 19.6ZM10.2 20.6 8.1 17.8 6 17.9 7.6 19.6Z',
  flame: 'M12.6.8C13.4 5 19 8 19 14.4 19 19.6 16 23.2 12 23.2S5 19.6 5 14.8C5 11.6 6.9 9.6 7.9 7.2 9 8.4 9.4 9.7 9.4 11 12 8.6 13 5 12.6.8ZM12.2 13.2C12.4 15.6 9.4 16.2 9.4 18.8 9.4 20.5 10.5 21.5 12 21.5S14.8 20.5 14.8 18.6C14.8 16.4 12.8 15.6 12.2 13.2Z',
  oak: 'M12 1.2C14.7 1.2 16.5 2.7 16.9 4.8 19.8 5 21.6 7 21.4 9.4 23 11.3 21.9 14.8 18.7 15 17.6 16.3 15.2 16.5 13.9 15.4V19.2L16.9 22.8H7.1L10.1 19.2V15.4C8.8 16.5 6.4 16.3 5.3 15 2.1 14.8 1 11.3 2.6 9.4 2.4 7 4.2 5 7.1 4.8 7.5 2.7 9.3 1.2 12 1.2Z',
  sword: 'M12 .6 14.2 3.6V13.8H19V16.5H13.5V19.9A2 2 0 1 1 10.5 19.9V16.5H5V13.8H9.8V3.6Z',
  shield: 'M12 1.2 20.8 4.2V11.4C20.8 17 17 21.1 12 23.2 7 21.1 3.2 17 3.2 11.4V4.2ZM12 4.3 6 6.3V11.4C6 15.3 8.4 18.3 12 20Z',
  comet: 'M8 9A6.8 6.8 0 1 0 8 22.6 6.8 6.8 0 1 0 8 9ZM23 1 9.6 7.3 13.2 9.4ZM23.2 6 14.6 10.6 16 13.6ZM18 .8 5.4 7 8.6 7.2Z',
  lion: 'M12 .8 14.8 2.8 18.2 2.6 19.2 5.8 22.2 7.6 21.3 11 22.6 14.2 19.8 16.3 19 19.6 15.5 20.1 12 23 8.5 20.1 5 19.6 4.2 16.3 1.4 14.2 2.7 11 1.8 7.6 4.8 5.8 5.8 2.6 9.2 2.8ZM6.9 8.2 7.4 13.6 10 18H14L16.6 13.6 17.1 8.2Q12 5.4 6.9 8.2ZM8.6 10.2 8.9 12.2 11.2 11.4ZM15.4 10.2 15.1 12.2 12.8 11.4ZM10.2 14H13.8L12 16.6Z',
  falcon: 'M12 3 13.7 5.2 13.2 7.9C17 5.8 20.6 5.5 23.4 7.4 21.3 7.9 20.3 8.9 19.8 10.2 18.4 9.9 17.2 10.6 16.8 11.9 15.5 11.8 14.5 12.4 14 13.7L13.8 17 16.3 21.8 12 20.1 7.7 21.8 10.2 17 10 13.7C9.5 12.4 8.5 11.8 7.2 11.9 6.8 10.6 5.6 9.9 4.2 10.2 3.7 8.9 2.7 7.9.6 7.4 3.4 5.5 7 5.8 10.8 7.9L10.3 5.2Z',
  fist: 'M6.4 5.2Q6.4 3.2 8.1 3.2T9.8 5Q9.9 2.4 11.7 2.4T13.5 4.8Q13.6 3 15.3 3T17 5.4Q17.4 4 18.8 4.4T20.2 6.6V13.4C20.2 16.6 18.4 18.2 17.2 19V22.8H8.4V19L4.2 14.4Q3.2 12.6 4.6 11.4L6.4 10.6ZM8.4 11.4 10.4 13.5H15V11.4Z',
  rose: 'M12 1.2C14.2 1.2 15.2 2.4 15.3 3.4 18 3.2 19.3 5.3 18.9 7.7 18.6 11.2 15.6 13.4 13 13.8V17C14.4 14.8 17.2 14.3 19.4 15 18.7 17.9 15.6 18.9 13 18.6V23.2H11V20.6C8.2 21 5.7 19.7 4.8 17 7.3 16.3 9.9 17 11 18.8V13.8C8.4 13.4 5.4 11.2 5.1 7.7 4.7 5.3 6 3.2 8.7 3.4 8.8 2.4 9.8 1.2 12 1.2ZM12 4.2C9.8 4.2 8.5 5.8 8.7 7.7L10.5 7.3C10.5 6.4 11.1 5.9 12 5.9 13.5 5.9 14.2 7.9 12.4 8.6L9.4 9.7C10.9 12 15.9 11 15.7 7.5 15.5 5.5 14 4.2 12 4.2Z',
  gear: gearPath(),
};
/** Where the field of an emblem lies on a crest of 32 by 36, and how large one of its 24 steps is there. */
export const EMBLEM_AT = { x: 7.3, y: 5.9, scale: 17.4 / 24 } as const;

/** Shape of an emblem, to be filled with the even-odd rule; the letters of a club have none. */
export function emblemPath(emblem: CrestEmblem): string {
  return emblem === 'initials' ? '' : EMBLEMS[emblem];
}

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
  if (crest.emblem !== 'initials') {
    ctx.save();
    ctx.translate(EMBLEM_AT.x, EMBLEM_AT.y);
    ctx.scale(EMBLEM_AT.scale, EMBLEM_AT.scale);
    ctx.fill(new Path2D(emblemPath(crest.emblem)), 'evenodd');
    ctx.restore();
  }
  if (crest.emblem === 'initials' || crest.initials) {
    ctx.font = '700 6px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(shortName.slice(0, 3), 16, crest.emblem === 'initials' ? 20 : 30, 25);
  }
  ctx.restore();
  ctx.stroke(path);
}
