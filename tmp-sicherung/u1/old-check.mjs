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

// src/app/models/match.model.ts
var EMPTY_MATCH_COMMAND = {
  moveX: 0,
  moveY: 0,
  aimX: 0,
  aimY: 0,
  sprint: false,
  pass: false,
  through: false,
  lob: false,
  shoot: false,
  skill: false,
  switchPlayer: false,
  keeperRush: false,
  jockey: false,
  ultimate: false,
  modifier: false,
  request: false,
  pickX: 0,
  pickY: 0,
  tacticX: 0,
  tacticY: 0,
  pause: false,
  device: "ai",
  curl: 0
};

// tools/challenge-players.ts
var SKILLS = ["blind", "sensible", "good"];
var TECHNIQUES = {
  finishing: {
    sensible: { distance: 15, hold: 26, aim: 0.75, finesse: false, sprint: false, off: [2.5, 8, 0.2] },
    good: { distance: 13, hold: 28, aim: 0.85, finesse: false, sprint: true, off: [1.5, 5, 0.12] }
  },
  freekick: {
    sensible: { distance: 0, hold: 28, aim: 0.75, finesse: false, sprint: false, corner: -1, off: [0, 8, 0.2] },
    good: { distance: 0, hold: 32, aim: 0.85, finesse: true, sprint: false, corner: -1, off: [0, 5, 0.12] }
  },
  penalty: {
    sensible: { distance: 0, hold: 24, aim: 0.75, finesse: false, sprint: false, off: [0, 8, 0.2] },
    good: { distance: 0, hold: 14, aim: 0.85, finesse: false, sprint: false, off: [0, 5, 0.12] }
  }
};
var unit = (value) => Math.max(-1, Math.min(1, value));
function challengePlayer(id2, skill, seed, technique) {
  const rng = new Rng(seed * 7919 + 13);
  let epoch = -1, wait = 0, held = 0, hold = 0, aimX = 1, aimY = 0, distance = 0, corner = 0, passes = 0;
  const command = (part) => ({ ...EMPTY_MATCH_COMMAND, device: "keyboard", ...part });
  const strike = (match) => {
    const plan = technique ?? (skill === "blind" ? void 0 : TECHNIQUES[id2][skill]);
    const mid = match.pitch.width / 2, length = match.pitch.length;
    const me = match.actors.find((actor) => actor.player.id === match.selectedPlayerId);
    if (match.teleportEpoch !== epoch) {
      epoch = match.teleportEpoch;
      wait = 20 + rng.float(0, 40);
      held = 0;
      hold = Math.round(plan ? Math.max(3, plan.hold + rng.normal(0, plan.off[1])) : rng.float(4, 54));
      distance = plan ? plan.distance + rng.normal(0, plan.off[0]) : 99;
      corner = plan ? unit(plan.aim + rng.normal(0, plan.off[2])) * (plan.corner ?? (rng.bool() ? 1 : -1)) : 0;
    }
    const mine = match.ball.ownerId === me?.player.id, waiting = match.rule.phase !== "playing" && match.rule.phase !== "advantage";
    if (!me || !mine && !waiting || held > hold) return command({});
    if (--wait > 0) return command({});
    const dx = length - me.x, dy = mid - me.y;
    if (!waiting && !held && plan && Math.hypot(dx, dy) > distance) return command({ moveX: 1, moveY: unit(dy / 12), aimX: 1, sprint: plan.sprint && Math.hypot(dx, dy) > distance + 4 });
    if (!held && plan && !waiting) {
      const keeper = match.actors.find((actor) => actor.active && actor.side !== me.side && actor.player.positionGroup === "GK");
      if (keeper && Math.abs(keeper.y - mid) > 0.3) corner = -Math.sign(keeper.y - mid) * Math.abs(corner);
    }
    held++;
    return command({ moveX: plan && !waiting ? 0.5 : 0, aimX: plan ? 1 : 0, aimY: corner, shoot: held <= hold, skill: !!plan?.finesse });
  };
  const slalom = (match) => {
    const me = match.actors.find((actor) => actor.player.id === match.selectedPlayerId), mid = match.pitch.width / 2, mine = match.ball.ownerId === me.player.id;
    if (!mine) {
      held = 0;
      return command({ moveX: unit(match.ball.x - me.x), moveY: unit(match.ball.y - me.y), sprint: true });
    }
    const next = Math.ceil((me.x - 34) / 8.5), room = match.pitch.length - me.x;
    const cone = mid + (next % 2 ? 4 : -4), side = next % 2 ? -1 : 1;
    const lane = skill === "blind" || next > 5 || next < 0 ? mid : cone + side * (skill === "good" ? 3 : 5.5);
    if (room < (skill === "good" ? 24 : 16)) {
      hold ||= 12 + Math.round(rng.float(0, 10));
      if (++held <= hold) return command({ moveX: 1, aimX: 1, shoot: true });
      held = 0;
      hold = 0;
      return command({ moveX: 1, aimX: 1 });
    }
    return command({ moveX: 1, moveY: unit((lane - me.y) / 3), sprint: skill !== "sensible" });
  };
  const passing = (match) => {
    const me = match.actors.find((actor) => actor.player.id === match.selectedPlayerId), mine = match.ball.ownerId === me.player.id;
    if (!mine) {
      held = 0;
      wait = skill === "good" ? 6 + rng.float(0, 8) : skill === "sensible" ? 18 + rng.float(0, 24) : 20 + rng.float(0, 60);
      return skill === "blind" || match.ball.ownerId ? command({}) : command({ moveX: unit(match.ball.x - me.x), moveY: unit(match.ball.y - me.y) });
    }
    const rivals = match.actors.filter((actor) => actor.active && actor.side !== me.side);
    if (!held && --wait > 0) {
      if (skill === "blind") return command({});
      const near = rivals.reduce((best, actor) => Math.hypot(actor.x - me.x, actor.y - me.y) < Math.hypot(best.x - me.x, best.y - me.y) ? actor : best);
      const gap = Math.hypot(near.x - me.x, near.y - me.y);
      return gap < (skill === "good" ? 6 : 3.5) ? command({ moveX: (me.x - near.x) / gap, moveY: (me.y - near.y) / gap }) : command({});
    }
    if (!held) {
      hold = skill === "blind" ? 4 + Math.round(rng.float(0, 30)) : 6 + Math.round(rng.float(0, 8));
      if (skill !== "blind") {
        let best = -Infinity;
        for (const mate of match.actors) {
          if (!mate.active || mate === me || mate.side !== me.side || skill === "good" && match.isOffside(mate, me)) continue;
          const x2 = mate.x - me.x, y = mate.y - me.y, gap = Math.hypot(x2, y) || 1;
          let value = Math.min(...rivals.map((actor) => Math.hypot(actor.x - mate.x, actor.y - mate.y))) - gap * 0.1;
          if (skill === "good") for (const actor of rivals) {
            const along = ((actor.x - me.x) * x2 + (actor.y - me.y) * y) / gap, off = Math.abs((actor.x - me.x) * y - (actor.y - me.y) * x2) / gap;
            if (along > 0 && along < gap && off < 2.5) value -= 12;
          }
          if (value > best) {
            best = value;
            aimX = x2 / gap;
            aimY = y / gap;
          }
        }
        const turn = rng.normal(0, skill === "good" ? 0.05 : 0.18), x = aimX;
        aimX = x * Math.cos(turn) - aimY * Math.sin(turn);
        aimY = x * Math.sin(turn) + aimY * Math.cos(turn);
      }
      passes++;
    }
    if (++held <= hold) return command({ pass: true, ...skill === "blind" ? {} : { aimX, aimY, moveX: aimX * 0.3, moveY: aimY * 0.3 } });
    held = 0;
    wait = 30;
    return command(skill === "blind" ? {} : { aimX, aimY });
  };
  return id2 === "slalom" ? slalom : id2 === "passing" ? passing : strike;
}

// tmp/u1/old-check.ts
var E = await import(process.argv[2]);
var [people, id] = [Number(process.argv[3]), process.argv[4]];
var d = E.CHALLENGES.find((c) => c.id === id);
for (const skill of SKILLS) {
  const s = [];
  for (let p = 1; p <= people; p++) {
    const { home, away } = E.createPracticeTeams(d.seed);
    const m = new E.ArcadeMatch(home, away, { mode: "play", controllerMode: "human", seed: d.seed, controlledTeamId: home.id, halfMinutes: 8, difficulty: "normal", assist: "balanced", weather: "clear", inputDevice: "keyboard", camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
    const c = new E.ChallengeController(d, m), act = challengePlayer(id, skill, p);
    c.start();
    for (let i = 0; i < 24e3 && !c.done; i++) {
      m.step(1 / 60, act(m));
      c.afterStep();
    }
    s.push(c.outcome().score);
  }
  const low = d.lowerIsBetter, pct = (n) => (s.filter((v) => low ? v <= n : v >= n).length / people * 100).toFixed(0).padStart(4) + " %";
  console.log("OLD", id.padEnd(10), skill.padEnd(9), "mean", (s.reduce((a, b) => a + b, 0) / people).toFixed(2), "bronze/silver/gold", d.medals.map(pct).join(""));
}
