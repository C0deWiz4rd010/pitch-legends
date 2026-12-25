import { aiTakeOn, attackStyle } from './core/football/ai/attack';
import { flankLean, noteFlank } from './core/football/ai/flank';
import { NO_STRENGTHS, strengthsOf } from './core/football/ai/strengths';
import { styleName, styleOf, styleProfile } from './core/football/ai/style';
import { crossRunner } from './core/football/actions/pass';
import { ArcadeActor, FIELD_LENGTH, FIELD_WIDTH } from './core/football/match-types';
import { createPracticeTeams } from './core/football/practice';
import { smallSidedTeam } from './core/football/small-sided';
import { ShapeContext, tacticalIntent } from './core/football/tactical-intent';
import { MATCH_TUNING as T } from './core/football/tuning';
import { ArcadeMatch, MATCH_TICK } from './core/services/arcade-match';
import { TACTIC_PRESETS, detectTacticPreset } from './core/tactics-analysis';
import { createFormation } from './data/formations';
import { createNewGame } from './data/generators';
import { PHILOSOPHY_TACTICS } from './data/philosophies';
import { TRANSLATIONS } from './data/translations';
import { Difficulty, TacticalPhilosophy } from './models/game.model';
import { EMPTY_MATCH_COMMAND, Side } from './models/match.model';
import type { PlayerAttributes } from './models/player.model';
import { Tactics, defaultTactics } from './models/tactics.model';
import type { Team } from './models/team.model';
import { STYLE_HINTS, TACTIC_LABELS } from './shared/tactic-labels';

type Place = [x: number, y: number];
const PHILOSOPHIES = Object.keys(PHILOSOPHY_TACTICS) as TacticalPhilosophy[];
const tactics = (change: Partial<Tactics>): Tactics => ({ ...defaultTactics(), ...change });
const WING: Partial<Tactics> = { width: 'wide' };

/** A match with the away side (the computer's, attacking towards x = 0) or the home side in possession; only the men named here are on the pitch. */
function stage(change: { away?: Partial<Tactics>; difficulty?: Difficulty; own?: Place[]; others?: Place[]; average?: boolean; small?: boolean } = {}) {
  const teams = createPracticeTeams(), pick = (team: Team) => (change.small ? smallSidedTeam(team) : team);
  const home = pick(teams.home), away = pick(teams.away);
  Object.assign(away.tactics, defaultTactics(), change.away);
  // Everybody is equally good at everything, so that one man's strength is the only one.
  if (change.average) for (const player of [...home.players, ...away.players]) {
    player.overall = 70;
    for (const key of Object.keys(player.attributes) as (keyof PlayerAttributes)[]) if (player.positionGroup !== 'GK') player.attributes[key] = 70;
    player.personality = 'professional';
  }
  const match = new ArcadeMatch(home, away, { mode: 'play', controllerMode: 'human', controlledTeamId: home.id, seed: 5, fixtureId: 'styles', assist: 'balanced', halfMinutes: 3, difficulty: change.difficulty ?? 'normal',
    playerLockId: null, weather: 'clear', inputDevice: 'keyboard', smallSided: !!change.small, camera: { zoom: 1, lookAhead: 0.18, shake: false, reducedMotion: true } });
  match.rule = { ...match.rule, phase: 'playing', restartSide: null };
  match.phase = 'firstHalf';
  match.tick = 1000;
  match.possessionGainedTick.away = match.possessionGainedTick.home = -5000;
  const place = (side: Side, places: Place[]) => {
    const men = match.actors.filter((actor) => actor.side === side && actor.player.positionGroup !== 'GK');
    return places.map(([x, y], index) => Object.assign(men[index], { x, y, homeX: x, homeY: y, vx: 0, vy: 0, stamina: 100, decisionCooldown: 100, facingX: match.attackDirection(side) as number, facingY: 0 }));
  };
  const mates = place('away', change.own ?? []), rivals = place('home', change.others ?? []);
  if (change.own) for (const actor of match.actors) actor.active = mates.includes(actor) || rivals.includes(actor);
  const give = (actor: ArcadeActor) => {
    Object.assign(match.ball, { x: actor.x, y: actor.y, z: 0.11, vx: 0, vy: 0, vz: 0, ownerId: actor.player.id, lastTouch: actor.side, lastTouchPlayerId: actor.player.id });
    match.lastOwnerSide = actor.side;
  };
  if (mates[0]) give(mates[0]);
  return { match, mates, rivals, give };
}

/** One man of a side of equals: better at one thing, as much worse at another, so that he is no better overall. */
const gifted = ({ match }: { match: ArcadeMatch }, actor: ArcadeActor, strong: keyof PlayerAttributes, weak: keyof PlayerAttributes) => {
  Object.assign(actor.player.attributes, { [strong]: 88, [weak]: 52 });
  match.initAttrs(actor);
};

describe('The style of a side', () => {
  it('is exactly neutral with the balanced default tactics', () => {
    const { push, ...rest } = styleProfile(defaultTactics(), createFormation('4-3-3'));
    expect(Object.values(rest).every((value) => value === 0)).toBe(true);
    // What the counter-attack switch has always done with the forwards.
    expect(push).toBe(8);
    expect(styleProfile(tactics({ counterAttack: false })).push).toBe(0);
  });

  it('is read from the tactics alone and has a name, a label and a hint in both languages', () => {
    for (const id of PHILOSOPHIES) expect(styleName(tactics(PHILOSOPHY_TACTICS[id]), createFormation('4-3-3'))).toBe(id);
    expect(styleName(tactics(WING), createFormation('4-4-2'))).toBe('wing-play');
    // A possession side that uses the whole width is still a possession side.
    expect(styleName(tactics({ ...PHILOSOPHY_TACTICS.possession, width: 'wide' }))).toBe('possession');
    expect(styleProfile(tactics(WING), createFormation('4-4-2')).wing).toBeGreaterThan(styleProfile(tactics(WING), createFormation('4-3-3')).wing);
    for (const id of [...PHILOSOPHIES, 'wing-play'] as const) for (const text of [TACTIC_LABELS[id], STYLE_HINTS[id]]) { expect(text.de).toBeTruthy(); expect(text.en).toBeTruthy(); }
  });

  it('follows a change of tactics during the match and stays out of the cage', () => {
    const { match } = stage();
    expect(styleOf(match.away).block).toBe(0);
    Object.assign(match.away.tactics, PHILOSOPHY_TACTICS['low-block']);
    expect(styleOf(match.away).block).toBe(1);
    const cage = stage({ small: true, away: PHILOSOPHY_TACTICS['low-block'] });
    expect(styleOf(cage.match.away).block).toBe(0);
    // Nor does a high line give way there, or a deep one keep its distance from the goal: only the line itself counts, however near the ball is.
    const depth = (defensiveLine: Tactics['defensiveLine']) => {
      const s = stage({ small: true, away: { defensiveLine } }), owner = s.match.actors.find((actor) => actor.side === 'home' && actor.player.positionGroup !== 'GK')!;
      Object.assign(owner, { x: FIELD_LENGTH * 0.4, y: FIELD_WIDTH / 2 });
      s.give(owner);
      const backs = s.match.actors.filter((actor) => actor.side === 'away' && actor.player.positionGroup === 'DEF').map((actor) => tacticalIntent(actor, owner, s.match.ball, s.match.actors, s.match.away, -1, 0, 'easy'));
      return FIELD_LENGTH - backs.find(({ action }) => action === 'formation')!.x;
    };
    expect(depth('high') - depth('medium')).toBeCloseTo(7 * FIELD_LENGTH / 105, 10);
    expect(depth('medium') - depth('deep')).toBeCloseTo(7 * FIELD_LENGTH / 105, 10);
  });

  it('decides which pass is looked for', () => {
    const value = (away: Partial<Tactics>, mate: Place, won = -5000) => {
      const s = stage({ away, own: [[60, 34], mate] });
      s.match.possessionGainedTick.away = won;
      return s.match.bestPassOption(s.mates[0], -1)!.value;
    };
    const short: Partial<Tactics> = { passing: 'short' }, direct: Partial<Tactics> = { passing: 'direct' }, near: Place = [52, 34], far: Place = [32, 34], back: Place = [70, 34];
    expect(value(short, near)).toBeCloseTo(value({}, near), 10);
    expect(value(short, far)).toBeLessThan(value({}, far));
    expect(value(direct, far)).toBeGreaterThan(value({}, far));
    expect(value(direct, back)).toBeCloseTo(value({}, back), 10);
    expect(value(PHILOSOPHY_TACTICS.possession, back)).toBeGreaterThan(value({}, back));
    expect(value(WING, [45, 6])).toBeGreaterThan(value({}, [45, 6]));
    expect(value(WING, [45, 34])).toBeCloseTo(value({}, [45, 34]), 10);
  });

  it('breaks only in the seconds after winning the ball', () => {
    const forward = (won: number, others: Place[] = []) => {
      const s = stage({ away: PHILOSOPHY_TACTICS.counter, own: [[70, 34], [48, 34]], others });
      s.match.possessionGainedTick.away = won;
      return s.match.bestPassOption(s.mates[0], -1)!.value;
    };
    expect(forward(980)).toBeGreaterThan(forward(1000 - T.style.breakTicks - 1));
    // Eight men back in their own half: nothing to break into.
    const back: Place[] = Array.from({ length: 8 }, (_, index) => [8, 4 + index * 8]);
    expect(forward(980, back)).toBeCloseTo(forward(0, back), 10);
    const s = stage({ away: PHILOSOPHY_TACTICS.counter }), striker = s.match.actors.find((actor) => actor.side === 'away' && actor.player.positionGroup === 'ATT')!;
    const owner = s.match.actors.find((actor) => actor.side === 'away' && actor.player.positionGroup === 'MID')!;
    Object.assign(owner, { x: 70, y: 34 });
    s.give(owner);
    const context: ShapeContext = { scoreDiff: 0, minute: 30, lostTicks: 100000, shortHanded: false };
    const depth = (breaking: number) => FIELD_LENGTH - tacticalIntent(striker, owner, s.match.ball, s.match.actors, s.match.away, -1, 0, 'normal', { ...context, breaking }).x;
    expect(depth(1)).toBeGreaterThan(depth(0) + 3);
  });

  /** How the away side stands without the ball, which a man of the home side has at this place. */
  const without = (change: Partial<Tactics>, ballX: number, flank = 0, ballY = 34, level: Difficulty = 'normal') => {
    const s = stage({ away: change }), owner = s.match.actors.find((actor) => actor.side === 'home' && actor.player.positionGroup === 'MID')!;
    Object.assign(owner, { x: ballX, y: ballY });
    s.give(owner);
    const men = s.match.actors.filter((actor) => actor.side === 'away' && actor.player.positionGroup !== 'GK');
    const intents = men.map((actor) => ({ actor, ...tacticalIntent(actor, owner, s.match.ball, s.match.actors, s.match.away, -1, 0, level, { scoreDiff: 0, minute: 30, lostTicks: 100000, shortHanded: false, flank }) }));
    const depths = intents.map((intent) => FIELD_LENGTH - intent.x).sort((a, b) => a - b);
    return { intents, depths, pressing: intents.filter((intent) => intent.action.includes('press')).length };
  };

  it('sends three men in a gegenpress high up the pitch and not in the own half', () => {
    expect(without(PHILOSOPHY_TACTICS.gegenpress, 30).pressing).toBeGreaterThan(without({}, 30).pressing);
    expect(without(PHILOSOPHY_TACTICS.gegenpress, 80).pressing).toBe(without({}, 80).pressing);
  });

  it('keeps a low block short and away from the goal line, with one man left up', () => {
    const block = without(PHILOSOPHY_TACTICS['low-block'], 45), normal = without({}, 45);
    // Everybody but the man up front.
    expect(block.depths.at(-2)! - block.depths[0]).toBeLessThan(normal.depths.at(-2)! - normal.depths[0] - 2);
    // The ball is at the edge of the area: he still waits for the long one.
    const pinned = without(PHILOSOPHY_TACTICS['low-block'], 85);
    expect(pinned.depths.at(-1)!).toBeGreaterThan(20 + 12);
    expect(pinned.depths[0]).toBeGreaterThan(without({ defensiveLine: 'medium', mentality: 'ultra-defensive', pressing: 'low' }, 85).depths[0]);
    expect(without(PHILOSOPHY_TACTICS['low-block'], 25).pressing).toBe(0);
  });

  it('keeps the winger out wide and brings the full-back past him', () => {
    const wide = (change: Partial<Tactics>) => {
      const s = stage({ away: change }), men = s.match.actors.filter((actor) => actor.side === 'away');
      const owner = men.find((actor) => actor.player.positionGroup === 'MID')!;
      Object.assign(owner, { x: 50, y: 34 });
      s.give(owner);
      const wingers = men.filter((actor) => actor.player.positionGroup === 'ATT' && Math.abs(actor.homeY - 34) > 16);
      return wingers.map((actor) => Math.abs(tacticalIntent(actor, owner, s.match.ball, s.match.actors, s.match.away, -1).y - 34));
    };
    const plain = wide({ width: 'wide', passing: 'short' }), wing = wide(WING);
    expect(plain.length).toBeGreaterThan(0);
    wing.forEach((away, index) => expect(away).toBeGreaterThan(plain[index]));
  });

  it.each(['normal', 'hard'] as const)('leans 2 to 4 m to the flank that is attacked again and again on %s, the far full-back half of it, and not when the ball is on the other side', (level) => {
    const lean = (flank: number, ballY: number) => {
      const [plain, leaning] = [0, flank].map((by) => without({}, 65, by, ballY, level).intents);
      return leaning.map((intent, index) => ({ ...intent, by: intent.y - plain[index].y })).filter(({ action }) => !action.includes('press'));
    };
    for (const share of [0.5, 1]) {
      const moved = lean(share, 50), backs = moved.filter(({ actor }) => actor.player.positionGroup === 'DEF');
      const far = backs.reduce((a, b) => (a.actor.homeY < b.actor.homeY ? a : b));
      expect(far.by).toBeCloseTo(T.flank.shift * T.flank.farShare * share, 10);
      // The covering of passing lanes takes none of it back; only the touchline stops it.
      const others = moved.filter((man) => man !== far && man.y < FIELD_WIDTH - 3);
      expect(others.length).toBeGreaterThan(4);
      for (const { by } of others) expect(by).toBeGreaterThanOrEqual(T.flank.shift * share - 1e-9);
      for (const { by } of lean(share, 6)) expect(Math.abs(by)).toBeLessThan(1e-9);
    }
  });

  it('does not lean away from a man who is marked', () => {
    const y = (flank: number) => {
      const s = stage(), owner = s.match.actors.find((actor) => actor.side === 'home' && actor.player.positionGroup === 'MID')!;
      Object.assign(owner, { x: 65, y: 50 });
      s.give(owner);
      const marker = s.match.actors.find((actor) => actor.side === 'away' && actor.player.positionGroup === 'DEF' && Math.abs(actor.homeY - 34) < 16)!;
      s.match.away.formation.slots.find((slot) => slot.playerId === marker.player.id)!.instruction.marking = 'man';
      return tacticalIntent(marker, owner, s.match.ball, s.match.actors, s.match.away, -1, 0, 'normal', { scoreDiff: 0, minute: 30, lostTicks: 100000, shortHanded: false, flank }).y;
    };
    expect(y(1)).toBe(y(0));
  });
});

describe('Players who are especially good at something', () => {
  it('are only those who stand out from their own attributes and from the team', () => {
    const { match, mates } = stage({ average: true, own: [[60, 34], [50, 20]] });
    expect(strengthsOf(mates[0].player, match.away)).toEqual(NO_STRENGTHS);
    const other = stage({ average: true, own: [[60, 34], [50, 20]] });
    gifted(other, other.mates[0], 'dribbling', 'passing');
    expect(strengthsOf(other.mates[0].player, other.match.away)).toMatchObject({ dribbler: 1, playmaker: 0, runner: 0, star: 0 });
  });

  it('take a lone defender on far more often as dribblers than as passers of the same overall', () => {
    const tries = (strong: keyof PlayerAttributes, weak: keyof PlayerAttributes) => {
      const s = stage({ average: true, own: [[50, 34]], others: [[47.6, 34.2]] });
      gifted(s, s.mates[0], strong, weak);
      // The man comes at him.
      s.rivals[0].vx = 4;
      let count = 0;
      for (let index = 0; index < 400; index++) if (aiTakeOn(s.match, s.mates[0], 2.4)) count++;
      return count;
    };
    expect(tries('dribbling', 'passing')).toBeGreaterThan(tries('passing', 'shooting') * 2);
  });

  it('look for the one against one instead of the empty space', () => {
    const goesAt = (strong: keyof PlayerAttributes, weak: keyof PlayerAttributes) => {
      const s = stage({ average: true, own: [[60, 34]], others: [[50, 34]] });
      gifted(s, s.mates[0], strong, weak);
      s.match.chooseAiIntent(s.mates[0]);
      return Math.abs(s.mates[0].intentY - 34) < 1;
    };
    expect(goesAt('dribbling', 'shooting')).toBe(true);
    expect(goesAt('passing', 'shooting')).toBe(false);
  });

  it('shoot sooner, run further ahead, see men further away and draw the crosses', () => {
    const actor = stage({ average: true, own: [[60, 34]] }).mates[0];
    expect(attackStyle(actor, { ...NO_STRENGTHS, finisher: 1 }).shotBias).toBeCloseTo(attackStyle(actor).shotBias - T.star.shootsSooner, 10);

    const ahead = (strong: keyof PlayerAttributes) => {
      const s = stage({ average: true }), men = s.match.actors.filter((actor) => actor.side === 'away'), owner = men.find((actor) => actor.player.positionGroup === 'MID')!;
      // The line of the opponents still holds the forwards; from midfield he gets away.
      const winger = men.filter((actor) => actor.player.positionGroup === 'MID').at(-1)!;
      Object.assign(owner, { x: 65, y: 34 });
      s.give(owner);
      gifted(s, winger, strong, 'shooting');
      return FIELD_LENGTH - tacticalIntent(winger, owner, s.match.ball, s.match.actors, s.match.away, -1).x;
    };
    expect(ahead('pace')).toBeGreaterThan(ahead('dribbling') + 1);

    const sees = (strong: keyof PlayerAttributes) => {
      const s = stage({ average: true, own: [[80, 34], [40, 34]] });
      gifted(s, s.mates[0], strong, 'physical');
      return s.match.bestPassOption(s.mates[0], -1);
    };
    expect(sees('passing')?.target).toBeTruthy();
    expect(sees('pace')).toBeNull();

    const s = stage({ average: true, own: [[12, 4], [8, 31], [8, 37]] });
    const first = crossRunner(s.match, s.mates[0], 0, 0)!, second = s.mates.slice(1).find((mate) => mate !== first)!;
    const again = stage({ average: true, own: [[12, 4], [8, 31], [8, 37]] }), target = again.mates[s.mates.indexOf(second)];
    gifted(again, target, 'physical', 'passing');
    expect(crossRunner(again.match, again.mates[0], 0, 0)).toBe(target);
  });

  it('get the ball a little more often when they stand out, by a bounded amount', () => {
    const value = (overall: number) => {
      const s = stage({ average: true, own: [[60, 34], [50, 30]] });
      s.mates[1].player.overall = overall;
      return s.match.bestPassOption(s.mates[0], -1)!.value;
    };
    expect(value(95) - value(70)).toBeCloseTo(T.star.wanted, 10);
    expect(value(72)).toBeCloseTo(value(70), 10);
  });

  it('need less room for a duel in the cage', () => {
    const possible = (small: boolean) => {
      const s = stage({ average: true, small, own: [[30, 14]], others: [[27.6, 14], [30, 17.2]] });
      gifted(s, s.mates[0], 'dribbling', 'passing');
      for (let index = 0; index < 200; index++) if (aiTakeOn(s.match, s.mates[0], 2.4)) return true;
      return false;
    };
    expect(possible(true)).toBe(true);
    expect(possible(false)).toBe(false);
  });
});

describe('A defence that is attacked down one flank', () => {
  /** One attack of the home side (it attacks towards x = length in the first half), down its right or left or through the middle. */
  const attack = (s: ReturnType<typeof stage>, across: number, end = across) => {
    const { match } = s, owner = match.actors.find((actor) => actor.side === 'home' && actor.player.positionGroup === 'MID')!;
    for (const depth of [0.45, 0.7, 0.9]) {
      const forward = match.attackDirection('home') > 0, where = depth > 0.8 ? end : across;
      Object.assign(owner, { x: FIELD_LENGTH * (forward ? depth : 1 - depth), y: FIELD_WIDTH * (forward ? where : 1 - where) });
      s.give(owner);
      noteFlank(match);
    }
  };

  /** Nobody has the ball for so many football minutes. */
  const wait = ({ match }: ReturnType<typeof stage>, minutes: number) => {
    match.ball.ownerId = null;
    for (let tick = 0; tick < minutes * match.totalSeconds * 60 / 90; tick++) noteFlank(match);
  };

  it.each([1, 3, 7, 10])('notices it after three attacks on hard, one later on normal and never on easy, with one every %i minutes', (minutes) => {
    const seen = (difficulty: Difficulty, end: number) => {
      const s = stage({ difficulty });
      for (let count = 1; count <= 8; count++) {
        attack(s, 0.9, end);
        if (flankLean(s.match, 'away')) return count;
        wait(s, minutes);
      }
      return Infinity;
    };
    // Finished out wide or in the middle.
    for (const end of [0.9, 0.5]) expect([seen('hard', end), seen('normal', end), seen('easy', end)]).toEqual([3, 4, Infinity]);
  });

  it('counts one attack once, however often the ball comes back to the area', () => {
    const s = stage(), heat = () => s.match.football.flankHeat!.home;
    attack(s, 0.9);
    const once = heat(), men = s.match.actors.filter((actor) => actor.player.positionGroup === 'DEF'), rival = men.find((actor) => actor.side === 'away')!, own = men.find((actor) => actor.side === 'home')!;
    // Cleared to somebody at the edge of the last third, won back, and in again.
    for (const actor of [rival, own]) { Object.assign(actor, { x: FIELD_LENGTH * 0.72, y: 60 }); s.give(actor); noteFlank(s.match); }
    expect(heat()).toBeCloseTo(once, 3);
    // Through the middle first and then out to the wing has come down the wing as well.
    const late = stage();
    attack(late, 0.5, 0.9);
    expect(late.match.football.flankHeat!.home).toBeCloseTo(T.flank.weight, 10);
  });

  it('does not lean when the attacks come from everywhere, and forgets', () => {
    const s = stage();
    for (const across of [0.9, 0.5, 0.1, 0.5, 0.9, 0.1]) attack(s, across);
    expect(flankLean(s.match, 'away')).toBe(0);
    for (let count = 0; count < 5; count++) attack(s, 0.9);
    const heat = s.match.football.flankHeat!.home;
    expect(flankLean(s.match, 'away')).toBeGreaterThan(0.5);
    // A single one down the other side is enough for a start.
    const other = stage();
    for (let count = 0; count < 4; count++) attack(other, 0.9);
    expect(flankLean(other.match, 'away')).toBeGreaterThan(0);
    attack(other, 0.1);
    expect(flankLean(other.match, 'away')).toBe(0);
    wait(s, T.flank.minutes);
    expect(s.match.football.flankHeat!.home).toBeCloseTo(heat / 2, 2);
    expect(flankLean(s.match, 'away')).toBe(0);
  });

  it('remembers the same flank after the change of ends', () => {
    const s = stage();
    for (let count = 0; count < 4; count++) attack(s, 0.9);
    const before = flankLean(s.match, 'away'), direction = s.match.attackDirection('home');
    s.match.halftimeReached = true;
    s.match.phase = 'secondHalf';
    expect(s.match.attackDirection('home')).toBe(-direction);
    expect(flankLean(s.match, 'away')).toBe(-before);
  });

  it('has no field until it is needed, takes a missing one for 0 and starts anew with a new situation', () => {
    const s = stage();
    expect(s.match.football.flankHeat).toBeUndefined();
    expect(flankLean(s.match, 'away')).toBe(0);
    for (let count = 0; count < 4; count++) attack(s, 0.9);
    s.match.setupScenario({ home: [{ index: 1, x: 40, y: 30 }], away: [{ index: 1, x: 60, y: 30 }], ball: { x: 50, y: 30 } });
    expect(s.match.football.flankHeat).toBeUndefined();
  });

  it('tells the player once per flank and half, in both languages', () => {
    const s = stage(), told = () => s.match.events.filter((event) => event.messageKey?.startsWith('match.flankSeen'));
    for (let count = 0; count < 8; count++) attack(s, 0.9);
    expect(told().map((event) => event.messageKey)).toEqual(['match.flankSeen.right']);
    for (let count = 0; count < 12; count++) attack(s, 0.1);
    expect(told().map((event) => event.messageKey)).toEqual(['match.flankSeen.right', 'match.flankSeen.left']);
    for (const language of [TRANSLATIONS.de, TRANSLATIONS.en]) for (const { messageKey } of told()) expect((language as Record<string, string>)[messageKey!]).toContain('{team}');
    const easy = stage({ difficulty: 'easy' });
    for (let count = 0; count < 8; count++) attack(easy, 0.9);
    expect(easy.match.events.some((event) => event.messageKey?.startsWith('match.flankSeen'))).toBe(false);
  });

  it('goes on the same after saving and loading', () => {
    const s = stage();
    for (let count = 0; count < 4; count++) attack(s, 0.9);
    const saved = JSON.parse(JSON.stringify(s.match.checkpoint())), again = stage().match;
    expect(again.restore(saved)).toBe(true);
    expect(again.football.flankHeat).toEqual(s.match.football.flankHeat);
    for (let tick = 0; tick < 300; tick++) { s.match.step(MATCH_TICK, EMPTY_MATCH_COMMAND); again.step(MATCH_TICK, EMPTY_MATCH_COMMAND); }
    expect(again.rng.snapshot()).toEqual(s.match.rng.snapshot());
    expect(again.snapshot().players).toEqual(s.match.snapshot().players);
    expect(again.football).toEqual(s.match.football);
  });
});

describe('One source for the ways of playing', () => {
  it('gives the presets of the tactics page the tactics of the clubs', () => {
    for (const id of PHILOSOPHIES) expect(TACTIC_PRESETS[id]).toMatchObject(PHILOSOPHY_TACTICS[id]);
  });

  it('gives the own club of a new career the chosen philosophy and changes nothing else in the world', () => {
    const start = (managerPhilosophy?: TacticalPhilosophy) => createNewGame({ managerName: 'Mara Voss', clubName: 'Aurora FC', seed: 441401, managerPhilosophy });
    const plain = start(), pressing = start('gegenpress'), own = (game: ReturnType<typeof start>) => game.teams.find((team) => team.id === game.clubId)!;
    expect(detectTacticPreset(own(plain).tactics)).toBe('balanced');
    expect(detectTacticPreset(own(pressing).tactics)).toBe('gegenpress');
    expect(pressing.teams.slice(1).map((team) => [team.id, team.tactics])).toEqual(plain.teams.slice(1).map((team) => [team.id, team.tactics]));
    expect(own(pressing).players.map((player) => player.attributes)).toEqual(own(plain).players.map((player) => player.attributes));
    expect(pressing.league.fixtures).toEqual(plain.league.fixtures);
  });
});
