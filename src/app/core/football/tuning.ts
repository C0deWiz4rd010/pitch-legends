import { AssistPreset } from '../../models/match.model';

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
    directBufferTicks: 17,
    cushionBufferTicks: 22,
  },
  restart: {
    /** A human-controlled restart is taken for the player after this many seconds. */
    autoSeconds: 8,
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
    foulSpeed: 1.6,
    /** How much less often the AI goes in when the carrier's body is between it and the ball. */
    behindCaution: 0.75,
  },
  shot: {
    /** Assist levels with a timing finish: a second shoot press inside the wind-up cleans up the strike (off for the strongest assist). */
    timedFinish: { assisted: false, balanced: true, manual: true } as Record<AssistPreset, boolean>,
    /** Standard deviations of shot dispersion per unit of error (about 55 % on target). */
    dispersion: 2.15,
    /** A side volley is hit harder than a shot from the ground and is that much less accurate. */
    sideVolleyError: 1.3,
    /** Error multiplier per assist level. */
    assistError: { assisted: 0.72, balanced: 0.92, manual: 1.18 } as Record<AssistPreset, number>,
  },
  pass: {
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
