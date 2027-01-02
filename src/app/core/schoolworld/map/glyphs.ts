/** Advance widths of the two fonts of the game in thousandths of the size, measured once (tmp/d2/map/glyphs.mjs). No browser measures again, so names lie in the same place everywhere. */
const LETTERS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜabcdefghijklmnopqrstuvwxyzäöüßéè0123456789.,:;!?’‘“”„()-–+=/%&\'№×°';
const WIDTHS = {
  sign: [200, 468, 490, 460, 490, 422, 390, 474, 504, 216, 374, 488, 378, 628, 520, 478, 458, 478, 472, 446, 428, 496, 464, 656, 472, 456, 464, 468, 478, 496, 412, 438, 409, 438, 379, 348, 422, 450, 206, 333, 434, 337, 559, 464, 425, 408, 425, 420, 397, 378, 443, 409, 577, 416, 402, 415, 412, 425, 443, 459, 379, 379, 450, 450, 450, 450, 450, 450, 450, 450, 450, 450, 207, 207, 207, 207, 216, 438, 207, 207, 376, 376, 376, 288, 288, 288, 428, 418, 408, 398, 688, 568, 192, 954, 398, 298],
  read: [272, 648, 572, 618, 698, 516, 492, 692, 708, 266, 406, 582, 486, 856, 732, 746, 558, 746, 570, 528, 554, 690, 620, 924, 590, 566, 572, 648, 746, 690, 468, 562, 452, 558, 518, 322, 558, 550, 240, 240, 494, 276, 885, 550, 546, 562, 558, 370, 440, 352, 544, 488, 738, 470, 488, 446, 468, 546, 544, 566, 518, 518, 560, 560, 560, 560, 560, 560, 560, 560, 560, 560, 228, 228, 228, 228, 244, 440, 194, 194, 339, 339, 339, 346, 346, 380, 560, 560, 560, 400, 830, 720, 200, 954, 560, 380],
  bold: [272, 688, 598, 648, 718, 540, 516, 713, 725, 305, 432, 617, 510, 886, 753, 770, 584, 770, 596, 555, 590, 707, 665, 982, 635, 611, 608, 688, 770, 707, 504, 592, 486, 588, 550, 360, 588, 580, 279, 279, 529, 320, 927, 580, 578, 592, 588, 394, 472, 390, 574, 533, 794, 517, 533, 482, 504, 578, 574, 597, 550, 550, 596, 596, 596, 596, 596, 596, 596, 596, 596, 596, 285, 285, 285, 285, 301, 476, 259, 259, 455, 455, 455, 360, 360, 394, 574, 596, 596, 414, 888, 760, 265, 1005, 596, 394],
} as const;
export type Face = keyof typeof WIDTHS;

const tables = Object.fromEntries(Object.entries(WIDTHS).map(([face, list]) => [face, new Map([...LETTERS].map((letter, i) => [letter, list[i] / 1000]))])) as unknown as Record<Face, Map<string, number>>;

export const glyph = (letter: string, face: Face): number => tables[face].get(letter) ?? 0.56;
/** Width of a text; `gap` is added between two letters. */
export function textWidth(text: string, face: Face, size: number, gap = 0): number { let sum = 0, n = 0; for (const letter of text) { sum += glyph(letter, face); n++; } return sum * size + gap * Math.max(0, n - 1); }
