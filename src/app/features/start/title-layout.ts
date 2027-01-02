/**
 * Where everything on the title stands. The picture of the gate never decides about the menu: name and signs hang from the top, list and next
 * match stand on the bottom, and the gate takes what is left. All numbers are CSS pixels of the page, pictures count in their own pixels.
 */
export interface Box { x: number; y: number; w: number; h: number }
export type PictureName = 'wide' | 'upright';
export type TitleKind = 'wide' | 'low' | 'upright';
export interface TitleLayout {
  kind: TitleKind;
  /** Which picture, how large, and which of its points lies in the upper left corner of the window. */
  picture: { name: PictureName; scale: number; x: number; y: number };
  logo: Box; signs: Box; ticket: Box; lead: Box; prize: Box; rows: Box; hint: Box;
  /** Height of one line of the list, its letters, the letters of the chosen first line and the narrow column with the word turned sideways. */
  row: number; letters: number; leadLetters: number; sort: number; column: number;
  /** Upper edge of the parapet; upright only. */
  ledge: number;
}

/** Places in the pictures of tools/blender/build_tunnel.py. */
export const PICTURES = {
  /** `wall` is the free plaster between the door and the gate, `gate` the gate with its frame, `stripe` the painted band. */
  wide: { size: [2560, 1080], wall: [480, 1352], gate: [1378, 2168], stripe: [768, 838], list: 736, sign: 1222 },
  /** `gate` with its frame, `keystone` its highest point, `ledge` the line the parapet hides the floor from. */
  upright: { size: [1500, 1688], gate: [428, 1090], keystone: 352, ledge: 1052 },
} as const;
/** Width of the name for a height of 1. */
const LOGO = 1.487;
/** Room the list needs beside the gate on a phone held sideways. */
const NARROW = 304;
/** Height of the cup with its board for a width of 1: on a shelf in the wide picture, on the parapet in the upright one. */
const SHELF = .734, LEDGE_CUP = 1.205;
/** Length of the longest words for letters of height 1: both columns together, the first column, and the first line. */
const WORDS = 14.3, FIRST = 7.4, LEAD = 8.2;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** The cap of the parapet with the mug, in the upright picture: it begins above the line the floor ends at. */
export const CAP = { top: 972, height: 125 };

/** `zoom` is the text size: at 1.3 the page has 1.3 times fewer pixels, and whatever has to keep its size on the glass needs fewer of them. */
export function titleLayout(width: number, height: number, career: boolean, zoom = 1): TitleLayout {
  if (width / height < 1.18) return upright(width, height, career, zoom);
  const { size: [full, tall], wall, stripe, list, sign } = PICTURES.wide, scale = Math.max(height / tall, width / full), seen = width / scale;
  // What is too high is cut at the pipe rather than at the boots.
  const y = Math.max(0, tall - height / scale) * .8, low = height * zoom < 610, glass = (size: number) => size / zoom;
  const px = (value: number) => value * scale, hintTop = px(stripe[0] - y), hintHeight = px(stripe[1] - stripe[0]);
  if (low) {
    const x = clamp(wall[1] - glass(NARROW + 14) / scale, 0, full - seen), left = Math.max(glass(14), px(wall[0] - x)), room = px(wall[1] - x) - left;
    const sort = glass(30), letters = clamp((room - sort - glass(24)) / WORDS, glass(13), 16.5), row = clamp((hintTop - glass(56)) / 4.16, glass(34), 46), lead = row * 1.06, top = hintTop - 3 * row - lead - 2;
    const plates = 236 * (zoom > 1 ? .88 : 1), signs = { x: width - plates - 6, y: 0, w: plates + 6, h: 44 / zoom + 12 };
    const logo = clamp(top - glass(12), glass(40), 84), prize = { w: glass(94), h: glass(94) * SHELF }, shelf = Math.min(left + room, signs.x - 2) - prize.w, logoBox = { x: left, y: Math.max(6, (top - logo) / 2), w: logo * LOGO, h: logo };
    return {
      kind: 'low', picture: { name: 'wide', scale, x, y }, logo: logoBox,
      signs,
      ticket: { x: left + logoBox.w + 10, y: zoom > 1 ? 3 : 8, w: Math.min((top < 74 ? shelf : Math.min(left + room + 60, signs.x - 4)) - left - logoBox.w - 12, 260), h: zoom > 1 ? Math.min(44, top - 6) : 44 },
      lead: { x: left, y: top, w: shelf - left - 4, h: lead }, prize: { x: shelf, y: top + lead - prize.h, ...prize },
      rows: { x: left, y: top + lead, w: room, h: 3 * row }, hint: { x: left, y: hintTop, w: px(sign - x) - left, h: hintHeight },
      row, letters, leadLetters: clamp((shelf - left - glass(34)) / LEAD, glass(16), 23), sort, column: letters * FIRST + glass(14), ledge: 0,
    };
  }
  // The gate keeps its right frame as long as there is room for it, then the list keeps its left edge.
  const x = Math.min(full - seen, seen >= 1920 ? full - seen : full - 1920 + (1920 - seen) * 85 / 480), left = Math.max(16, px(list - x)), room = Math.min(px(wall[1] - x) - left, px(640));
  const row = px(72), lead = px(86), rowsTop = hintTop - 3 * row - px(38), leadTop = rowsTop - lead - px(16), logo = px(253);
  // Larger text takes what is free between the two columns and beside the cup.
  const letters = clamp((room - px(78) - glass(24)) / WORDS, px(32), px(32) * Math.min(zoom, 1.2)), first = zoom > 1 ? room - px(194) : Math.min(px(424), room - px(194));
  return {
    kind: 'wide', picture: { name: 'wide', scale, x, y },
    logo: { x: left + px(8), y: leadTop - logo - px(36), w: logo * LOGO, h: logo },
    signs: { x: width - Math.max(px(700), 400), y: 0, w: Math.max(px(700), 400), h: Math.max(px(165), 78) },
    ticket: { x: left + logo * LOGO + px(40), y: px(92), w: room - logo * LOGO - px(44), h: px(260) },
    lead: { x: left + px(4), y: leadTop, w: first, h: lead }, prize: { x: left + room - px(188), y: leadTop - px(40), w: px(188), h: px(188) * SHELF },
    rows: { x: left, y: rowsTop, w: room, h: 3 * row }, hint: { x: left + px(8), y: hintTop, w: px(sign - x) - left - px(8), h: hintHeight },
    row, letters, leadLetters: clamp((first - px(30)) / LEAD, px(45), px(45) * Math.min(zoom, 1.2)), sort: px(78), column: Math.max(px(292), letters * FIRST + px(20)), ledge: 0,
  };
}

function upright(width: number, height: number, career: boolean, zoom: number): TitleLayout {
  const { size: [full], gate, keystone, ledge: line } = PICTURES.upright, glass = (size: number) => size / zoom, pad = clamp(width * .045, glass(12), 40);
  const finger = 44 / zoom, tight = height * zoom < 700;
  let row = clamp(height * .054, Math.max(finger, 35), 58);
  const ledgeHeight = clamp(height * .03, 18, 34), stripe = clamp(row * .78, 29, 44), foot = career ? row + (tight ? 12 : 20) : tight ? 10 : 18;
  const block = () => ledgeHeight + row * 1.16 + 6 + 3 * row + 8 + stripe + foot;
  // A very slender window gives the list more air instead of stretching the gate.
  const highest = line * width / (gate[1] - gate[0]);
  if (height - block() > highest) row += Math.min(26, (height - block() - highest) / 4.16);
  const ledge = height - block(), sign = zoom > 1 ? 152 : 170, logo = Math.min(clamp((ledge - (tight ? 20 : 26)) * .24, 42, 150), (width - pad - sign - 12) / LOGO), head = logo + (tight ? 12 : 26);
  const scale = Math.max(width / full, ledge / line, Math.min((ledge - head) / (line - keystone), width / (gate[1] - gate[0] + 24)));
  const lead = row * 1.16, top = ledge + ledgeHeight + 2, rowsTop = top + lead + 4, hintTop = rowsTop + 3 * row + 8, room = width - 2 * pad, cup = Math.min(clamp(width * .25, glass(88), 176), (rowsTop - ledge) / .48 / LEDGE_CUP), prize = { w: cup, h: cup * LEDGE_CUP }, sort = clamp(room * .1, glass(24), 64), letters = clamp((room - sort - glass(24)) / WORDS, glass(13), Math.max(27, row * .6));
  const note = { x: pad, y: hintTop + stripe + (foot - row) / 2, w: room, h: row };
  return {
    kind: 'upright', picture: { name: 'upright', scale, x: clamp((gate[0] + gate[1]) / 2 - width / 2 / scale, 0, full - width / scale), y: line - ledge / scale },
    logo: { x: pad, y: tight ? 8 : 16, w: logo * LOGO, h: logo }, signs: { x: width - sign - 6, y: 0, w: sign + 6, h: 44 / zoom + 16 },
    ticket: note, lead: { x: pad - 2, y: top, w: room - prize.w - 2, h: lead }, prize: { x: width - pad - prize.w + 4, y: ledge - prize.h * .52, ...prize },
    rows: { x: pad, y: rowsTop, w: room, h: 3 * row }, hint: { x: pad, y: hintTop, w: room, h: stripe },
    row, letters, leadLetters: clamp((room - prize.w - glass(30)) / LEAD, glass(15), 40), sort, column: letters * FIRST + Math.max(glass(14), room * .04), ledge,
  };
}

/** What stands on the wall and must not be flown over, the armband around the longest word included. */
export function written({ rows, prize, ticket, logo, lead, hint, sort, column, letters }: TitleLayout): Box[] {
  const words = sort ? { ...rows, w: Math.min(rows.w, sort + column + letters * (WORDS - FIRST + .9)) } : rows;
  return [words, prize, ticket, logo, lead, hint];
}

/** Founding a club: the sheet with the form beside the gate, or below it on a phone. `rows` is where the sheet lies. */
export function foundingLayout(width: number, height: number): TitleLayout {
  const none: Box = { x: 0, y: 0, w: 0, h: 0 }, rest = { logo: none, signs: none, ticket: none, lead: none, prize: none, hint: none, row: 44, letters: 16, leadLetters: 22, sort: 0, column: 0 };
  if (width / height < 1.18) {
    const { size: [full], gate, keystone, ledge: line } = PICTURES.upright, ledge = Math.min(height * .36, line * width / (gate[1] - gate[0])), cap = clamp(height * .03, 18, 34);
    const scale = Math.max(width / full, ledge / line, Math.min((ledge - 8) / (line - keystone), width / (gate[1] - gate[0])));
    return { ...rest, kind: 'upright', picture: { name: 'upright', scale, x: clamp((gate[0] + gate[1]) / 2 - width / 2 / scale, 0, full - width / scale), y: line - ledge / scale }, rows: { x: 0, y: ledge + cap, w: width, h: height - ledge - cap }, ledge };
  }
  const { size: [full, tall], gate } = PICTURES.wide, scale = Math.max(height / tall, width / full), x = Math.max(10, width * .02), low = height < 560, top = low ? 50 : 74;
  const wide = clamp(width * (low ? .56 : .46), 380, 760), sheet = { x, y: top, w: wide, h: height - top };
  return { ...rest, kind: low ? 'low' : 'wide', picture: { name: 'wide', scale, x: clamp(gate[0] - (x + wide + 12) / scale, 0, full - width / scale), y: Math.max(0, tall - height / scale) * .8 }, rows: sheet, ledge: 0 };
}
