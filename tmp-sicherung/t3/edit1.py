import re,io
R='C:/Meine Projekte/pitch-legends/src/app/'
def sub(path, pairs):
    p=R+path; s=open(p,encoding='utf-8',newline='').read(); crlf='\r\n' in s; s=s.replace('\r\n','\n')
    for a,b in pairs:
        assert s.count(a)==1,(path,s.count(a),a[:80])
        s=s.replace(a,b)
    if crlf: s=s.replace('\n','\r\n')
    open(p,'w',encoding='utf-8',newline='').write(s)
sub('core/football/ai/style.ts',[("style.block >= 1 && t.mentality !== 'defensive'","style.block >= 1")])
sub('models/match.model.ts',[("      tricksSeen?: Record<string, Partial<Record<PlayerActionState, number>>>;\n","""      tricksSeen?: Record<string, Partial<Record<PlayerActionState, number>>>;
      /** Per attacking side: down which flank its attacks come, -1 (left) to 1 (right) in the direction of attack; missing means 0 (see `ai/flank.ts`). */
      flankHeat?: Record<Side, number> & { /** The attack that is under way and how far it has been counted. */ attack?: { side: Side; stage: number } | null; /** What the player has been told. */ told?: string[] };
""")])
sub('core/football/tuning.ts',[("  settled: {\n","""  /** What the style of a side (`ai/style.ts`) is worth in its decisions. Values of a pass are in expected threat: a good one is worth about 0.01. */
  style: {
    /** Short passing: what each metre beyond the free length costs. Direct passing: what each metre forward is worth. */
    freeLength: 13,
    perMetre: 0.0004,
    perMetreForward: 0.0001,
    /** Patience: a ball back or square to a man with room around him (m). */
    recycle: 0.004,
    recycleRoom: 5,
    /** After winning the ball: for so many ticks, as long as at most so many opponents are behind it, forward balls gain per metre, and how often they go into the run. */
    breakTicks: 240,
    breakMen: 7,
    breakPerMetre: 0.0004,
    breakThrough: 0.6,
    /** A wide man in the attacking half, how much further from goal a cross is played, and how often he crosses although another ball is on. */
    wingPass: 0.006,
    wingCross: 8,
    wingEarly: 0.5,
    /** Room behind a high line: the ball for a man on that line, and how much more often it is played into his run. */
    behindLine: 0.004,
    behindThrough: 0.25,
    /** A deep back line stays this far (m) from its own goal as long as the ball is further away; a low block is this much shorter (m). */
    lineFloor: 13,
    blockShorter: 8,
    /** The man left up: so far (m) ahead of the ball, at most on the half-way line. */
    outlet: 16,
  },
  /** Players with one strength (`ai/strengths.ts`): from so many points above his own and his team's average it counts, and here it counts in full. */
  star: {
    from: 5,
    full: 16,
    /** Overall points above the team from which the others look for him, up to full, and what that adds to a pass to him. */
    standsOutFrom: 3,
    standsOutBy: 10,
    wanted: 0.0012,
    /** Dribbler: more wish to take a man on, a lane towards one who stands alone is worth so many metres of room, and he rather keeps it. */
    flair: 0.9,
    duelLane: 3,
    keepsIt: 0.0015,
    /** Runner: so far (m) further ahead without the ball. */
    runAhead: 4,
    /** Playmaker: sees men so much further away (m) and lets go sooner. */
    sees: 10,
    letsGo: 0.0015,
    /** Finisher: how much sooner he shoots. */
    shootsSooner: 0.012,
    /** Target man: how much he draws a cross. */
    drawsCross: 0.45,
  },
  /** Which flank the attacks come down (`ai/flank.ts`). */
  flank: {
    /** An attack counts from this depth (share of the length) on, and again from here; and it is wide this far from the middle (1 is the touchline). */
    third: 0.667,
    box: 0.84,
    wide: 0.34,
    /** How much one of them counts, and over how many football minutes it is forgotten. */
    weight: 0.17,
    minutes: 10,
    /** From here on the defence reacts, and here in full. */
    notices: { easy: Infinity, normal: 0.5, hard: 0.36 } as Record<Difficulty, number>,
    full: 0.85,
    /** The whole side goes so far (m) further over, the far full-back half of it; one midfielder goes this share of the way to that flank and drops off (m). */
    shift: 4,
    farShare: 0.5,
    tuckIn: 0.35,
    tuckBack: 2.5,
  },
  settled: {
""")])
sub('core/football/ai/attack.ts',[
("import { MATCH_TUNING as T } from '../tuning';\n","import { MATCH_TUNING as T } from '../tuning';\nimport { NO_STRENGTHS, Strengths, strengthsOf } from './strengths';\n"),
("""export function attackStyle(actor: ArcadeActor): AttackStyle {
  return STYLES[actor.player.personality] ?? STYLES.professional;
}
""","""/** Character, and on top of it what he is good at: a finisher shoots sooner, a dribbler looks for his man. */
export function attackStyle(actor: ArcadeActor, strengths: Strengths = NO_STRENGTHS): AttackStyle {
  const style = STYLES[actor.player.personality] ?? STYLES.professional;
  if (!strengths.finisher && !strengths.dribbler) return style;
  return { ...style, shotBias: style.shotBias - strengths.finisher * T.star.shootsSooner, flair: style.flair * (1 + strengths.dribbler * T.star.flair) };
}

const PLAYER_STYLES = new WeakMap<Player, AttackStyle>();

/** The same for a player in a match, worked out once. */
export function styleOfPlayer(m: ArcadeMatch, actor: ArcadeActor): AttackStyle {
  let style = PLAYER_STYLES.get(actor.player);
  if (!style) PLAYER_STYLES.set(actor.player, style = attackStyle(actor, strengthsOf(actor.player, m.teamOf(actor.side))));
  return style;
}
"""),
("import type { PlayerPersonality } from","import type { Player, PlayerPersonality } from"),
("  const style = attackStyle(actor);\n  const blockersClose","  const style = styleOfPlayer(m, actor);\n  const blockersClose"),
("    if (!other.active || other.side === actor.side || other.player.positionGroup === 'GK') continue;\n    const gap = distance(other, actor);\n    if (!opponent ||","    if (!other.active || other.side === actor.side || other.player.positionGroup === 'GK') continue;\n    const gap = distance(other, actor);\n    if (!opponent ||"),
("if (!opponent || second < 4.2) return null;","// The room a duel needs shrinks with the pitch.\n  const scale = FIELD_LENGTH / 105;\n  if (!opponent || second < 4.2 * scale) return null;"),
("opponent.x + direction * 7, behindY","opponent.x + direction * 7 * scale, behindY"),
("y: behindY }) < 4.5) return null;","y: behindY }) < 4.5 * scale) return null;"),
("attackStyle(actor).flair * (level","styleOfPlayer(m, actor).flair * (level"),
("0.14 * attackStyle(actor).flair)","0.14 * styleOfPlayer(m, actor).flair)"),
("0.35 * attackStyle(actor).combine","0.35 * styleOfPlayer(m, actor).combine"),
])
sub('core/football/actions/pass.ts',[
("(m.isOffside(candidate, actor) ? T.ai.offsideRisk","(m.isOffside(candidate, actor) ? T.ai.offsideRisk") if False else ("export function crossRunner(","export function crossRunner("),
])
