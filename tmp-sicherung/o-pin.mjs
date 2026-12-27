// tmp/o-pin.ts
import { createHash } from "node:crypto";

// src/app/models/visual.model.ts
var PLAYER_HAIR_STYLES = [
  "bald",
  "buzz",
  "crop",
  "afro",
  "quiff",
  "bun",
  "mohawk",
  "curls",
  "side-part",
  "ponytail",
  "flat-top",
  "dreads",
  "spikes",
  "long",
  "slick-back",
  "cornrows",
  "curtains",
  "band",
  "curl-fade",
  "undercut",
  "short-locs",
  "twin-braids",
  "low-bun",
  "waves",
  "textured-crop",
  "rope-twists",
  "swept-fringe",
  "double-buns",
  "braided-ponytail"
];

// src/app/core/util.ts
var Rng = class {
  state;
  constructor(seed = Date.now() >>> 0) {
    this.state = seed >>> 0;
  }
  /** Serializable state used by deterministic match checkpoints. */
  snapshot() {
    return this.state >>> 0;
  }
  restore(state) {
    this.state = state >>> 0;
  }
  /** Float in [0, 1). */
  next() {
    this.state |= 0;
    this.state = this.state + 1831565813 | 0;
    let t = Math.imul(this.state ^ this.state >>> 15, 1 | this.state);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  /** Integer in [min, max] inclusive. */
  int(min, max) {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
  float(min, max) {
    return this.next() * (max - min) + min;
  }
  bool(probabilityTrue = 0.5) {
    return this.next() < probabilityTrue;
  }
  pick(items) {
    return items[Math.floor(this.next() * items.length)];
  }
  /** Fisher-Yates shuffle (returns a new array). */
  shuffle(items) {
    const arr = items.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  /** Standard normal sample (Box–Muller) scaled to a real standard deviation. */
  normal(mean, deviation) {
    return mean + Math.sqrt(-2 * Math.log(Math.max(1e-9, this.next()))) * Math.cos(2 * Math.PI * this.next()) * deviation;
  }
  /** Approximate normal distribution via averaging (mean, spread). */
  gaussian(mean, spread) {
    const r = (this.next() + this.next() + this.next()) / 3;
    return mean + (r - 0.5) * 2 * spread;
  }
};

// src/app/core/visual-identity.ts
var BOOT_COLORS = ["#f4f4df", "#141727", "#ff4f78", "#37d8ff", "#ffd34e", "#54f28b", "#e55bff", "#ff9f43", "#b7c4e8", "#d4ff63", "#ef8354", "#8d6cff"];
function hash32(value) {
  const text2 = String(value);
  let hash = 2166136261;
  for (let index = 0; index < text2.length; index++) {
    hash ^= text2.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
function createPlayerVisualIdentity(playerId, salt = 0) {
  const seed = hash32(`${playerId}|appearance|${salt}`);
  const rng = new Rng(seed);
  const wristTape = rng.pick(["none", "none", "none", "left", "right", "both"]);
  const accessoryRoll = rng.int(0, 99);
  const extendedHair = hash32(`${seed}|extended-hair`);
  return {
    seed,
    skinTone: rng.int(0, 7),
    headShape: rng.int(0, 7),
    hairStyle: legacyOrExtendedHair(rng.int(0, 17), extendedHair),
    hairColor: rng.int(0, 7),
    facialHair: rng.int(0, 5),
    bodyBuild: rng.pick(["slim", "average", "average", "strong"]),
    bootStyle: rng.int(0, 11),
    bootColor: BOOT_COLORS[rng.int(0, BOOT_COLORS.length - 1)],
    longSleeves: rng.bool(0.22),
    wristTape,
    headAccessory: accessoryRoll < 7 ? "headband" : accessoryRoll < 9 ? "protective-cap" : "none",
    goalkeeperGloves: rng.int(0, 5),
    portraitSeed: `pitch-legends-${playerId}-${seed.toString(36)}`
  };
}
function legacyOrExtendedHair(legacy, roll) {
  return roll % 4 === 0 ? 18 + (roll >>> 2) % (PLAYER_HAIR_STYLES.length - 18) : legacy;
}

// src/app/core/player-style.ts
var ACCENTS = ["#f6f1df", "#101820", "#f5d042", "#ff5a5f", "#4be3c1", "#7b6cff", "#ff9f1c", "#e6edf3"];
function pick(roll, options) {
  const total = options.reduce((sum, option) => sum + option[1], 0);
  let at = roll % total;
  for (const [value, weight] of options) {
    if (at < weight) return value;
    at -= weight;
  }
  return options[0][0];
}
function createPlayerStyle(identity) {
  const roll = (trait) => hash32(`${identity.seed}|style-v1|${trait}`);
  const build = identity.bodyBuild;
  return {
    frame: build === "strong" ? pick(roll("frame"), [["powerful", 6], ["compact", 3], ["balanced", 1]]) : build === "slim" ? pick(roll("frame"), [["lean", 7], ["balanced", 3]]) : pick(roll("frame"), [["balanced", 6], ["lean", 2], ["powerful", 1], ["compact", 1]]),
    shirt: pick(roll("shirt"), [["tucked", 6], ["loose", 4]]),
    baseLayer: identity.longSleeves ? "none" : pick(roll("base"), [["none", 15], ["black", 2], ["white", 2], ["trim", 1]]),
    socks: pick(roll("socks"), [["high", 7], ["low", 2], ["over-knee", 1]]),
    ankleTape: roll("ankle") % 4 === 0,
    underShorts: roll("under") % 5 === 0,
    wrist: identity.wristTape !== "none" ? "none" : pick(roll("wrist"), [["none", 7], ["sweatband", 2], ["double-sweatband", 1]]),
    gloves: roll("gloves") % 14 === 0,
    snood: roll("snood") % 19 === 0,
    face: pick(roll("face"), [["none", 26], ["goggles", 1], ["nose-strip", 2], ["eye-black", 2]]),
    earring: roll("ear") % 7 === 0,
    thighTape: pick(roll("tape"), [["none", 12], ["left", 1], ["right", 1]]),
    boots: pick(roll("boots") + identity.bootStyle, [["classic", 3], ["stripes", 3], ["two-tone", 2], ["neon-sole", 2], ["collar", 2]]),
    accent: ACCENTS[roll("accent") % ACCENTS.length],
    // One player in six and one in twelve. Rolls of their own, so no other trait of an existing player changes.
    tattoo: pick(roll("ink"), [["none", 25], ["compass", 1], ["branch", 1], ["peaks", 1], ["feather", 1], ["band", 1]]),
    scar: pick(roll("scar"), [["none", 33], ["brow", 1], ["cheek", 1], ["knee", 1]])
  };
}

// tmp/o-pin.ts
var KEYS = ["frame", "shirt", "baseLayer", "socks", "ankleTape", "underShorts", "wrist", "gloves", "snood", "face", "earring", "thighTape", "boots", "accent"];
var text = Array.from({ length: 400 }, (_, i) => {
  const style = createPlayerStyle(createPlayerVisualIdentity(`pinned-${i}`));
  return KEYS.map((key) => style[key]).join("|");
}).join("\n");
console.log(createHash("sha256").update(text).digest("hex").slice(0, 16), hash32(text));
