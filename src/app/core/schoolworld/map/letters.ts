import { Box, Pt, along, boxOf, boxesMeet, lengthOf } from './shapes';
import { BothWords, Letter, LetterLook, MAP_BOX } from './sheet';

/** How wide one letter is, as a share of its size; `air` is the space added between two letters. */
const SET: Record<LetterLook, { wide: number; air: number }> = {
  quarter: { wide: 0.6, air: 0.3 }, water: { wide: 0.52, air: 0.24 }, street: { wide: 0.53, air: 0.06 }, place: { wide: 0.54, air: 0.02 }, note: { wide: 0.5, air: 0 },
  town: { wide: 0.56, air: 0.02 }, capital: { wide: 0.6, air: 0.08 }, range: { wide: 0.58, air: 0.4 }, state: { wide: 0.62, air: 0.7 },
};

export const airOf = (look: LetterLook): number => SET[look].air;

export function widthOf(text: string, look: LetterLook, size: number): number {
  let sum = 0;
  for (const letter of text) sum += letter === ' ' ? 0.32 : 'iljtfrI.,:\'’1'.includes(letter) ? SET[look].wide * 0.62 : 'mwMWÄÖÜß'.includes(letter) ? SET[look].wide * 1.32 : SET[look].wide;
  return (sum + SET[look].air * Math.max(0, text.length - 1)) * size;
}

/** Keeps lettering apart from lettering and from what it must not cover. */
export class LetterCase {
  readonly placed: Letter[] = [];
  private readonly kept: Box[] = [];

  constructor(private readonly bounds: Box = MAP_BOX) {}

  keep(box: Box): void { this.kept.push(box); }

  free(boxes: readonly Box[]): boolean {
    return boxes.every((box) => box[0] >= this.bounds[0] + 4 && box[1] >= this.bounds[1] + 4 && box[2] <= this.bounds[2] - 4 && box[3] <= this.bounds[3] - 4
      && !this.kept.some((other) => boxesMeet(box, other)) && !this.placed.some((letter) => boxesOf(letter).some((other) => boxesMeet(box, other))));
  }

  /** Sets a text on a line, if it fits. The line may be longer than the text; the text goes to its middle, or to `at` (0 to 1). */
  set(text: BothWords, look: LetterLook, size: number, line: readonly Pt[], at = 0.5): Letter | null {
    const wide = Math.max(widthOf(text.de, look, size), widthOf(text.en, look, size)), total = lengthOf(line);
    if (wide > total) return null;
    const from = Math.max(0, Math.min(total - wide, total * at - wide / 2)), count = Math.max(1, Math.ceil(wide / (size * 1.5)));
    let run = Array.from({ length: count + 1 }, (_, i) => { const p = along(line, from + (wide * i) / count); return { x: p.x, y: p.y }; });
    if (run[run.length - 1].x < run[0].x) run = run.reverse();
    const letter: Letter = { text, look, size, line: run, box: boxOf(run, size) };
    if (!this.free(boxesOf(letter))) return null;
    this.placed.push(letter);
    return letter;
  }

  /** Sets a level text beside a point, trying the sides in order of beauty: right, left, below, above. */
  beside(text: BothWords, look: LetterLook, size: number, p: Pt, away: number): Letter | null {
    const wide = Math.max(widthOf(text.de, look, size), widthOf(text.en, look, size)) + 1, drop = size * 0.34;
    const tries: Pt[] = [
      { x: p.x + away, y: p.y + drop }, { x: p.x - away - wide, y: p.y + drop }, { x: p.x - wide / 2, y: p.y + away + size * 0.8 }, { x: p.x - wide / 2, y: p.y - away },
      { x: p.x + away * 0.7, y: p.y - away * 0.7 }, { x: p.x - away * 0.7 - wide, y: p.y - away * 0.7 }, { x: p.x + away * 0.7, y: p.y + away * 0.9 }, { x: p.x - away * 0.7 - wide, y: p.y + away * 0.9 },
      { x: p.x - wide / 2, y: p.y - away - size * 1.3 }, { x: p.x - wide / 2, y: p.y + away + size * 2.1 }, { x: p.x + away * 1.8, y: p.y + drop }, { x: p.x - away * 1.8 - wide, y: p.y + drop },
    ];
    for (const q of tries) {
      const letter = this.set(text, look, size, [q, { x: q.x + wide, y: q.y }]);
      if (letter) return letter;
    }
    return null;
  }
}

/** Small boxes along the line, so that a curved name does not claim the whole rectangle around it. */
export function boxesOf(letter: Letter): Box[] {
  const up = letter.size * 0.8, down = letter.size * 0.26, boxes: Box[] = [];
  for (let i = 1; i < letter.line.length; i++) {
    const a = letter.line[i - 1], b = letter.line[i];
    boxes.push([Math.min(a.x, b.x) - 1, Math.min(a.y, b.y) - up, Math.max(a.x, b.x) + 1, Math.max(a.y, b.y) + down]);
  }
  return boxes;
}
