/**
 * Who a player is: which of the thirteen heads he wears, in which mood it rests, and how new men are dealt so that nobody in a squad
 * looks like anybody else. Pure functions of what is stored about him; how the head is drawn is in features/match/footballer.
 */
import type { Player, PlayerPersonality } from '../models/player.model';
import type { PositionGroup } from '../models/enums';
import { HEAD_BASE, HEAD_SHAPES, PLAYER_HAIR_STYLES, PLAYER_HEADS, PLAYER_MOODS, PlayerLook, PlayerVisualIdentity } from '../models/visual.model';
import { resolvePlayerLook } from './player-appearance';
import type { PlayerStyle } from './player-style';
import { hash32 } from './visual-identity';

/** What the game knows about him beyond his visual identity. All of it may be missing: then he is a man of 26. */
export interface PlayerFacts { age?: number; group?: PositionGroup; physical?: number; pace?: number; personality?: PlayerPersonality }

export const factsOf = (player: Player): PlayerFacts => ({ age: player.age, group: player.positionGroup, physical: player.attributes.physical, pace: player.attributes.pace, personality: player.personality });

/** The heads of tools/blender/figure_faces.json. */
export const FACES = PLAYER_HEADS;
export type FaceId = (typeof FACES)[number];

export const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const step = (x: number, a: number, b: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** A number from 0 to 1 that belongs to a seed and a trait. Hashed twice: the last letters of a text move only the low bits of the first round. */
export const chance = (seed: number, trait: string): number => { let h = hash32(`${seed}|cast-v1|${trait}`); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32; };
export function pick<T>(roll: number, options: readonly (readonly [T, number])[]): T {
  let at = roll * options.reduce((sum, option) => sum + option[1], 0);
  for (const [value, weight] of options) { if (at < weight) return value; at -= weight; }
  return options[options.length - 1][0];
}

export type Weights<T> = readonly (readonly [T, number])[];
export const STYLES = PLAYER_HAIR_STYLES;
export type StyleId = (typeof STYLES)[number];
/** Hair, head or gear that is enough for one man. Everybody gets exactly one such thing, and at most one small one beside it. */
export const LOUD_HAIR: ReadonlySet<StyleId> = new Set<StyleId>(['afro', 'mohawk', 'spikes', 'dreads', 'flat-top', 'bun', 'mane', 'curls', 'curl-fade', 'long', 'waves', 'short-locs', 'band', 'undercut', 'double-buns', 'ponytail', 'braided-ponytail']);
export const LOUD_HEAD: ReadonlySet<FaceId> = new Set<FaceId>(['nose', 'newcomer', 'horse', 'bull']);

/**
 * Catalogue styles that were drawn for women are worn by these men as a shape of their own trade: the number in the save stays. Take a
 * line out and the part of that name, which is in the files as well, is drawn again.
 */
export const AS_MEN: Readonly<Record<string, string>> = { 'twin-braids': 'cornrows', 'double-buns': 'bun', ponytail: 'low-bun', 'braided-ponytail': 'low-bun' };
/** Hair a headband can be worn over. Every other style would be cut in two by it, so the band stays in the dressing room. */
export const BANDED: ReadonlySet<string> = new Set(['bald', 'buzz', 'crop', 'cornrows', 'curls', 'band']);

export interface Whiskers {
  /** A modelled beard, carried from the face it was carved on to this one. */
  beard?: BeardId;
  /** Share of its full length, 0.6 to 1.3. */
  long?: number;
  /** A modelled moustache; it moves with the upper lip. */
  tache?: TacheId;
  stubble?: number;
  /** Down instead of a beard, on the lip or on the chin: painted, `much` of its full colour. */
  fluff?: { at: 'lip' | 'chin'; much: number };
}
export type BeardId = 'beard-full' | 'beard-short' | 'goatee';
/** `tache-trim` is the one of every day; the waxed `tache-curl` is a rare loud thing. */
export type TacheId = 'tache-full' | 'tache-short' | 'tache-curl' | 'tache-trim';

// ---------------------------------------------------------------- colours
/** The eight skins and eight hair colours of the saves in the paint of these figures. Same numbers, same order. */
export const SKINS = ['#f0bb9b', '#e6ae86', '#d39a70', '#b87b52', '#98623f', '#754a34', '#583528', '#3f2820'] as const;
export const HAIRS = ['#1b171c', '#2f1e1a', '#4b2f24', '#71462b', '#9a5f33', '#c8964f', '#dcc593', '#7c2f2a'] as const;

// ---------------------------------------------------------------- head
/** What the eight face forms of today become. The first one is what a look made by hand gets; chance uses them all. */
const FORMS: readonly Weights<FaceId>[] = [
  [['horse', 4], ['keeper', 3], ['model', 2]], [['moon', 4], ['joker', 4], ['bull', 1]], [['captain', 5], ['bull', 3], ['striker', 1]], [['model', 4], ['veteran', 3], ['hawk', 2]],
  [['boy', 3], ['keeper', 3], ['newcomer', 3]], [['striker', 5], ['captain', 2], ['horse', 2]], [['hawk', 3], ['newcomer', 3], ['nose', 3]], [['nose', 3], ['joker', 3], ['bull', 3]],
];
/** The five ways a face rests. Dealt men have theirs stored with the head, so no change of club ever takes it from them. */
export const MOODS = PLAYER_MOODS;
export type MoodId = (typeof MOODS)[number];
/** From here on the stored number names one of the thirteen heads and one of the five moods. */
export { HEAD_BASE, HEAD_SHAPES };
export const headShapeOf = (face: FaceId, mood: MoodId): number => HEAD_BASE + FACES.indexOf(face) + FACES.length * MOODS.indexOf(mood);
export function headOf(shape: number, seed: number, byHand: boolean): FaceId {
  if (shape >= HEAD_BASE) return FACES[(shape - HEAD_BASE) % FACES.length];
  return byHand ? FORMS[shape][0][0] : pick(chance(seed, 'head'), FORMS[shape]);
}
/** The form of before 4.0 that comes closest to a head: what the figures built in code and the drawn faces know. */
const CLASSIC: Record<FaceId, number> = { captain: 2, joker: 1, keeper: 4, veteran: 3, newcomer: 6, striker: 5, boy: 4, nose: 7, hawk: 6, bull: 2, moon: 1, horse: 0, model: 3 };
export const formOf = (shape: number): number => shape < HEAD_BASE ? shape : CLASSIC[headOf(shape, 0, false)];
export function restingMood(shape: number, seed: number): MoodId {
  if (shape >= HEAD_BASE) return MOODS[Math.floor((shape - HEAD_BASE) / FACES.length) % MOODS.length];
  return pick(chance(seed, 'rest'), [['grin', 3], ['cheeky', 3], ['proud', 2.5], ['grumpy', 1.5], ['dreamy', 2]]);
}
/** In which years a head is dealt. Jaws like barn doors do not run about at eighteen, and the boy is no boy for ever. */
export const HEAD_YEARS: Record<FaceId, readonly [from: number, to: number]> = {
  captain: [23, 99], joker: [16, 99], keeper: [22, 99], veteran: [31, 99], newcomer: [16, 29], striker: [20, 99], boy: [16, 24], nose: [16, 99], hawk: [21, 99], bull: [22, 99], moon: [16, 99], horse: [20, 99], model: [16, 99],
};

/** From here on a stored beard is a beard. Before that it is what boys of that age have: down on the lip, or a close shadow. */
export const BEARD_FROM = 21;
/** How a beard number is worn. Which moustache and how long a beard is, is his own affair. */
export function whiskersOf(beard: number, seed: number, face: FaceId, age: number): Whiskers | undefined {
  const roll = chance(seed, 'tache'), much = 0.30 + 0.05 * clamp(age - 16, 0, 4);
  if (age < BEARD_FROM && beard > 1) return beard === 2 ? { fluff: { at: 'lip', much } } : beard === 3 ? { fluff: { at: 'chin', much } } : { stubble: (beard === 4 ? 0.36 : 0.44) + 0.05 * clamp(age - 16, 0, 4) };
  switch (beard) {
    case 1: return { stubble: 0.34 + 0.16 * chance(seed, 'stubble') };
    // The short one is that of every day; a waxed one is the joke of the whole dressing room.
    case 2: return { tache: face === 'moon' || face === 'boy' ? 'tache-trim' : pick<TacheId>(roll, [['tache-trim', 7], ['tache-short', 2], ['tache-full', 1.5], ['tache-curl', 0.8]]) };
    // On the round head a goatee with a moustache would be a cliche out of an old film: there it stands alone.
    case 3: return { beard: 'goatee', tache: face === 'moon' ? undefined : pick<TacheId | undefined>(roll, [['tache-trim', 5], [undefined, 3], ['tache-short', 1.5]]) };
    case 4: return { beard: 'beard-short', tache: pick<TacheId>(roll, [['tache-short', 5], ['tache-trim', 4], ['tache-full', 1.5]]) };
    case 5: return { beard: 'beard-full', tache: 'tache-full', long: 0.75 + 0.45 * chance(seed, 'beard') };
    default: return undefined;
  }
}

/** Beside a headband, a cap or hair that fills the picture nothing else sits in the face, unless somebody has chosen it by hand. */
export const headwear = (look: { gear: Pick<PlayerLook['gear'], 'headwear' | 'facewear'>; hair: Pick<PlayerLook['hair'], 'beard'> }, byHand: boolean, hair: number): PlayerLook['gear']['facewear'] => byHand || look.gear.headwear === 'none' && !LOUD_HAIR.has(STYLES[hair]) && look.hair.beard !== 5 ? look.gear.facewear : 'none';
/**
 * At most two things above the knee, the ones that say most about him first. What he has chosen by hand always stays; what only
 * follows from his seed gives way.
 */
export function calmStyle(style: PlayerStyle, look: PlayerLook, byHand: boolean): PlayerStyle {
  let free = 2 - (look.gear.headwear === 'none' ? 0 : 1) - (look.gear.tape === 'none' ? 0 : 1) - (style.face === 'none' ? 0 : 1);
  const keep = (wears: boolean) => wears && free-- > 0, calm = { ...style };
  if (!byHand && style.face !== 'none' && headwear(look, false, look.hair.style) === 'none') { calm.face = 'none'; free++; }
  if (!keep(style.snood && look.hair.beard !== 5)) calm.snood = false;
  if (!keep(style.thighTape !== 'none')) calm.thighTape = 'none';
  if (!keep(style.gloves)) calm.gloves = false;
  if (!keep(style.wrist !== 'none')) calm.wrist = 'none';
  if (!keep(style.baseLayer !== 'none')) calm.baseLayer = 'none';
  if (!keep(style.earring)) calm.earring = false;
  // Between long socks and shorts a hem of tights would only be one more white stripe.
  if (look.gear.socks === 'over-knee' && !byHand) calm.underShorts = false;
  return calm;
}

// ---------------------------------------------------------------- new players
/** What the eye keeps of a man from ten metres. Two men of one squad must differ in it clearly. */
export interface Impression { face: FaceId; mood: MoodId; hair: number; beard: number; skin: number; color: number; gear: string; /** A waxed or hanging moustache: one of the things one tells about him. */ proudTache?: boolean }
/** Outlines of the styles as they are drawn: styles of one group are hard to tell apart on a head of twelve pixels. */
const OUTLINE: Record<StyleId, string> = {
  bald: 'bare', buzz: 'bare', crop: 'close', cornrows: 'close', 'twin-braids': 'close', 'slick-back': 'close', 'low-bun': 'close', ponytail: 'close', 'braided-ponytail': 'close', 'side-part': 'swept', 'swept-fringe': 'swept', curtains: 'swept', undercut: 'wave', quiff: 'wave', 'flat-top': 'block', mohawk: 'blade', spikes: 'flames',
  'textured-crop': 'rough', 'short-locs': 'rough', 'rope-twists': 'rough', curls: 'ball', afro: 'ball', 'curl-fade': 'ball', dreads: 'long', long: 'long', waves: 'long', band: 'long', mane: 'long', bun: 'knot', 'double-buns': 'knot',
};
const beardKind = (beard: number) => beard < 2 ? 0 : beard < 4 ? beard : 4;
/** Brightness of the hair colours, 0 to 255. */
const BRIGHT = HAIRS.map((hex) => { const n = parseInt(hex.slice(1), 16); return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255); });
/** 0 for twins; from 4 on nobody mixes them up. */
export function difference(a: Impression, b: Impression): number {
  const head = a.face === b.face ? 0 : 3, caps = [a, b].map((one) => one.gear === 'protective-cap'), outline = caps[0] || caps[1] ? caps[0] === caps[1] ? 0 : 3 : a.hair === b.hair ? 0 : OUTLINE[STYLES[a.hair]] === OUTLINE[STYLES[b.hair]] ? 1 : 3;
  const bare = (one: Impression) => one.gear === 'protective-cap' || one.hair === 0, tone = bare(a) || bare(b) ? 0 : Math.min(2, Math.abs(BRIGHT[a.color] - BRIGHT[b.color]) / 60), beard = beardKind(a.beard) === beardKind(b.beard) ? 0 : 2, skin = Math.min(2.4, 0.6 * Math.abs(a.skin - b.skin));
  // Same beard, same skin and same darkness of the hair together: then the same words describe both.
  const alike = beard === 0 && skin < 1 && tone < 0.5 ? 1.5 : 0;
  return head + outline + beard + skin + tone + (a.gear === b.gear ? 0 : 1) + (a.mood === b.mood ? 0 : 0.5) - alike;
}
export function impressionOf(identity: PlayerVisualIdentity, { facewear } = resolvePlayerLook(identity).gear): Impression {
  const worn = headwear({ gear: { headwear: identity.headAccessory, facewear }, hair: { beard: identity.facialHair } }, false, identity.hairStyle);
  return { face: headOf(identity.headShape, identity.seed, false), mood: restingMood(identity.headShape, identity.seed), hair: identity.hairStyle, beard: identity.facialHair, skin: identity.skinTone, color: identity.hairColor, gear: identity.headAccessory !== 'none' ? identity.headAccessory : worn,
    proudTache: identity.facialHair === 2 && ['tache-curl', 'tache-full'].includes(whiskersOf(2, identity.seed, headOf(identity.headShape, identity.seed, false), 30)!.tache!) };
}
/** How many loud and how many small things he has; the aim is one and at most one. */
export function featuresOf(one: Impression): { loud: number; small: number } {
  const hair = STYLES[one.hair], capped = one.gear === 'protective-cap', gear = ['protective-cap', 'headband', 'goggles'].includes(one.gear);
  return { loud: (!capped && LOUD_HAIR.has(hair) ? 1 : 0) + (one.beard === 5 || one.proudTache ? 1 : 0) + (LOUD_HEAD.has(one.face) ? 1 : 0) + (gear ? 1 : 0), small: (one.beard === 3 || one.beard === 4 || one.beard === 2 && !one.proudTache ? 1 : 0) + (one.gear === 'nose-strip' || one.gear === 'eye-black' ? 1 : 0) };
}

/** The six of the title and the hair that belongs to their heads: nobody else gets both together. */
export const TITLE_HAIR: Partial<Record<FaceId, StyleId>> = { captain: 'flat-top', joker: 'curls', keeper: 'bun', veteran: 'mane', newcomer: 'spikes', striker: 'undercut' };
/** What nobody is dealt because it makes a caricature of him, with the reason; null when all is well. */
export function uglyOf(one: Pick<Impression, 'face' | 'hair' | 'beard' | 'color' | 'skin'>, age: number): string | null {
  const name = STYLES[one.hair], hair = AS_MEN[name] ?? name, { face, beard, color, skin } = one;
  if (TITLE_HAIR[face] === hair) return 'looks like a man of the title';
  if ((hair === 'buzz' || hair === 'crop') && color > 4) return 'a bright cap';
  if (hair === 'mohawk' && (face === 'moon' || face === 'bull')) return 'a mohawk on a round head';
  if (hair === 'crop' && face === 'moon' && skin < 4) return 'a bowl on a moon';
  if (hair === 'bald' && age < 26) return 'bald too early';
  if (hair === 'bald' && beard === 2 && (face === 'moon' || face === 'boy')) return 'an egg with a moustache';
  if (hair === 'dreads' && face === 'moon') return 'dreads on a moon';
  if (hair === 'bun' && (face === 'moon' || face === 'joker') && beard < 3) return 'a grandmother with a knot';
  if (face === 'model' && beard < 1 && ['long', 'waves', 'band', 'bun', 'dreads', 'afro'].includes(hair)) return 'a smooth face under long hair';
  return null;
}
/** Long hair is one group, whatever it is called. */
export const isLong = (hair: number): boolean => OUTLINE[STYLES[hair]] === 'long';
/** Beard, skin and hair colour together: who shares all three is described in the same words. */
export const describes = (one: Impression): string => `${beardKind(one.beard)}|${[0, 0, 1, 1, 2, 2, 3, 3][one.skin]}|${one.hair === 0 ? 'bare' : one.color}`;

const fits = (face: FaceId, age: number) => age >= HEAD_YEARS[face][0] && age <= HEAD_YEARS[face][1];
/** Who has more than half of his twenties behind him and a head made of edges. */
const ANGULAR: ReadonlySet<FaceId> = new Set<FaceId>(['captain', 'keeper', 'hawk', 'bull', 'striker', 'veteran']);
function headWeights(facts: PlayerFacts, identity: PlayerVisualIdentity): Weights<FaceId> {
  const { age = 26, group, physical = 60, pace = 60, personality } = facts, strong = clamp((physical - 60) / 25, 0, 1) + (identity.bodyBuild === 'strong' ? 0.7 : 0), light = clamp((pace - 65) / 25, 0, 1) + (identity.bodyBuild === 'slim' ? 0.7 : 0), young = 1 - step(age, 17, 23), old = step(age, 27, 33), back = group === 'DEF' ? 1 : 0, front = group === 'ATT' ? 1 : 0;
  const all: Weights<FaceId> = [
    ['captain', 1 + 1.2 * strong + back + 0.5 * old], ['joker', 1.1 + (personality === 'team-player' ? 1 : 0) + (group === 'MID' ? 0.4 : 0)], ['keeper', 1 + (group === 'GK' ? 1.5 : 0)], ['veteran', 0.6 + 2 * old], ['newcomer', 0.8 + 1.6 * young + 0.6 * light],
    ['striker', 1 + front + (personality === 'flair' ? 0.8 : 0)], ['boy', 0.8 + 3.0 * young], ['nose', 1.1 + 0.3 * light], ['hawk', 1 + (personality === 'driven' || personality === 'volatile' ? 0.8 : 0)], ['bull', 0.6 + 1.4 * strong + 0.5 * back], ['moon', 1 + 0.4 * strong],
    ['horse', 1 + 0.5 * light + (group === 'GK' ? 0.6 : 0)], ['model', 1 + 0.5 * front + (personality === 'flair' ? 0.8 : 0) + (personality === 'professional' ? 0.3 : 0)],
  ];
  // The young have few heads to choose from: their elders leave them some.
  return all.filter(([face]) => fits(face, age)).map(([face, weight]) => [face, weight * (age > 22 && HEAD_YEARS[face][0] === 16 ? 0.7 : 1)] as const);
}
const MOOD_OF: Record<PlayerPersonality, Weights<MoodId>> = {
  professional: [['proud', 3], ['dreamy', 2], ['grin', 2], ['cheeky', 1.5], ['grumpy', 0.8]], driven: [['proud', 3.5], ['grumpy', 2.5], ['cheeky', 1.5], ['grin', 1]], flair: [['cheeky', 4], ['grin', 2], ['proud', 2], ['dreamy', 1.5]],
  'team-player': [['grin', 4], ['dreamy', 2.5], ['cheeky', 1.5], ['proud', 0.8]], volatile: [['grumpy', 3], ['cheeky', 3], ['proud', 1.5], ['grin', 1]],
};
/** At least three open grins for eighteen men and never more than four grim ones. */
function moodFor(roll: number, facts: PlayerFacts, squad: readonly Impression[]): MoodId {
  const count = (mood: MoodId) => squad.filter((one) => one.mood === mood).length;
  if (squad.length % 6 === 5 && count('grin') < (squad.length + 1) / 6) return 'grin';
  return pick(roll, MOOD_OF[facts.personality ?? 'professional'].filter(([mood]) => mood !== 'grumpy' || count('grumpy') < 4).map(([mood, weight]) => [mood, weight * 0.8 ** count(mood)] as const));
}
/** Hair colours by skin: with darker skin most hair is dark and the rest is bleached. Nothing depends on the nation. */
const colorWeights = (skin: number): Weights<number> => skin < 3 ? [[0, 2], [1, 3], [2, 4], [3, 4], [4, 3], [5, 3], [6, 1.6], [7, 1.2]] : skin < 5 ? [[0, 5], [1, 5], [2, 4], [3, 1.4], [4, 0.5], [5, 0.5], [6, 0.3], [7, 0.3]] : [[0, 9], [1, 6], [2, 1.2], [5, 0.8], [6, 0.4], [7, 0.3]];
function hairWeights(skin: number, age: number, face: FaceId, beard: number): Weights<number> {
  const dark = skin > 4 ? 1 : skin > 2 ? 0.5 : 0, grown = age >= 22 && face !== 'boy' && (beard === 1 || beard > 2 || ANGULAR.has(face)) ? 1 : 0, worn: Partial<Record<StyleId, number>> = {
    bald: age < 26 ? 0 : 0.5 + 2.2 * step(age, 26, 36), buzz: 1.6, crop: 2.2, afro: 0.3 + 1.7 * dark, quiff: 2 - dark, mohawk: 0.7, curls: 2, 'side-part': 2.2 - 1.4 * dark, 'flat-top': 1 + 0.6 * dark, dreads: (0.15 + 1.5 * dark) * (face === 'boy' || face === 'model' && beard < 2 || face === 'newcomer' ? 0 : 1), spikes: 0.8 - 0.5 * dark, 'slick-back': 1.5 - 0.7 * dark,
    cornrows: 0.1 + 1.6 * dark, curtains: 1.6 - 1.1 * dark, band: 0.6 * grown, 'curl-fade': 1.2 + dark, undercut: 0.7 - 0.2 * dark, 'short-locs': 0.15 + 1.4 * dark, waves: (1 - 0.6 * dark) * grown, long: (0.8 - 0.5 * dark) * grown, bun: 0.9 * grown, mane: age > 32 ? 1.6 : 0, 'textured-crop': 2, 'rope-twists': 0.1 + 1.4 * dark, 'swept-fringe': 1.7 - 1.1 * dark,
  };
  return STYLES.map((name, id) => [id, worn[name] ?? 0] as const).filter((one) => one[1] > 0);
}
function beardWeights(age: number, face: FaceId): Weights<number> {
  const all: Weights<number> = age < 19 ? [[0, 1]] : age < 22 ? [[0, 12], [1, 5]] : age < 27 ? [[0, 8], [1, 7], [2, 1.2], [3, 1.2], [4, 2.8], [5, 0.7]] : [[0, 6], [1, 7], [2, 1.6], [3, 1.3], [4, 4], [5, 2]];
  return face === 'boy' ? all.filter(([beard]) => beard < 2) : all;
}

/** Least difference between two men of one squad; most men with one head and with one hairstyle; styles that only work once. */
export const APART = 4, MOST_HEADS = 2, MOST_HAIRS = 2, MOST_LONG = 2, MOST_ALIKE = 2;
const ONCE: ReadonlySet<StyleId> = new Set<StyleId>(['spikes', 'undercut', 'mohawk', 'bun', 'mane', 'bald', 'band', 'flat-top']);
/**
 * The look of somebody who is only now coming into the world: fits his age and job, has one thing one remembers, and differs clearly
 * from everybody who is already there. Never call it for a player out of a save. Skin and gear stay as the identity has drawn them.
 */
export function dealIdentity(identity: PlayerVisualIdentity, facts: PlayerFacts, squad: readonly Impression[]): PlayerVisualIdentity {
  const { age = 26 } = facts, heads = headWeights(facts, identity), times = (test: (one: Impression) => boolean) => squad.filter(test).length;
  // What does not change from one attempt to the next is asked once: a world has five hundred men.
  const { gear } = resolvePlayerLook(identity), hairs = new Map<string, Weights<number>>();
  const hairFor = (face: FaceId, beard: number) => { const key = `${face}${beard}`; let weights = hairs.get(key); if (!weights) hairs.set(key, weights = hairWeights(identity.skinTone, age, face, beard)); return weights; };
  let best = identity, least = Infinity;
  for (let attempt = 0; attempt < 900; attempt++) {
    const roll = (trait: string) => chance(identity.seed, `deal-${trait}-${attempt}`), face = pick(roll('head'), heads.map(([id, weight]) => [id, weight * 0.3 ** times((one) => one.face === id)] as const)), beard = pick(roll('beard'), beardWeights(age, face)), mood = moodFor(roll('mood'), facts, squad);
    const made: PlayerVisualIdentity = { ...identity, headShape: headShapeOf(face, mood), hairStyle: pick(roll('hair'), hairFor(face, beard)), hairColor: pick(roll('color'), colorWeights(identity.skinTone)), facialHair: beard,
      // Two padded caps on two smooth faces cannot be told apart: then the second man plays without.
      headAccessory: attempt < 90 ? identity.headAccessory : 'none' };
    const seen = impressionOf(made, gear), near = squad.reduce((low, one) => Math.min(low, difference(one, seen)), Infinity), { loud, small } = featuresOf(seen), hair = STYLES[made.hairStyle];
    const wrong = Math.max(0, APART - near) * 4 + (times((one) => one.face === face) >= MOST_HEADS ? 3 : 0) + (times((one) => one.hair === made.hairStyle) >= (ONCE.has(hair) ? 1 : MOST_HAIRS) ? 3 : 0) + Math.abs(loud - 1) * 2 + Math.max(0, small - 1) * 2 + (made.headAccessory === 'headband' && !BANDED.has(hair) ? 3 : 0)
      + (uglyOf(seen, age) ? 40 : 0) + (isLong(made.hairStyle) && times((one) => isLong(one.hair)) >= MOST_LONG ? 3 : 0) + (times((one) => describes(one) === describes(seen)) >= MOST_ALIKE ? 2.5 : 0);
    if (!wrong) return made;
    if (wrong < least) { least = wrong; best = made; }
  }
  return best;
}
/**
 * For players out of saves of today: skin, hair, hair colour, beard and gear stay untouched, only the head (and with it the mood),
 * which every old save gets new anyway, is chosen so that it suits his years and keeps men with the same hair apart. Call it once per
 * squad when a save is taken over, and store `headShape`.
 */
export function dealFace(identity: PlayerVisualIdentity, facts: PlayerFacts, squad: readonly Impression[]): PlayerVisualIdentity {
  const { age = 26 } = facts, kept = identity.hairStyle, mane = ['waves', 'long', 'bun', 'band'].includes(STYLES[kept]), dealt = moodFor(chance(identity.seed, 'mood'), facts, squad);
  const { gear } = resolvePlayerLook(identity);
  let best = identity, least = Infinity;
  for (const [face, weight] of headWeights(facts, identity)) for (const mood of [dealt, ...MOODS.filter((one) => one !== dealt && one !== 'grumpy')]) {
    const made = { ...identity, headShape: headShapeOf(face, mood) }, seen = impressionOf(made, gear), near = squad.reduce((low, one) => Math.min(low, difference(one, seen)), Infinity), { loud } = featuresOf(seen), again = squad.filter((one) => one.face === face).length;
    const wrong = Math.max(0, APART - near) * 4 + Math.max(0, again - MOST_HEADS + 1) * 3 + Math.max(0, loud - 1) * 1.5 + (face === 'boy' && (kept === 27 || mane || identity.facialHair > 1) ? 6 : 0) + (mane && !ANGULAR.has(face) && !identity.facialHair ? 2 : 0) + (mood === dealt ? 0 : 0.8) + (uglyOf(seen, 99) ? 9 : 0) + 1.6 * chance(identity.seed, `take-${face}`) / Math.max(0.2, weight);
    if (wrong < least) { least = wrong; best = made; }
  }
  return best;
}
export function recastSquad(men: readonly { visuals: PlayerVisualIdentity; facts: PlayerFacts }[], mates: readonly Impression[] = []): PlayerVisualIdentity[] {
  const seen = [...mates], dealt = men.map((): PlayerVisualIdentity | null => null);
  // Who has the fewest heads to choose from chooses first.
  const order = men.map((_, i) => i).sort((a, b) => (men[a].facts.age ?? 26) - (men[b].facts.age ?? 26) || a - b);
  for (const i of order) { dealt[i] = dealFace(men[i].visuals, men[i].facts, seen); seen.push(impressionOf(dealt[i]!)); }
  return dealt as PlayerVisualIdentity[];
}

/** Deals a whole new squad, one man after the other. Never for players out of a save. */
export function dealSquad(players: readonly Player[]): void {
  const seen: Impression[] = [];
  for (const player of players) { player.visuals = dealIdentity(player.visuals, factsOf(player), seen); seen.push(impressionOf(player.visuals)); }
}
/** Deals one new man among those he will stand beside. */
export function dealNewcomer(player: Player, mates: readonly Player[] = []): void {
  player.visuals = dealIdentity(player.visuals, factsOf(player), mates.map((mate) => impressionOf(mate.visuals)));
}
/**
 * Takes over the squad of a save from before 4.0: whoever still has one of the eight old forms gets a head, chosen so that he differs
 * from his mates. Nothing else of him changes, and whoever has his head keeps it, so a second call does nothing.
 */
export function recastPlayers(players: readonly Player[]): void {
  const old = players.filter((player) => player.visuals.headShape < HEAD_BASE);
  if (!old.length) return;
  const seen = players.filter((player) => player.visuals.headShape >= HEAD_BASE).map((player) => impressionOf(player.visuals));
  recastSquad(old.map((player) => ({ visuals: player.visuals, facts: factsOf(player) })), seen).forEach((visuals, i) => { old[i].visuals = visuals; });
}
