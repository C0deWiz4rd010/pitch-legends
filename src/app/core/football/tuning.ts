import { AssistPreset } from '../../models/match.model';
import type { Difficulty } from '../../models/game.model';

export { BALL_PHYSICS } from './ball-physics';
export { ACTION_CONTACT_TICKS, ACTION_DURATION_TICKS } from './action-timing';

/** Movement and loop constants of the arcade match. */
export const ARCADE_MATCH_TUNING = {
  sprintMin: 6,
  sprintMax: 9.4,
  jogRatio: 0.68,
  ballJogRatio: 0.87,
  ballSprintRatio: 0.91,
  acceleration: 18,
  braking: 30,
  maxCatchUpSteps: 8,
  aiFirstTouchAssist: 10,
  aiIntendedReceiverBonus: 8,
  /** Crowd-backed composure: slightly tighter passing/finishing, cleaner touches and tackles at home. */
  homeComposure: 0.18,
  intendedReceiverControlBias: 0.12,
} as const;

/**
 * Every balance value of the match engine that is not a formula. The engine reads these on use, so the
 * debug panel can change them live; a headless run never writes them.
 */
export const MATCH_TUNING = {
  ai: {
    /** What an AI passer adds to the score of a target he thinks may be offside: attackers are sometimes found anyway. */
    offsideRiskPenalty: 0.2,
    /** How strongly AI passers avoid crowded passing lanes; higher means safer, shorter passing. */
    laneCaution: 1.8,
    /** Scales the execution error of AI passes (below 1 means cleaner passing); human passes keep their full error. */
    passSkill: 0.86,
    /** Value an AI passer subtracts from a team-mate who may be offside. */
    offsidePassCost: 0.006,
    /** Share of AI aerial chances (volley, diving header, scissor kick) that are taken instead of controlling the ball. */
    volleyShare: 34,
    flyingHeaderShare: 18,
    bicycleShare: 6,
    sideVolleyShare: 12,
    /** Share of low balls in front of goal that are struck first time, after a pass and off a rebound, and the least value of the chance. */
    firstTimeShare: 34,
    reboundShare: 80,
    firstTimeValue: 0.11,
  },
  reception: {
    /** Interception attempts on a pass in flight happen every this many ticks per defender. */
    directHeight: 0.38,
    /** How strongly the home side's composure helps its first touch. */
    homeTouch: 18,
    /** Shots faster than this (m/s) hit the body of the man in their way instead of his foot. */
    blockSpeed: 14,
    /** Below this ball speed (m/s) a touch gets easier, by this many points per m/s. */
    gentleSpeed: 7,
    gentleBonus: 5,
    /** First touch: below this quality the ball runs loose; up to `cleanAt` it stays his, but gets away from the foot. */
    looseBelow: 0.64,
    cleanAt: 0.9,
    /** How much the same touch varies (standard deviation of its quality). */
    spread: 0.09,
    /** Extra metres the ball runs ahead of a touch that is only just good enough. */
    runaway: 0.75,
    /** A pass asked for before the ball arrives waits this long for it; the receiver is shown as long as a release would still be in time. */
    directBufferTicks: 54,
    /** The same for a loose ball that is not on its way to him: then nobody is shown either. */
    idleBufferTicks: 17,
    cushionBufferTicks: 22,
  },
  restart: {
    /** A human-controlled restart is taken for the player after this many seconds. */
    autoSeconds: 8,
  },
  /** Whom the player controls: everything is weighed in seconds until a man really meets the ball. */
  switching: {
    /** How near is near enough (m), the highest ball he gets to (m), and for how long a carrier is thought to run straight on (s). */
    reach: 0.9,
    height: 1.9,
    carrierSeconds: 1.2,
    /** What a half turn costs twice over, a full loss of balance, and coming from behind instead of from the goal side (s). */
    turnSeconds: 0.1,
    swaySeconds: 0.35,
    wrongSide: 0.3,
    /** The keeper has to be this much earlier than every defender before he is offered (s). */
    keeperLead: 0.35,
    /** What pointing exactly at a man with the stick is worth when the button is pressed (s), and how far away a flick finds one (m). */
    direction: 0.3,
    pointRange: 45,
    /** Lead another man needs to take the mark away from the marked one (s). */
    stick: 0.16,
    /** Presses in quick succession go round this many men; the round is forgotten after so many ticks. */
    round: 3,
    roundTicks: 75,
    /** After a choice by hand the automatic waits: in general, and before it takes a defender away again (ticks). */
    holdTicks: 90,
    defendHoldTicks: 180,
    /** The automatic itself: how long somebody has to be the better man, how long it then rests, and a press this soon after it only confirms it (ticks). */
    settleTicks: 12,
    autoHoldTicks: 45,
    confirmTicks: 14,
    /** Lead of the better man before it takes over: calm, eager, and never from a man who is this close himself (s). */
    lead: 1,
    eagerLead: 0.6,
    nearSeconds: 1.1,
  },
  recovery: {
    /** Share of the normal speed while a kick or tackle is still being recovered from. */
    speed: 0.55,
    /** How long a missed slide (or a missed standing tackle) keeps the player slow. */
    slideMissTicks: 48,
    tackleMissTicks: 24,
  },
  keeper: {
    /** Share of a keeper's reach he covers with a poor read; reaction and the shot's roll add the rest. */
    reachBase: 0.45,
    /** Dives: how early a shot is read (seconds of flight), the reaction time and what the body covers without a push. */
    diveHorizon: 0.55,
    reactionBase: 0.3,
    reactionPerSkill: 0.0018,
    diveBodyReach: 1.1,
    /** Share of the ball's distance from goal the keeper comes out when he is alone against the carrier. */
    oneOnOneDepth: 0.42,
    /** Highest ball he takes with his hands standing, and when he comes for a cross. */
    /** How far from the body a ball can still be held, and what holding it at a stretch costs in catch chance. */
    catchReach: 2.1,
    stretchCatchCost: 0.3,
    handHeight: 2.45,
    claimHeight: 2.8,
    /** Seconds he keeps the ball in his hands at least, and at most, before it is released. */
    holdMin: 0.9,
    holdMax: 6,
    /** How far inside the line of his area he stops with the ball in his hands (m). */
    holdEdge: 0.5,
    /** Up to this distance the ball is thrown, beyond it kicked. */
    throwRange: 30,
  },
  body: {
    /** Knocks: from this closing speed (m/s) a contact between opponents counts, and the speed that is one full load. */
    knockSpeed: 4.3,
    fullKnock: 17,
    /** Loads from which a player staggers or goes down, and how much of it wears off per second. */
    stumbleAt: 0.72,
    fallAt: 0.95,
    settlePerSecond: 1.4,
    /** Making a man stagger from behind is a foul from this speed; bringing him down always is. */
    foulSpeed: 7,
  },
  duel: {
    /** A shoulder duel lasts at most this long; then both simply run on. */
    maxTicks: 42,
    /** How fast an advantage of 1 decides it (per tick), and what leaning into the opponent adds to a player's weight. */
    pace: 0.16,
    lean: 0.34,
    /** How readily an AI defender beside the carrier starts one (chance per second). */
    aiRate: 14,
    /** How firmly the AI stays at the shoulder of its man (m/s per tick). */
    cling: 0.25,
  },
  aerial: {
    /** What decides a header, in points: a metre closer to the ball, a perfectly timed jump, each point of aerial ability. */
    place: 45,
    timing: 16,
    ability: 0.28,
    /** Points lost behind an opponent's back, and when still off balance. */
    screened: 9,
    unsteady: 14,
    /** A rival within this many points makes it a close contest, and the header that much less accurate. */
    closeMargin: 12,
    contestedError: 1.2,
    /** How long a shoot press stays queued. */
    pressTicks: 11,
  },
  shield: {
    /** Opponent distance from which a shielding carrier keeps the ball on the far side of his body, and how far out. */
    range: 2.3,
    offset: 0.34,
    /** Extra width of the body between foot and ball per point of shielding (metres). */
    width: 0.9,
  },
  tackle: {
    /** How far away a slide or a standing tackle may start; the foot may still fall short. */
    slideLungeReach: 3.2,
    standingLungeReach: 2.1,
    /** Forward push of the body when going in (m/s). */
    slideLunge: 5.5,
    standingLunge: 1.8,
    /** Reach of the foot from the middle of the body without any defending, and what each point adds (metres). */
    standingReach: 1.02,
    slideReach: 1.72,
    kaiserReach: 0.3,
    reachPerDefending: 0.0036,
    /** Half the width the foot sweeps, for a standing tackle and a slide, and what each point of defending adds. */
    standingWindow: 0.3,
    slideWindow: 0.42,
    windowPerDefending: 0.003,
    /** Quality needed to take the ball, to poke it away and to block it; a slide needs more to come away with the ball. */
    won: 0.6,
    slideWon: 0.74,
    poked: 0.47,
    blocked: 0.38,
    /** Half the width of the carrier's legs, and the closing speed from which hitting them is a foul. */
    legWidth: 0.3,
    foulSpeed: 1.2,
    /** For this long after a standing tackle started it may still become a slide (a swipe takes up to 0.2 s). */
    slideOverTicks: 14,
    /** How readily the AI goes in when the carrier's body is between it and the ball (1: as from the front); the impatient leg from behind is where fouls come from. */
    behindCaution: 1.1,
    /** The same at the heels of a carrier who runs away from it at full pace. */
    heelsCaution: 0.4,
    /** A ball pushed ahead of a running carrier that a foot could meet in time: how much more readily the AI goes in, per level. */
    exposed: { easy: 1, normal: 2, hard: 2.8 } as Record<Difficulty, number>,
    /** Pace of a carrier (m/s) from which he counts as running at the defence, and how far ahead of him (s) the men are picked who meet him. */
    runnerPace: 6.2,
    runnerLead: 0.7,
  },
  /** Containing the carrier. */
  jockey: {
    /** Room he leaves (m), and how much more for every m/s the carrier comes at him; how far the stick shifts his place. */
    room: 1.35,
    roomPerPace: 0.09,
    stick: 1.1,
    /** Share of jogging pace, how much faster the low stance picks up and loses speed, how hard he closes a gap (per second), and how quickly he turns (rad/s). */
    speed: 0.92,
    agility: 1.35,
    close: 3.2,
    turn: 12,
    /** A carrier who has pushed the ball this far ahead (m) is still contained. */
    looseRange: 4,
    /** From which share of half the width a carrier counts as wide, and how far inside the lane is then closed. */
    wideFrom: 0.4,
    inside: 0.45,
    /** A leg out of this stance is there this many ticks sooner, sweeps wider (m), meets the ball better, may touch the man at this closing speed (m/s) and is back sooner (ticks). */
    sooner: 1,
    window: 0.05,
    skill: 0.08,
    foulSpeed: 2.4,
    missTicks: 17,
    /** The AI contains a man within this distance (m) who comes towards its goal faster than this (m/s), but not this close to it (m). */
    aiRange: 3.4,
    aiPace: 4.5,
    aiGoal: 19,
    /** How far the AI leans its place towards the most dangerous pass (share of the stick). */
    aiLane: 0.5,
    /** The low stance gets a foot to passes this much further away (m). */
    lane: 0.06,
  },
  /** The second defender the player sends. */
  second: {
    /** How far behind the first man he waits, and how far to the side (m); extra strength it costs per football minute, and below which he only jogs. */
    coverDepth: 6,
    coverSide: 1.1,
    /** Up to this distance from its goal (m) the AI covers behind a containing man; further up he takes the nearest pass away. */
    aiDepth: 45,
    drain: 0.45,
    tiredBelow: 25,
    /** How much earlier somebody else has to be before he takes over (s). */
    lead: 0.8,
    /** Seconds of help at a sprint before it runs out of breath; how fast that comes back without the button (share), and at which share of it the next sprint is there. */
    breath: 4,
    rest: 0.6,
    again: 0.35,
  },
  shot: {
    /** Assist levels with a timing finish: a second shoot press inside the wind-up cleans up the strike (off for the strongest assist). */
    timedFinish: { assisted: false, balanced: true, manual: true } as Record<AssistPreset, boolean>,
    /** Standard deviations of shot dispersion per unit of error (about 50 % on target); the body adds its share, see `strike`. */
    dispersion: 2,
    /** From this share of the power bar on a shot gets harder to place; what full power adds to the width of the cone, and what it adds more at a full sprint. */
    fullFrom: 0.6,
    fullForce: 0.3,
    fullForceRun: 0.9,
    /** A side volley is hit harder than a shot from the ground and is that much less accurate. */
    sideVolleyError: 1.3,
    /** Error multiplier per assist level. */
    assistError: { assisted: 0.72, balanced: 0.92, manual: 1.18 } as Record<AssistPreset, number>,
  },
  /** What the body does to the scatter of a strike: each value is the share it adds to the width of the cone at its worst. */
  strike: {
    /** At a full sprint; it grows with the square of the pace, so slowing down helps early. */
    run: 0.32,
    /** For every 90 degrees the hips are turned away from the target. */
    turn: 0.45,
    /** Ball on the side of the weaker foot: the leg has to come across the standing foot. */
    wrongSide: 0.3,
    /** Ball under the body or behind it, and so far ahead that he has to stretch. */
    under: 0.34,
    stretch: 0.3,
    /** Ball beside the standing foot on the strong side, where the leg can swing: this much is taken off. */
    set: 0.2,
    /** A ball that bounces or drops as it is hit. */
    bounce: 0.3,
    /** Width of an everyday strike of an AI carrier; the AI weighs its chance against it. */
    usual: 1.35,
  },
  /** One touch out of the run: a shot or a pass taken as the ball arrives. */
  firstTime: {
    /** How far from the body the ball may be met, and up to which height it is a shot from the ground. */
    reach: 1.2,
    height: 0.5,
    /** Share added to the error: for every one-touch strike, for a ball at full pace, and for every tick a press came too early. */
    base: 0.08,
    pace: 0.4,
    earlyPerTick: 0.035,
    /** A press up to this many ticks before the contact is well timed and takes `timed` off the error; a shot waits `pressTicks` for the ball. */
    cleanTicks: 8,
    timed: 0.1,
    pressTicks: 24,
  },
  /** A body or leg in the way of a shot: what the contact leaves of the ball's pace into the body and along it. */
  deflection: {
    bounceLeg: 0.24,
    bounceBody: 0.12,
    /** Share of the pace into the leg that a thin contact lets through, because the foot is pushed aside. */
    give: 0.78,
    bounceHead: 0.35,
    /** Half the width of a stretched leg, how far a good defender lunges (m), and how long after the strike he needs (he has read the swing). */
    legRadius: 0.14,
    lunge: 0.62,
    /** At full stretch the middle of the foot is this far short of the ball: it only brushes it. */
    toe: 0.17,
    seeTicks: 3,
    /** The ball has to be off the foot before anybody can block it. */
    clearSeconds: 0.03,
    slide: 0.92,
    /** Share of the stopped pace that lifts a low ball off the shin. */
    lift: 0.14,
    /** A deflected ball faster than this (m/s) that still goes for the goal stays a shot. */
    liveSpeed: 8,
  },
  /** After a save, the woodwork or a block: how long the attackers hunt the loose ball. */
  rebound: { ticks: 96, chasers: 2, /** How far (m) they stay away from a keeper who holds the ball. */ keeperRoom: 3.2 },
  pass: {
    /**
     * One power curve per kind of pass. `tap` and `full` are the distances (m) a tap and a full charge are meant for, `bend` the shape in
     * between. The ball leaves with `base` + `perMetre` for the distance + `charge` for the force put in, at most `max` (m/s).
     */
    power: {
      ground: { tap: 8, full: 36, bend: 1.1, base: 7.5, perMetre: 0.48, charge: 5, max: 27 },
      sharp: { tap: 12, full: 44, bend: 1, base: 10, perMetre: 0.42, charge: 5, max: 32 },
      through: { tap: 11, full: 38, bend: 1, base: 9.5, perMetre: 0.46, charge: 4, max: 29 },
      sharpThrough: { tap: 14, full: 44, bend: 1, base: 12, perMetre: 0.42, charge: 4, max: 32 },
      lob: { tap: 11, full: 48, bend: 0.95, base: 9.5, perMetre: 0.35, charge: 0, max: 28 },
      lofted: { tap: 14, full: 44, bend: 1, base: 12, perMetre: 0.34, charge: 0, max: 28 },
    },
    /** Metres the assistance adds to a pass that is hit too softly for its man, and takes off one that is hit too hard. */
    aid: { assisted: { help: 18, forgive: 9 }, balanced: { help: 12, forgive: 6 }, manual: { help: 0, forgive: 0 } } as Record<AssistPreset, { help: number; forgive: number }>,
    /** Cost per metre of choosing a man this charge does not carry to, even with that help. */
    outOfReach: 0.06,
    /**
     * The receiver already chosen keeps the pass unless another one is better by this much (in score). For the first moments the lead has to
     * be `holdStick`, unless the stick is turned by more than `holdTurn` (radians): `holdTicks` while a button is charged, `aimTicks` while aiming.
     * A man given up is not taken back within `returnTicks`.
     */
    stick: 0.14,
    holdStick: 1.3,
    holdTicks: 20,
    returnTicks: 36,
    aimTicks: 30,
    holdTurn: 0.17,
    /** How far he may leave the cone of the assistance (radians) and its range (m) before he is dropped. */
    keepAngle: 0.09,
    keepRange: 3,
    /** An opponent beside the line of a human pass counts in and out over this many metres instead of all at once. */
    laneBlur: 0.7,
    /** Side spin a full curl input puts on a lofted and on a flat ball. */
    curlLob: 3.5,
    curlFlat: 2.2,
    /** Standard deviation of the pass angle per unit of error: the spread of the old bounded generator, now with real tails. */
    errorDeviation: 0.34,
  },
  dribble: {
    /** Close control (held with the ball while moving): share of the speed, and the extra turn rate in radians per second. */
    closeSpeed: 0.7,
    closeTurn: 7,
    /** Change of pace: extra acceleration of a carrier who breaks into a sprint below this speed (m/s). */
    burst: 1.12,
    burstBelow: 5.2,
    /** Sprinting pushes the ball ahead into open space: metres and seconds added to a touch. */
    sprintLead: 0.62,
    sprintInterval: 0.1,
    /** Slowing down out of a sprint: from this distance the ball counts as run ahead, up to this one the foot still gets to it (m). */
    gatherFrom: 0.8,
    gatherReach: 1.5,
    /** How keenly he steps after it (share of jogging pace per metre), and how much one such touch takes out of the ball (m/s). */
    gatherStep: 1.6,
    gatherForce: 10.5,
    /** Not sprinting in front of goal (m), below this pace (m/s) or after a trick: how far beside the strong foot the ball is laid (m). */
    readyRange: 36,
    readyPace: 4,
    readySide: 0.26,
    readyLead: 0.55,
  },
  turn: {
    /** A change of direction of more than 120 degrees above this speed (m/s) plants the standing leg first. */
    minSpeed: 6.2,
    /** Ticks the plant lasts for a player without any dribbling, and what each point of dribbling takes off. */
    plantTicks: 10,
    plantPerDribbling: 0.06,
  },
  run: {
    /** How long a requested run in behind lasts. */
    requestTicks: 120,
  },
  trick: {
    /** A defender is beaten from this score on (dribbling against defending, and how well the move fits his stance). */
    beats: 0.56,
    /** What a defender has learned from every time he has seen the same trick in this match, and at most. */
    learned: 0.06,
    learnedMost: 0.24,
    /** How long a defender who was played through or over cannot reach the ball (ticks). */
    beatenTicks: 42,
  },
  feint: {
    /** How long a feint freezes a defender who bit. */
    freezeTicks: 18,
    /** Sideways speed of the cut out of a shot feint (m/s). */
    cut: 3.1,
  },
};
