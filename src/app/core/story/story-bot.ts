import { BUILDINGS, TRADE_PRICE } from '../../data/story-mode/finds';
import type { MatchFacts, StoryMatch, StoryState } from '../../models/story-mode.model';
import { SchoolWorld } from '../schoolworld/world';
import { Rng, clamp } from '../util';
import { sceneOf } from '../../data/story-mode/scenes';
import { strengthNow } from './cast';
import { Action, act, lineupFor, waysOf } from './engine';
import { nextStep } from './rules';
import { bonuses } from './match';
import { byId } from './squad';
import { holds } from './cast';
import { poisson } from './year';

/** Plays stories without a screen: for the tests and for the measurements. Matches are estimated, unless `play` really plays them. */
export interface Bot {
  rng: Rng;
  /** Strength the human adds or costs, in points of the team. */
  skill: number;
  /** Takes the sensible way instead of any way. */
  careful: boolean;
  /** Prefers this kind of stop whenever it is offered. */
  likes?: string;
  /** Takes this find whenever it is offered. */
  wants?: string;
  play?: (state: StoryState, match: StoryMatch, lineup: readonly string[]) => MatchFacts;
}

/** Roughly what one find is worth in points of strength: only for estimated matches. */
function worth(s: StoryState, match: StoryMatch): number {
  let sum = 0;
  for (const bonus of bonuses(s)) {
    const share = bonus.who === 'all' ? 1 : bonus.who === 'hero' ? 0.14 : bonus.who === 'GK' ? 0.16 : 0.3;
    for (const e of bonus.effects) sum += share * (e.when ? 0.4 : 1) * (e.op === 'mul' ? Math.abs(1 - e.value) * 10 : e.value > 1 ? e.value * 0.35 : e.value * 6);
  }
  void match;
  return sum;
}

export function guess(bot: Bot, s: StoryState, match: StoryMatch, lineup: readonly string[]): MatchFacts {
  const men = lineup.map((id) => byId(s.players, id)!), rng = bot.rng, power = men.reduce((sum, p) => sum + p.overall * (0.8 + p.fitness * 0.002) + (p.morale - 60) * 0.05, 0) / men.length;
  const gap = power + bot.skill + worth(s, match) - match.strength, base = match.small ? 1.4 : 1.1, mine = poisson(rng, clamp(base + gap * 0.045, 0.12, 4)), theirs = poisson(rng, clamp(base - gap * 0.045, 0.12, 4));
  const drawn = mine === theirs && match.knockout, attack = lineup.filter((_, i) => i >= lineup.length - 4), scorers = Array.from({ length: mine }, () => ({ id: lineup.includes('hero') && rng.bool(0.34) ? 'hero' : rng.pick(attack), minute: rng.int(2, 92) })).sort((a, b) => a.minute - b.minute).map((g) => ({ ...g, late: g.minute >= 85 }));
  const bench = s.players.map((p) => p.id.replace(/^story-/, '')).filter((id) => !lineup.includes(id) && !(s.out[id] > 0)).slice(0, match.small ? 2 : 3);
  return {
    goals: mine, against: theirs, ...(drawn ? { shootout: rng.bool(0.5) ? ('won' as const) : ('lost' as const) } : {}), extraTime: drawn, scorers, assists: scorers.filter(() => rng.bool(0.6)).map(() => rng.pick(lineup)), started: [...lineup], played: [...lineup, ...bench], reds: rng.bool(0.004) ? [rng.pick(lineup)] : [], theirReds: 0, missedPenalties: rng.bool(0.04) ? 1 : 0, ownGoals: 0,
    cleanSheet: theirs === 0, heroSaved: lineup.includes('hero') ? rng.int(0, 3) : 0, best: rng.bool(0.55) ? rng.pick(lineup) : null, injured: rng.bool(0.004) ? [{ id: rng.pick(lineup), rounds: 2 }] : [], ending: Object.fromEntries(men.map((p, i) => [lineup[i], clamp(p.fitness - rng.int(18, 34), 10, 100)])), simulated: true,
  };
}

/** The next move of the bot. Null when nothing is left to do, which must not happen. */
export function decide(bot: Bot, s: StoryState): Action | null {
  const first = s.waiting[0], rng = bot.rng;
  if (!first) {
    if (s.stage !== 'term' || !s.term) return null;
    const ways = waysOf(s);
    if (!ways.length) return null;
    const liked = ways.find((w) => w.kind === bot.likes);
    if (liked) return { do: 'go', stop: liked.id };
    if (!bot.careful) return { do: 'go', stop: rng.pick(ways).id };
    const strength = strengthNow(s), value = (kind: string): number => (kind === 'rest' ? (strength < 62 ? 9 : 1) : kind === 'study' ? (s.marks < 52 ? 8 : 1) : kind === 'training' ? (strength > 60 ? 6 : 2) : kind === 'cage' || kind === 'friendly' ? (strength > 55 ? 5 : 1) : kind === 'lost' ? (s.finds.length < 4 && s.marks > 50 ? 6 : 2) : kind === 'newcomer' ? 4 : 4) + rng.next() * 3;
    return { do: 'go', stop: [...ways].map((w) => ({ w, v: value(w.kind) })).sort((a, b) => b.v - a.v)[0].w.id };
  }
  switch (first.is) {
    case 'scene': {
      const scene = sceneOf(first.scene)!;
      if (!scene.choices || first.picked !== undefined) return { do: 'next' };
      const open = scene.choices.map((choice, index) => ({ choice, index })).filter(({ choice }) => holds(s, choice.when, { school: first.school }));
      return open.length ? { do: 'choose', index: rng.pick(open).index } : null;
    }
    case 'match': { const lineup = lineupFor(s, first.match); return { do: 'played', facts: (bot.play ?? ((a, b, c) => guess(bot, a, b, c)))(s, first.match, lineup) }; }
    case 'drill': return { do: 'drill', group: rng.pick(['DEF', 'MID', 'ATT', 'MID', 'ATT', 'GK'] as const) };
    case 'finds': return { do: 'take', find: bot.wants && first.offer.includes(bot.wants) ? bot.wants : rng.pick(first.offer) };
    case 'drop': return { do: 'drop', find: s.finds.includes(bot.wants ?? '') ? (s.finds.find((f) => f !== bot.wants) ?? first.find) : rng.pick([...s.finds, first.find]) };
    case 'build': { const can = BUILDINGS.filter((b) => (nextStep(s, b)?.price ?? 99) <= s.bricks); return { do: 'build', building: can.length ? rng.pick(can).id : s.finds.length < 4 && s.bricks >= TRADE_PRICE ? 'trade' : null }; }
    case 'sky': return { do: 'sky', weather: s.finds.includes('raincoats') ? 'rain' : rng.pick(first.offer) };
    case 'rule': return { do: 'rule', rule: rng.pick(first.offer) };
    case 'again': return { do: 'again', yes: true };
    case 'newcomer': return { do: 'welcome', yes: rng.bool(0.8) };
    case 'lesson': return { do: 'lesson', lesson: rng.pick(first.offer) };
    case 'opponent': return { do: 'opponent', school: rng.pick(first.offer) };
    case 'ending': return { do: 'goOn' };
    default: return { do: 'next' };
  }
}

/** Plays until the given year begins. Calls `watch` before every move. Throws when the story stands still. */
export function playUntil(world: SchoolWorld, start: StoryState, bot: Bot, year: number, watch?: (state: StoryState, action: Action) => void): StoryState {
  let state = start;
  for (let guard = 0; guard < 4000 && state.year < year; guard++) {
    const action = decide(bot, state);
    if (!action) throw new Error(`Nothing to do in year ${state.year}, ${state.part}, ${state.stage}`);
    watch?.(state, action);
    const next = act(world, state, action);
    if (next === state) throw new Error(`Refused: ${JSON.stringify(action).slice(0, 200)} on ${JSON.stringify(state.waiting[0] ?? state.stage).slice(0, 200)}`);
    state = next;
  }
  if (state.year < year) throw new Error(`Still in year ${state.year} after 4000 moves`);
  return state;
}
