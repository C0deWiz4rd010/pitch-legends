import { Player } from '../models/player.model';
import { HEAD_BASE, HEAD_SHAPES, PlayerLook, PlayerVisualIdentity, PLAYER_HAIR_STYLES, RunStyle } from '../models/visual.model';
import { dealIdentity, impressionOf } from './player-casting';
import { createPlayerStyle } from './player-style';
import { BOOT_LOOKS } from './rpg/equipment';
import { createPlayerVisualIdentity, hairByChance, hash32 } from './visual-identity';
import { HAIR_CATALOG, HairFamily } from '../data/player-look-catalog';

/** The paint of the figures; SKINS and HAIRS in player-casting.ts are the same (the modules import each other, so both are written out). */
export const SKIN_COLORS = ['#f0bb9b', '#e6ae86', '#d39a70', '#b87b52', '#98623f', '#754a34', '#583528', '#3f2820'];
export const HAIR_COLORS = ['#1b171c', '#2f1e1a', '#4b2f24', '#71462b', '#9a5f33', '#c8964f', '#dcc593', '#7c2f2a'];
export const BODY_FRAMES = ['lean', 'balanced', 'powerful', 'compact'] as const;
export const PLAYER_HEIGHT_MIN = 169;
export const PLAYER_HEIGHT_MAX = 193;
const HEIGHT_RANGE = PLAYER_HEIGHT_MAX - PLAYER_HEIGHT_MIN + 1;
export const RUN_STYLES = ['tight', 'balanced', 'wide'] as const;
export const BOOT_STYLES = ['classic', 'stripes', 'two-tone', 'neon-sole', 'collar'] as const;
export const SOCK_STYLES = ['high', 'low', 'over-knee'] as const;
export const FACE_WEAR = ['none', 'goggles', 'nose-strip', 'eye-black'] as const;
export const HEAD_WEAR = ['none', 'headband', 'protective-cap'] as const;
export const WRIST_TAPE = ['none', 'left', 'right', 'both'] as const;

export type LookGroup = Exclude<keyof PlayerLook, 'version'>;
export const LOOK_GROUPS: readonly LookGroup[] = ['face', 'hair', 'body', 'gear', 'motion'];

export function createPlayerLook(identity: PlayerVisualIdentity): PlayerLook {
  const style = createPlayerStyle(identity);
  const roll = (trait: string) => hash32(`${identity.seed}|look-v1|${trait}`);
  const index = (value: number, count: number, trait: string) =>
    Number.isInteger(value) && value >= 0 && value < count ? value : roll(trait) % count;
  return {
    version: 1,
    face: {
      shape: index(identity.headShape, HEAD_SHAPES, 'shape'), skin: index(identity.skinTone, SKIN_COLORS.length, 'skin'), nose: roll('nose') % 4,
      eyes: roll('eyes') % 4, brows: roll('brows') % 4, detailSeed: roll('details'),
    },
    hair: {
      style: index(identity.hairStyle, PLAYER_HAIR_STYLES.length, 'hair'),
      color: index(identity.hairColor, HAIR_COLORS.length, 'hair-color'), beard: index(identity.facialHair, 6, 'beard'),
    },
    body: { frame: style.frame, heightCm: PLAYER_HEIGHT_MIN + hash32(`${identity.seed}|footballer-3d-v1`) % HEIGHT_RANGE },
    gear: {
      shirt: style.shirt, socks: style.socks, longSleeves: identity.longSleeves === true, underShorts: style.underShorts,
      headwear: HEAD_WEAR.includes(identity.headAccessory) ? identity.headAccessory : 'none',
      tape: WRIST_TAPE.includes(identity.wristTape) ? identity.wristTape : 'none', boot: style.boots,
      bootColor: /^#[0-9a-f]{6}$/i.test(identity.bootColor) ? identity.bootColor : '#171b22',
      gloves: index(identity.goalkeeperGloves, 6, 'gloves'), facewear: style.face,
    },
    motion: { run: RUN_STYLES[roll('run') % RUN_STYLES.length] },
  };
}

export function normalizePlayerLook(value: unknown, fallback: PlayerLook): PlayerLook {
  if (!value || typeof value !== 'object' || (value as Partial<PlayerLook>).version !== 1) return fallback;
  const look = value as Partial<PlayerLook>;
  const bootColor = look.gear?.bootColor;
  const height = look.body?.heightCm;
  const index = (input: unknown, size: number, other: number) =>
    typeof input === 'number' && Number.isInteger(input) && input >= 0 && input < size ? input : other;
  const option = <T>(input: unknown, list: readonly T[], other: T): T => list.includes(input as T) ? input as T : other;
  return {
    version: 1,
    face: {
      shape: index(look.face?.shape, HEAD_SHAPES, fallback.face.shape),
      skin: index(look.face?.skin, SKIN_COLORS.length, fallback.face.skin),
      nose: index(look.face?.nose, 4, fallback.face.nose),
      eyes: index(look.face?.eyes, 4, fallback.face.eyes),
      brows: index(look.face?.brows, 4, fallback.face.brows),
      detailSeed: index(look.face?.detailSeed, 2 ** 32, fallback.face.detailSeed),
    },
    hair: {
      style: index(look.hair?.style, PLAYER_HAIR_STYLES.length, fallback.hair.style),
      color: index(look.hair?.color, HAIR_COLORS.length, fallback.hair.color),
      beard: index(look.hair?.beard, 6, fallback.hair.beard),
    },
    body: {
      frame: option(look.body?.frame, BODY_FRAMES, fallback.body.frame),
      heightCm: typeof height === 'number' && Number.isInteger(height) && height >= PLAYER_HEIGHT_MIN && height <= PLAYER_HEIGHT_MAX
        ? height : fallback.body.heightCm,
    },
    gear: {
      shirt: option(look.gear?.shirt, ['loose', 'tucked'], fallback.gear.shirt),
      socks: option(look.gear?.socks, SOCK_STYLES, fallback.gear.socks),
      longSleeves: typeof look.gear?.longSleeves === 'boolean' ? look.gear.longSleeves : fallback.gear.longSleeves,
      underShorts: typeof look.gear?.underShorts === 'boolean' ? look.gear.underShorts : fallback.gear.underShorts,
      headwear: option(look.gear?.headwear, HEAD_WEAR, fallback.gear.headwear),
      tape: option(look.gear?.tape, WRIST_TAPE, fallback.gear.tape),
      boot: option(look.gear?.boot, BOOT_STYLES, fallback.gear.boot),
      bootColor: typeof bootColor === 'string' && /^#[0-9a-f]{6}$/i.test(bootColor) ? bootColor.toLowerCase() : fallback.gear.bootColor,
      gloves: index(look.gear?.gloves, 6, fallback.gear.gloves),
      facewear: option(look.gear?.facewear, FACE_WEAR, fallback.gear.facewear),
    },
    motion: { run: option<RunStyle>(look.motion?.run, RUN_STYLES, fallback.motion.run) },
  };
}

export function resolvePlayerLook(identity: PlayerVisualIdentity, override?: PlayerLook, equipmentLook?: string): PlayerLook {
  const base = createPlayerLook(identity);
  const look = normalizePlayerLook(override, base);
  const bootColor = BOOT_LOOKS.find(option => option.id === equipmentLook)?.color;
  return bootColor ? { ...look, gear: { ...look.gear, bootColor } } : look;
}

export function rollPlayerLook(
  seed: number,
  current?: PlayerLook,
  groups: readonly LookGroup[] = LOOK_GROUPS,
  options: { hairFamily?: HairFamily; varyFromCurrent?: boolean } = {},
): PlayerLook {
  const identity = createPlayerVisualIdentity(`builder-${seed}`);
  const rolled = createPlayerLook(identity);
  const vary = options.varyFromCurrent !== false;
  const heads = HEAD_SHAPES - HEAD_BASE, head = hash32(`${seed}|head`) % heads;
  rolled.face.shape = HEAD_BASE + head;
  if (groups.includes('hair')) {
    const family = options.hairFamily;
    const choices = family ? HAIR_CATALOG.filter(cut => cut.family === family) : HAIR_CATALOG;
    const ids = choices.map(cut => cut.id), roll = hash32(`${seed}|all-hair`);
    const style = hairByChance(ids[roll % ids.length], roll, ids);
    rolled.hair.style = vary && style === current?.hair.style ? hairByChance(ids[(ids.indexOf(style) + 1) % ids.length], roll, ids.filter(id => id !== style)) : style;
    // A whole new man is dealt like a new player: head, hair and beard have to suit each other.
    if (!family && groups.includes('face')) {
      const before = current ? [impressionOf({ ...identity, headShape: current.face.shape, hairStyle: current.hair.style, hairColor: current.hair.color, facialHair: current.hair.beard, skinTone: current.face.skin })] : [];
      const dealt = dealIdentity(identity, { age: 19 + hash32(`${seed}|age`) % 17 }, before);
      rolled.face.shape = dealt.headShape;
      Object.assign(rolled.hair, { style: dealt.hairStyle, color: dealt.hairColor, beard: dealt.facialHair });
    }
    if (family && rolled.gear.headwear === 'protective-cap') rolled.gear.headwear = 'none';
  }
  if (!current) return rolled;
  if (vary && rolled.face.shape === current.face.shape) rolled.face.shape = HEAD_BASE + (rolled.face.shape - HEAD_BASE + 1) % heads;
  if (vary && rolled.body.frame === current.body.frame) rolled.body.frame = BODY_FRAMES[(BODY_FRAMES.indexOf(rolled.body.frame) + 1) % BODY_FRAMES.length];
  if (vary && rolled.motion.run === current.motion.run) rolled.motion.run = RUN_STYLES[(RUN_STYLES.indexOf(rolled.motion.run) + 1) % RUN_STYLES.length];
  if (!groups.includes('hair') && current.hair.style !== 0 && current.gear.headwear !== 'protective-cap' &&
      rolled.gear.headwear === 'protective-cap') rolled.gear.headwear = current.gear.headwear;
  return {
    version: 1,
    face: groups.includes('face') ? rolled.face : current.face,
    hair: groups.includes('hair') ? rolled.hair : current.hair,
    body: groups.includes('body') ? rolled.body : current.body,
    gear: groups.includes('gear') ? rolled.gear : current.gear,
    motion: groups.includes('motion') ? rolled.motion : current.motion,
  };
}

export function setPlayerAppearance(player: Player, look: PlayerLook | null): void {
  if (look) player.appearanceOverride = normalizePlayerLook(look, createPlayerLook(player.visuals));
  else delete player.appearanceOverride;
}
