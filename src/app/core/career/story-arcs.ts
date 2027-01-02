import { ARC_TEXT } from '../../data/career-arcs';
import type { MatchResult } from '../../models/match.model';
import type { Player } from '../../models/player.model';
import type { Team } from '../../models/team.model';
import { hash32 } from '../visual-identity';

export type ArcId = 'note' | 'farewell' | 'feud';
export type ArcStage = 'asked' | 'promised' | 'refused' | 'kept' | 'broken' | 'gone';
/** A short story of the career. It stores only plain values and the names, so it can be told to the end even when the man has left. */
export interface CareerArc {
  id: ArcId; stage: ArcStage;
  playerId: string; name: string; age: number;
  otherId?: string; other?: string;
  /** Starts that were promised, how many there have been, and the matches there are for them. */
  need: number; have: number; within: number; played: number;
  season: number; week: number;
  /** Weeks since it ended; after a while he remembers once. */
  rested: number; remembered?: true;
}
/** What a turn of the story asks the career to do. The caller applies it; nothing here touches a player. */
export interface ArcEffect { playerId: string; morale: number }
export interface ArcTurn { arcs: CareerArc[]; news: { arc: ArcId; playerId: string; text: [string, string] }[]; effects: ArcEffect[] }

export const ARCS: readonly ArcId[] = ['note', 'farewell', 'feud'];
const PLAN: Record<ArcId, { need: number; within: number }> = { note: { need: 3, within: 8 }, farewell: { need: 5, within: 10 }, feud: { need: 4, within: 8 } };
/** Weeks between two stories, and after which a man remembers. */
export const ARC_PAUSE = 5;
export const ARC_MEMORY = 6;

const over = (arc: CareerArc): boolean => arc.stage === 'kept' || arc.stage === 'broken' || arc.stage === 'gone' || arc.stage === 'refused';
export const openArc = (arcs: readonly CareerArc[]): CareerArc | undefined => arcs.find((arc) => !over(arc));

/** A new story, if there is room for one and a man it fits. `starts` counts the starts of this season. Every story is told once in a season at most. */
export function offerArc(arcs: readonly CareerArc[], own: Team, starts: Readonly<Record<string, number>>, when: { season: number; week: number; seed: number; weeksLeft: number }): CareerArc | null {
  if (openArc(arcs) || arcs.some((arc) => arc.season === when.season && when.week - arc.week < ARC_PAUSE)) return null;
  const turn = hash32(`${when.seed}|arc|${when.season}|${when.week}`), told = new Set(arcs.filter((arc) => arc.season === when.season).map((arc) => arc.id)), men = new Set(arcs.map((arc) => arc.playerId));
  if (turn % 100 >= 45) return null;
  for (let i = 0; i < ARCS.length; i++) {
    const id = ARCS[(turn + i) % ARCS.length], { need, within } = PLAN[id];
    if (told.has(id) || when.weeksLeft < within) continue;
    const fit = own.players.filter((p) => !men.has(p.id) && p.injuryWeeks <= 0), few = (p: Player): number => starts[p.id] ?? 0, by = (list: Player[]): Player[] => list.sort((a, b) => hash32(`${turn}|${a.id}`) - hash32(`${turn}|${b.id}`));
    let man: Player | undefined, other: Player | undefined;
    if (id === 'note') man = by(fit.filter((p) => p.age >= 18 && p.age <= 22 && few(p) <= when.week / 3))[0];
    if (id === 'farewell') man = by(fit.filter((p) => p.age >= 34))[0];
    if (id === 'feud') { const pair = by(fit.filter((p) => p.positionGroup !== 'GK')); man = pair[0]; other = pair.find((p) => p !== man && p.positionGroup !== man?.positionGroup); if (!other) man = undefined; }
    if (man) return { id, stage: 'asked', playerId: man.id, name: man.lastName, age: man.age, ...(other ? { otherId: other.id, other: other.lastName } : {}), need, have: 0, within, played: 0, season: when.season, week: when.week, rested: 0 };
  }
  return null;
}

/** The answer. A plain no costs a little now, a broken promise a lot later. */
export function answerArc(arcs: readonly CareerArc[], yes: boolean): ArcTurn {
  const effects: ArcEffect[] = [];
  return { effects, news: [], arcs: arcs.map((arc) => { if (arc.stage !== 'asked') return arc; effects.push({ playerId: arc.playerId, morale: yes ? 6 : -4 }); return { ...arc, stage: yes ? 'promised' : 'refused' }; }) };
}

/** One match of ours was played. */
export function arcsAfterMatch(arcs: readonly CareerArc[], result: MatchResult): ArcTurn {
  return turn(arcs, (arc, end) => {
    if (arc.stage !== 'promised') return arc;
    const started = (id?: string): boolean => !id || (result.participation ? result.participation[id]?.started === true : result.ratings[id] !== undefined);
    const next = { ...arc, played: arc.played + 1, have: arc.have + (started(arc.playerId) && started(arc.otherId) ? 1 : 0) };
    return next.have >= next.need ? end(next, 'kept', 14) : next.need - next.have > next.within - next.played ? end(next, 'broken', -18) : next;
  });
}

/** The end of a week: whoever has left takes his story with him, an unanswered question turns into a no, and later a man remembers. */
export function arcsNextWeek(arcs: readonly CareerArc[], own: Team, when: { season: number; week: number }): ArcTurn {
  return turn(arcs, (arc, end, tell) => {
    const here = (id?: string): boolean => !id || own.players.some((p) => p.id === id);
    if (!over(arc) && !(here(arc.playerId) && here(arc.otherId))) return end(arc, 'gone', 0);
    if (arc.stage === 'promised' && when.season !== arc.season) return end(arc, 'broken', -18);
    if (arc.stage === 'asked' && (when.season !== arc.season || when.week - arc.week >= 2)) return { ...arc, stage: 'refused' };
    if (!over(arc) || arc.remembered || arc.stage === 'gone') return arc;
    const rested = arc.rested + 1, text = ARC_TEXT[arc.id].later[arc.stage as 'kept' | 'broken' | 'refused'];
    if (rested < ARC_MEMORY || !text || !here(arc.otherId) || (arc.id !== 'farewell' && !here(arc.playerId))) return { ...arc, rested };
    tell(arc, text);
    return { ...arc, rested, remembered: true };
  });
}

function turn(arcs: readonly CareerArc[], step: (arc: CareerArc, end: (arc: CareerArc, stage: 'kept' | 'broken' | 'gone', morale: number) => CareerArc, tell: (arc: CareerArc, text: readonly [string, string]) => void) => CareerArc): ArcTurn {
  const news: ArcTurn['news'] = [], effects: ArcEffect[] = [], tell = (arc: CareerArc, text: readonly [string, string]): void => { news.push({ arc: arc.id, playerId: arc.playerId, text: fillArc(text, arc) }); };
  const end = (arc: CareerArc, stage: 'kept' | 'broken' | 'gone', morale: number): CareerArc => {
    tell(arc, ARC_TEXT[arc.id].on[stage]!);
    for (const playerId of [arc.playerId, arc.otherId]) if (morale && playerId) effects.push({ playerId, morale });
    return { ...arc, stage, rested: 0 };
  };
  return { arcs: arcs.map((arc) => step(arc, end, tell)), news, effects };
}

/** Question and both answers, ready to be shown. */
export function arcQuestion(arc: CareerArc): { title: [string, string]; ask: [string, string]; yes: [string, string]; no: [string, string] } {
  const text = ARC_TEXT[arc.id];
  return { title: fillArc(text.title, arc), ask: fillArc(text.ask[hash32(`${arc.playerId}|${arc.week}`) % text.ask.length], arc), yes: fillArc(text.yes, arc), no: fillArc(text.no, arc) };
}

const fillArc = (pair: readonly [string, string], arc: CareerArc): [string, string] => pair.map((text) => text.replaceAll('{name}', arc.name).replaceAll('{other}', arc.other ?? '').replaceAll('{n}', String(arc.need)).replaceAll('{w}', String(arc.within)).replaceAll('{age}', String(arc.age))) as [string, string];
