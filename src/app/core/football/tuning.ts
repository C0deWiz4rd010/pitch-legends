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
  /** Crowd-backed composure: slightly tighter passing/finishing, cleaner touches and tackles at home. */
  homeComposure: 0.22,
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
    /**
     * What a carrier makes of the picture when he looks for a pass, per level: how long it takes him to see the men behind his back (s; 0: at once),
     * with how many opponents in the lane he still plays it and how much each of them worries him, and how much he makes of a ball forward.
     */
    sight: {
      easy: { lookSeconds: 0.5, laneLimit: 2, laneWeight: 0.8, hope: 1.2 },
      normal: { lookSeconds: 0, laneLimit: 1, laneWeight: 1, hope: 1 },
      hard: { lookSeconds: 0, laneLimit: 1, laneWeight: 1, hope: 1 },
    } as Record<Difficulty, { lookSeconds: number; laneLimit: number; laneWeight: number; hope: number }>,
    /** How often a shooter goes for the corner that is really the more open one, and how far his aim strays from it whoever he is (1 is a post). */
    seesCorner: { easy: 0.65, normal: 1, hard: 1 } as Record<Difficulty, number>,
    aimNoise: 0.2,
    /** Whoever closes the ball down aims at it anew every so many ticks. */
    pressLookTicks: { easy: 6, normal: 1, hard: 1 } as Record<Difficulty, number>,
    /** A carrier without an outfield team-mate: how much room (m) is enough for him, and what every metre nearer to the goal is worth to him. */
    alone: { room: 8, toGoal: 0.5 },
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
    /** The highest ball that is played on with the first touch (m). */
    directHeight: 0.38,
    /** A pass counts as one for this long (s), and slower than this (m/s) it is no longer on its way to anybody: whoever gets there has it. */
    passSeconds: 5,
    freeBelow: 2.5,
    /** How long a man who has only deflected a pass needs until he can play the ball again (s). */
    recoverSeconds: 0.35,
    /** What every first touch gets on top of technique, pace and weather, how much more the man the ball is meant for, and what the assistance adds for the steered man. */
    ease: 10,
    expected: 8,
    help: { assisted: 8, balanced: 4, manual: 0 } as Record<AssistPreset, number>,
    /** What an opponent at his side costs, and what a body open to the ball gives and one turned away from it costs; for everybody. */
    pressed: 9,
    facing: 5,
    turned: 8,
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
    /**
     * Keeping goal by hand: from this far out (m) and at this pace towards goal (m/s) a carrier nobody can catch is through, and how much of a lead he
     * may lose again before the keeper is given back (s). The keeper is marked for so many ticks before he is handed over and then stays for at least
     * this long; the call waits after a choice by hand, and while the player contains the carrier from within this distance (m).
     */
    throughDepth: 48,
    throughPace: 2,
    throughSlack: 0.7,
    callNotice: 15,
    callTicks: 75,
    callAfterChoice: 30,
    duelRange: 4,
  },
  recovery: {
    /** Share of the normal speed while a kick or tackle is still being recovered from. */
    speed: 0.55,
    /** How long a missed slide (or a missed standing tackle) keeps the player slow. */
    slideMissTicks: 48,
    tackleMissTicks: 24,
  },
  keeper: {
    /** Standing, how far from the body his hands get (m), what each point of ability adds, and what the stretch of a dive adds on its side. */
    reach: 0.8,
    reachPerSkill: 0.0065,
    stretch: 0.36,
    /** Without his hands: what the body covers by itself, and after which ticks the arms are out for a shot he did not see coming. */
    body: 0.62,
    armsFrom: 3,
    armsTicks: 7,
    /** How far ahead a shot is read (s), the reaction time (s) and what each point of ability takes off it. */
    diveHorizon: 1.4,
    reactionBase: 0.425,
    reactionPerSkill: 0.0036,
    /** What delays the push (s): not being set, each m/s he still moves, each m/s in the wrong direction, and the most a misread shot costs or saves. */
    unset: 0.07,
    unsetPace: 0.012,
    wrongFoot: 0.03,
    misread: 0.09,
    /** How far beside the ball his hands can be in a dive because he has judged it wrongly (m), for a keeper of 75, how much more for a ball that swings, and the share each point below or above 75 adds or takes. */
    misaim: 1.15,
    misaimBend: 0.1,
    misaimPerSkill: 0.055,
    /** Ticks he has to stand still before he counts as set, and how long he stays so when nothing comes. */
    setTicks: 5,
    setHold: 14,
    /** From how far out (m) a swing of the leg makes him set himself. */
    setRange: 38,
    /** He finds his place in goal anew every so many ticks while the ball moves. */
    lookTicks: { easy: 12, normal: 1, hard: 1 } as Record<Difficulty, number>,
    /** Pace of a dive (m/s) and what each point adds; ticks of the push, and in the air for a low ball and for one a metre higher. */
    divePace: 3.5,
    divePacePerSkill: 0.017,
    pushTicks: 4,
    airTicks: 14,
    airPerMetre: 5,
    /** What each metre above the chest takes off the reach of a dive (m). */
    diveHigh: 0.55,
    /** From this far beside him (m) he dives instead of leaning over; up to this far beyond his reach he tries all the same. */
    diveFrom: 1.02,
    despair: 1.1,
    /** Side steps while a far shot is on its way (m/s). */
    shuffle: 2.0,
    /** Back towards his line under a ball that was lifted over him, eyes on it (m/s), and what each point of pace adds. */
    runsBack: 3.6,
    runsBackPerPace: 0.012,
    /** A high, slow ball he needs not read: so many ticks after the strike he is on his way at the latest. */
    seesLob: 10,
    /** Alone against a man who runs across he moves along with him by so many seconds ahead. */
    goesAlong: 0.3,
    /** Ticks of the hands at the ball, of finding his feet after a save standing up, and of getting up after a dive, less with pace and strength. */
    contactTicks: 8,
    steadyTicks: 10,
    riseTicks: 43,
    risePerSkill: 0.12,
    /** On the ground he still gets this far (m), up to this height. */
    groundReach: 0.75,
    groundHeight: 0.6,
    /** Height at which he holds a caught ball while he lies (m), and how far the player's own dive goes when it is a guess (m). */
    lyingHold: 0.4,
    guessWay: 3.2,
    /** The pace (m/s) of a ball he just holds: for a poor keeper, per point of ability, and what takes from it at full stretch, in a dive, per metre above the chest, in the wet, in a crowd. */
    holdPace: 13,
    holdPerSkill: 0.13,
    stretchCost: 9,
    diveCost: 3.5,
    highCost: 4,
    wetCost: 2,
    crowdCost: 11,
    /** A ball at the shooter's feet he smothers with the whole body; how much his hands vary (m/s either way). */
    smother: 3,
    handsSpread: 3.5,
    /** From this share of his reach on only the fingertips are there. */
    fingertips: 0.84,
    /** Above this pace (m/s) a ball needs more of the hand: so much of his reach goes for each m/s. */
    hardPace: 26,
    hardTips: 0.012,
    /** What a parry leaves of the pace, at least (m/s) and as a share; how far off the straight way back it goes (degrees), more for a good keeper and at a stretch. */
    parryPace: 2.5,
    parryShare: 0.17,
    parryAngle: 18,
    parrySkill: 36,
    parryStretch: 34,
    /** With an opponent within so many metres (and one more) he turns it further to the side and pushes harder: degrees and m/s with perfect hands. */
    parryHunter: 4,
    parryAside: 34,
    parryHurry: 2.5,
    /** Fingertips: how much of its way the ball keeps, and the push to the side or over the bar (m/s). */
    tipKeep: 0.6,
    tipPush: 5.5,
    tipLift: 4.4,
    /** Chance that a wet ball slips from his hands at 25 m/s, less for a good keeper. */
    slip: 0.05,
    /** Share of the ball's distance from goal the keeper comes out when he is alone against the carrier. */
    oneOnOneDepth: 0.42,
    /**
     * That goes for a man within `meetFrom` (m) and for one who comes at goal with `runPace` (m/s). Against one who stands or strolls (`strollPace`)
     * from `waitFrom` on he only comes out so far (m), with a gradual change in between.
     */
    meetFrom: 14,
    waitFrom: 17,
    strollPace: 3,
    runPace: 5.5,
    waitDepth: 2.5,
    /** Where he throws himself at a penalty (m from the middle of a full goal), and the least share of his pace when he goes on a guess. */
    penaltyCorner: 2.9,
    penaltyPush: 0.55,
    /** How often he stays in the middle at a penalty instead of choosing a side, in the match and in a shoot-out: rare enough for the corners, often enough that straight down the middle is no safe goal. */
    penaltyStay: 0.33,
    /** Whoever stays in the middle to see where it goes leaves this much later than for a shot out of play (ticks). */
    penaltyWaits: 16,
    /** Kept by hand at a penalty: the shortest wait before the strike and how much longer it can be (s), the run-up (s and m). */
    penaltyWait: 1.5,
    penaltyWaitSpread: 1.1,
    penaltyRun: 0.75,
    penaltyRunUp: 2.6,
    /** A dive so many ticks before the strike is seen; a taker with full ability then changes the corner this often. */
    penaltySeen: 8,
    penaltySwitch: 0.8,
    /** The player's own dive without having set himself first: share of the pace. */
    unsetDive: 0.86,
    /** Highest ball he takes with his hands standing, and when he comes for a cross. */
    handHeight: 2.45,
    claimHeight: 2.8,
    /** Seconds he keeps the ball in his hands at least, and at most, before it is released. */
    holdMin: 0.9,
    holdMax: 6,
    /** How far inside the line of his area he stops with the ball in his hands (m). */
    holdEdge: 0.5,
    /**
     * The ways out of his hands: how far each goes at most (m), its pace (`base` + `perMetre`, m/s), the height it leaves at (m), the share of the
     * way after which it comes down, how far it strays (1 is a pass along the ground) and the ticks he needs to get ready.
     */
    release: {
      roll: { reach: 17, base: 4.2, perMetre: 0.5, height: 0.25, lands: 1, error: 0.6, ready: 14 },
      throw: { reach: 36, base: 9, perMetre: 0.3, height: 1.8, lands: 0.65, error: 1.3, ready: 18 },
      punt: { reach: 62, base: 12, perMetre: 0.2, height: 0.6, lands: 0.8, error: 2.6, ready: 26 },
    },
    /** The distances (m) a tap and a full charge of the pass buttons ask for with the ball in his hands. */
    buttons: { pass: { tap: 7, full: 34 }, through: { tap: 16, full: 36 }, lob: { tap: 30, full: 60 } },
    /** For so many ticks, and within so many metres of him, no opponent may touch the ball he lets go of. */
    clearTicks: 24,
    clearRange: 5,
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
    /** For so many ticks the carrier cannot get at a ball that was poked away from him or blocked. */
    lostTicks: 8,
    /** Half the width of the carrier's legs, and the closing speed from which hitting them is a foul. */
    legWidth: 0.3,
    foulSpeed: 1.2,
    /** For this long after a standing tackle started it may still become a slide (a swipe takes up to 0.2 s). */
    slideOverTicks: 14,
    /** How readily an AI man within reach of the carrier puts a foot in, over everything else that counts there. */
    readiness: 1.6,
    /** How readily the AI goes in when the carrier's body is between it and the ball (1: as from the front); the impatient leg from behind is where fouls come from. */
    behindCaution: 0.8,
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
  /** What the style of a side (`ai/style.ts`) is worth in its decisions. Values of a pass are in expected threat: a good one is worth about 0.01. */
  style: {
    /** Short passing: what each metre beyond the free length costs. Direct passing: what each metre forward is worth. */
    freeLength: 13,
    perMetre: 0.0002,
    perMetreForward: 0.0001,
    /** Patience: a ball back or square to a man with room around him (m). */
    recycle: 0.002,
    recycleRoom: 5,
    /** Short and patient only up to this depth (share of the length), a little less all the way there. */
    calmTo: 0.72,
    /** After winning the ball: for so many ticks, as long as at most so many opponents are behind it, forward balls gain per metre, and how often they go into the run. */
    breakTicks: 240,
    breakMen: 7,
    breakPerMetre: 0.0004,
    breakThrough: 0.6,
    /** Wing play: what a wide man in the attacking half is worth, how much further from goal (m) a cross is played, and how often one is played although another ball is on. */
    wingPass: 0.003,
    wingCross: 4,
    wingEarly: 0.15,
    /** How firmly the winger holds the touchline, and how far from the middle (m) he comes in for the ball from the other side once it is this deep (m). */
    wingHold: 0.25,
    farPost: 9,
    farFrom: 60,
    /** A high line holds its place while the ball is far away and has dropped back to where everybody else's stands when it is this near to the own goal (m): from, to. */
    holdFrom: 78,
    holdTo: 50,
    /** How many go for the ball in a gegenpress in the own half; further up the pitch and just after losing it they are three. */
    pressBack: 2,
    /** A deep back line stays this far (m) from its own goal as long as the ball is further away; that of a low block so much further, and the block is this much shorter (m). */
    lineFloor: 13,
    blockHigher: 3,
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
    duelLane: 5,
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
  /** Goals ahead from which a side takes its foot off the gas long before the end: it presses with one man less and holds its shape. */
  easesOff: 3,
  /**
   * A narrow side keeps its men this close together with the ball, but less so without it: every block closes up anyway, and whoever pulls his
   * wide men in completely leaves the wings to the opponents.
   */
  narrow: { ball: 0.72, block: 0.9 },
  /**
   * The offside trap. The back line steps up this share of the way to `behind` metres behind the ball, but only while the man on the ball is under
   * pressure: with an opponent at `tight` metres in full, at `free` metres not at all. Whoever starts in time beats it: once the ball is played to a man
   * within `near` metres of the line, with `space` metres or more behind it, the defenders stand and appeal for so many seconds before they turn.
   */
  trap: { step: 0.25, behind: 8, tight: 2, free: 6, appeal: 0.6, near: 5, space: 28 },
  /** Which flank the attacks come down (`ai/flank.ts`). */
  flank: {
    /** An attack counts from this depth (share of the length) on, one through the middle that goes out wide also from here, and it is over when the ball is back here. */
    third: 0.667,
    box: 0.84,
    over: 0.58,
    /** It is wide this far from the middle (1 is the touchline). */
    wide: 0.34,
    /** How far one attack pulls the figure towards its own flank, how much of that one through the middle does, and in how many football minutes half of it is forgotten. */
    weight: 0.22,
    middle: 0.5,
    minutes: 60,
    /** From here on the defence reacts (after three attacks in a row on hard, four on normal), and here in full. */
    notices: { easy: Infinity, normal: 0.53, hard: 0.45 } as Record<Difficulty, number>,
    full: 0.8,
    /** The whole side goes so far (m) further over, the far full-back half of it; one midfielder goes this share of the way to that flank and drops off (m). */
    shift: 4,
    farShare: 0.5,
    tuckIn: 0.5,
    tuckBack: 2.5,
  },
  /** A carrier who gets nowhere: he stands, only shields the ball or runs round in circles (see `ai/settled.ts`). */
  settled: {
    /** Within this distance (m, on the full pitch) of where he got the ball he has got nowhere; after so many ticks the opponents have seen enough. */
    room: 12,
    patience: { easy: 420, normal: 150, hard: 110 } as Record<Difficulty, number>,
    /** Whoever moves about has got somewhere when he is this much nearer to the goal than ever before (m, on the full pitch); without that they watch him for so many ticks. */
    nearer: 3,
    /** Whoever comes nearer to it this fast (m/s) is on his way and not in one place: a straight jog is enough. */
    forward: 3.75,
    roaming: { easy: 420, normal: 240, hard: 200 } as Record<Difficulty, number>,
    /** So often they think again about who goes: every point of defending counts like so many metres, and more each time. */
    rethinkTicks: 90,
    perPoint: 0.5,
    perPointMore: 0.25,
    /** From this near (m) they go round him, on a circle this wide (m), until the first one is on the side of the ball (cosine). */
    roundFrom: 3,
    circle: 1.25,
    ballSide: 0.6,
    /** On the run: how far before him (m) the first one wants to get, and how hard he goes for that place (per second). */
    ahead: 1,
    close: 4,
    /** How much more readily the two go in on the run, with the ball open before them. */
    eager: 2.5,
    /** How far from him (m) they stand: the first one over the ball, the second one on the side he comes from. */
    stand: 0.87,
    /**
     * At a line, that is this near (m) to where players can still stand, nobody fits in between: they take him from both sides along it, the
     * first one so much further off than the second. In the corner the second one waits at the distance of a run-up (m). After so many
     * rethinks one of them slides in.
     */
    edge: 0.5,
    wait: 0.16,
    runUp: 1.9,
    slideAfter: 3,
    /** A man slower than this (m/s) with his body before the ball: how readily the AI still puts a leg in from behind (see `behindCaution`). */
    pace: 1.5,
    backCaution: 0.15,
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
    /** A chip: its pace (m/s) from nothing in the bar, with a full one, per metre to goal, and how far up in the goal it comes down (share of its height). */
    chip: { base: 3.4, charge: 7, perMetre: 0.3, under: 0.4 },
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
  /**
   * One on one with the keeper (`ai/keeper-duel.ts`): he goes for a carrier who is through and comes within `range` (m) of him, or for anybody
   * within `near`, as long as the ball is no higher than `height`.
   */
  oneOnOne: {
    range: 9,
    near: 6,
    height: 0.9,
    /**
     * Ticks in which he shows it before he goes down at the feet or makes himself wide, how long he stays wide, and how long he waits when he has decided to stay on his feet.
     * Struck in the first `settles` ticks the ball finds him still on his feet; after that he goes through with it, now at the ball itself (see `struckTicks`), and above `over` (m) he then has next to nothing.
     * Wide he covers the share `wide` of his span at once, arms and legs out, up to `wideHeight`.
     * His arms are out `armsTicks` after the push for a shot and `armsAtFeet` for a ball somebody has; to the sides he then is only as wide as his body (`slim`, m).
     */
    windUp: 24,
    spreadUp: 18,
    spreadTicks: 28,
    settles: 16,
    over: 0.9,
    wide: 0.8,
    wideHeight: 1.7,
    armsTicks: 12,
    armsAtFeet: 7,
    slim: 0.38,
    stayTicks: 18,
    /** Wide and low he only shuffles (m/s); the player's own keeper makes himself wide within so many metres. */
    spreadPace: 1.6,
    spreadRange: 5,
    /** Where the ball is ahead of a man with it (m), and more for each m/s he runs. */
    lead: 0.35,
    leadPerPace: 0.05,
    /** Share of his reach he counts on, and the shares he really has: at the feet, wide and low, and lying there after a leap (m). */
    arms: 0.8,
    grip: 0.96,
    spreadGrip: 0.95,
    lying: 0.85,
    /** How far beside the place he goes for it can be (m, one standard deviation), for a keeper of 75. */
    misjudges: 0.6,
    /** With a free man this near (m) he goes down less often: a share of his wish to. */
    square: 16,
    squareShare: 0.45,
    /**
     * What each level makes of it: the weights of going down, making himself wide and staying, and how far ahead (ticks of the leap) he sees the place
     * where he can have the ball. The good ones also go when the man is on his way past them and it will never be easier (`lastChance`).
     */
    mind: {
      easy: { smother: 0.6, spread: 0.2, stay: 0.2, sees: 16, lastChance: true },
      normal: { smother: 0.54, spread: 0.42, stay: 0.17, sees: 17, lastChance: true },
      hard: { smother: 0.54, spread: 0.5, stay: 0.13, sees: 17, lastChance: true },
    } as Record<Difficulty, { smother: number; spread: number; stay: number; sees: number; lastChance: boolean }>,
    /**
     * Of what the carrier has changed since he began to show it he makes up this share as he leaps, for a keeper of 75, and so much more per point;
     * if he has fallen for a trick only `fooledShare` of that.
     */
    corrects: 0.8,
    correctsPerSkill: 0.008,
    fooledShare: 0.25,
    /** Struck while he shows it, he goes down for the ball itself after so many ticks, and makes up only this share of what he would at the feet. */
    struckTicks: 4,
    struckShare: 0.65,
    /** Struck while he shows it, a shot finds him with his weight forward: he leaves so much later (s). */
    caught: 0.1,
    /** The man is this far in front of him on his way down and no further beside it (m), and the ball is not: he takes his legs. How hard the referee sees it: a yellow card. */
    manAhead: 1.1,
    manBeside: 0.45,
    foulWeight: 8.5,
    /**
     * Whether he holds it: from 0 on. A keeper of 75 against a dribbler of 75 starts at `holds`; a ball more than `openFrom` (m) away from the foot helps
     * him, one that is far beside the way he went for it (`tightCost`) and a man who shields well do not.
     */
    holds: 0.05,
    holdsPerSkill: 0.012,
    openFrom: 0.5,
    openGain: 0.5,
    tightCost: 0.5,
    shieldCost: 1.5,
    /** Knocked away: to the side, with this pace (m/s). The carrier needs so many ticks to stop, and cannot have the ball back for so many. */
    pokePace: 8,
    stopped: 24,
    lostTicks: 40,
    /**
     * He goes when the man can be had, but not always at the same step: every tick with this chance, and for certain once the place where he has him is only
     * `latest` ticks of the leap away. So nobody beats him by counting metres. Only for a man who comes straight at him, less than `beside` (m) past him.
     */
    goes: 0.08,
    latest: 9,
    beside: 1.5,
    /** Wide and low he gets up and goes with a man whose ball has left the way he went for by so much (m). */
    aside: 1.2,
    /**
     * His first go has come to nothing (the man has got out of his reach, or past him): for `ticks` he goes with him, `gap` (m) in front of where the ball is in
     * `ahead` ticks, and goes down after a short `windUp`. Not when the man is between him and the ball by more than `shielded` (m).
     */
    again: { windUp: 10, ticks: 90, ahead: 12, gap: 3.5, shielded: 0.3 },
    /** How often he falls for a trick when he is as good as the dribbler, for each point between the two, and less for every time he has seen the same one in this match. */
    fooled: { base: 0.42, perPoint: 0.006, learned: 0.12, least: 0.15, most: 0.85 },
    /** A feinted shot this near (m) draws him down after so many ticks. */
    biteTicks: 5,
    bites: 4.5,
    /**
     * A computer's carrier who is on the run (m/s) runs at him from so far out (m from goal) until he is this near (m), unless a defender is at his heels (m). Who does: better
     * dribbling than shooting (each point) and a cheeky character together have to reach `likes`.
     */
    takeOn: { running: 2.5, from: 26, until: 3.2, heels: 1.8, perPoint: 0.06, likes: 0.8 },
    /** How a computer's carrier reads the keeper: ticks until he sees what he shows, and the chance that he then finds an answer, before his own ability. */
    answer: {
      easy: { ticks: 15, finds: 0.45 }, normal: { ticks: 10, finds: 0.7 }, hard: { ticks: 7, finds: 0.75 },
    } as Record<Difficulty, { ticks: number; finds: number }>,
  },
  /**
   * Five a side. Somebody is always near and every place is in range, so a shot at his feet waits for a little more (waits) and a touch
   * out of the run needs less (firstTime). corridor: how close to the line of a pass a man has to stand to be in its way.
   * meet: share of the way a keeper comes out against a lone man, and at least so far: his goal is small and a step covers much of it.
   */
  cage: { waits: 0.02, firstTime: -0.03, corridor: 1.2, meet: 0.6, meetLeast: 1.1 },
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
    /** With nobody else to play to he stays marked for so many ticks when he slips out of that by no more than this much again (radians, m). */
    graceTicks: 14,
    graceAngle: 0.06,
    graceRange: 2,
    /** An opponent beside the line of a human pass counts in and out over this many metres instead of all at once. */
    laneBlur: 0.7,
    /** Side spin a full curl input puts on a lofted and on a flat ball. */
    curlLob: 3.5,
    curlFlat: 2.2,
    /**
     * Scales what technique, pressure and the weaker foot do to a pass, and the spread that comes of it. Both hold for the computer and for the
     * player, and on every level: the difficulty is in what the computer sees and chooses. The assistance takes a share off the player's passes.
     */
    skill: 0.86,
    spread: 0.30,
    steadies: { assisted: 0.6, balanced: 0.8, manual: 1 } as Record<AssistPreset, number>,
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
