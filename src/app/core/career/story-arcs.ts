import { ARC_TEXT, FEUD_BOTH_GONE } from '../../data/career-arcs';
import type { MatchResult } from '../../models/match.model';
import type { Player } from '../../models/player.model';
import type { Team } from '../../models/team.model';
import { hash32 } from '../visual-identity';
import { Pair, PeopleLog, fillPair, logFor, sayOnce } from './people-log';

export type ArcId = 'note' | 'farewell' | 'feud';
export type ArcStage = 'asked' | 'promised' | 'refused' | 'kept' | 'broken' | 'gone';
/** A short story of the career. It stores only plain values and the names, so it can be told to the end even when the man has left. */
export interface CareerArc {
  id: ArcId; stage: ArcStage;
  playerId: string; name: string; age: number;
  otherId?: string; other?: string;
  /** Starts that were promised, how many there have been, and the matches there are for them. */
  need: number; have: number; within: number; played: number;
  /** Matches he could not play because of an injury; they do not count against the promise. */
  out?: number;
  season: number; week: number;
  /** Which way he asks; the same story starts differently the next time. */
  way?: number;
  /** Weeks since it ended; after a while somebody remembers once. */
  rested: number; remembered?: true;
}
/** What a turn of the story asks the career to do. The caller applies it; nothing here touches a player. */
export interface ArcEffect { playerId: string; morale: number }
export interface ArcNews { arc: ArcId; playerId: string; title: [de: string, en: string]; text: [de: string, en: string] }
export interface ArcTurn { arcs: CareerArc[]; news: ArcNews[]; effects: ArcEffect[]; log: PeopleLog }
interface When { season: number; week: number }

export const ARCS: readonly ArcId[] = ['note', 'farewell', 'feud'];
const PLAN: Record<ArcId, { need: number; within: number }> = { note: { need: 3, within: 8 }, farewell: { need: 5, within: 10 }, feud: { need: 4, within: 8 } };
/** What the answer and the end of a promise do to the morale of the men in the story. */
export const ARC_MORALE = { yes: 6, no: -4, kept: 14, broken: -18 } as const;
/** Weeks between two stories, how many a season has, and after how long somebody remembers. */
export const ARC_PAUSE = 5;
export const ARCS_PER_SEASON = 2;
export const ARC_MEMORY = 6;
/** Weeks a question stays open. */
export const ARC_PATIENCE = 2;
/** Stories that stay in the save. */
const ARCS_KEPT = 12;

const over = (arc: CareerArc): boolean => arc.stage === 'kept' || arc.stage === 'broken' || arc.stage === 'gone' || arc.stage === 'refused';
export const openArc = (arcs: readonly CareerArc[]): CareerArc | undefined => arcs.find((arc) => !over(arc));
/** Whoever has said that he stops after this season does so; see `retiringPlayers`. */
export const announcedFarewell = (arcs: readonly CareerArc[] | undefined, playerId: string, season: number): boolean => !!arcs?.some((arc) => arc.id === 'farewell' && arc.playerId === playerId && arc.season === season);

/**
 * A new story, if there is room for one and a man it fits. The one that was told longest ago comes first. `retiring` are the men who end their career
 * after this season: only one of them may say goodbye.
 */
export function offerArc(arcs: readonly CareerArc[], own: Team, when: When & { seed: number; weeksLeft: number; retiring: ReadonlySet<string> }): CareerArc | null {
  const now = arcs.filter((arc) => arc.season === when.season);
  if (openArc(arcs) || when.week < 2 || now.length >= ARCS_PER_SEASON || now.some((arc) => when.week - arc.week < ARC_PAUSE)) return null;
  const turn = hash32(`${when.seed}|arc|${when.season}|${when.week}`), men = new Set(arcs.flatMap((arc) => [arc.playerId, arc.otherId])), told = (id: ArcId): number => arcs.map((arc) => arc.id).lastIndexOf(id);
  if (turn % 100 >= 35) return null;
  for (const id of [...ARCS].sort((a, b) => told(a) - told(b) || hash32(`${turn}|${a}`) - hash32(`${turn}|${b}`))) {
    const { need, within } = PLAN[id];
    if (now.some((arc) => arc.id === id) || when.weeksLeft < within) continue;
    const fit = own.players.filter((p) => !men.has(p.id) && p.injuryWeeks <= 0), by = (list: Player[]): Player[] => list.sort((a, b) => hash32(`${turn}|${a.id}`) - hash32(`${turn}|${b.id}`));
    let man: Player | undefined, other: Player | undefined;
    if (id === 'note') man = by(fit.filter((p) => p.age >= 18 && p.age <= 22 && p.seasonStats.appearances <= when.week / 3))[0];
    if (id === 'farewell') man = by(fit.filter((p) => when.retiring.has(p.id)))[0];
    if (id === 'feud') { const pair = by(fit.filter((p) => p.positionGroup !== 'GK' && !when.retiring.has(p.id))); man = pair[0]; other = pair.find((p) => p !== man && p.positionGroup !== man?.positionGroup); if (!other) man = undefined; }
    if (man) return { id, stage: 'asked', playerId: man.id, name: man.lastName, age: man.age, ...(other ? { otherId: other.id, other: other.lastName } : {}), need, have: 0, within, played: 0, season: when.season, week: when.week, way: arcs.filter((arc) => arc.id === id).length + (when.seed % 2), rested: 0 };
  }
  return null;
}

/** The answer. A plain no costs a little now, a broken promise a lot later. */
export function answerArc(arcs: readonly CareerArc[], yes: boolean): Pick<ArcTurn, 'arcs' | 'effects'> {
  const effects: ArcEffect[] = [];
  return { effects, arcs: arcs.map((arc) => { if (arc.stage !== 'asked') return arc; effects.push(...both(arc, yes ? ARC_MORALE.yes : ARC_MORALE.no)); return { ...arc, stage: yes ? 'promised' : 'refused' }; }) };
}

/** One match of ours was played. */
export function arcsAfterMatch(arcs: readonly CareerArc[], result: MatchResult, own: Team, when: When, past?: PeopleLog): ArcTurn {
  return turn(arcs, when, past, (arc, end) => {
    if (arc.stage !== 'promised') return arc;
    const started = (id?: string): boolean => !id || (result.participation ? result.participation[id]?.started === true : result.ratings[id] !== undefined), lame = (id?: string): boolean => !!id && !started(id) && own.players.some((p) => p.id === id && p.injuryWeeks > 0);
    if (lame(arc.playerId) || lame(arc.otherId)) return { ...arc, out: (arc.out ?? 0) + 1 };
    const next = { ...arc, played: arc.played + 1, have: arc.have + (started(arc.playerId) && started(arc.otherId) ? 1 : 0) };
    return next.have >= next.need ? end(next, 'kept') : next.need - next.have > next.within - next.played ? end(next, 'broken') : next;
  });
}

/** The end of a week: whoever has left takes his story with him, an unanswered question turns into a no, and later somebody remembers. */
export function arcsNextWeek(arcs: readonly CareerArc[], own: Team, when: When, past?: PeopleLog): ArcTurn {
  return turn(arcs, when, past, (arc, end, tell) => {
    const here = (id?: string): boolean => !id || own.players.some((p) => p.id === id), all = here(arc.playerId) && here(arc.otherId), later = when.season !== arc.season;
    if (!over(arc) && later) {
      // The season ran out. An injury is nobody's fault, and a man who stopped as he said he would has not run away.
      if (arc.stage === 'asked' || arc.out) return { ...arc, stage: 'refused' };
      if (all) return end(arc, 'broken');
      return arc.id === 'farewell' ? { ...arc, stage: 'broken' } : end(arc, 'gone');
    }
    if (!over(arc) && !all) return end(arc, 'gone');
    if (arc.stage === 'asked' && when.week - arc.week >= ARC_PATIENCE) return end(arc, 'ignored');
    if (!over(arc) || arc.remembered || arc.stage === 'gone' || arc.stage === 'asked' || arc.stage === 'promised') return arc;
    // Of a farewell people only talk once he has really stopped; until then the weeks do not count.
    const gone = arc.id === 'farewell' && arc.stage !== 'refused';
    if (gone ? !later || here(arc.playerId) : !all || own.players.some((p) => (p.id === arc.playerId || p.id === arc.otherId) && p.injuryWeeks > 0)) return arc;
    const rested = arc.rested + 1;
    if (rested < ARC_MEMORY) return { ...arc, rested };
    tell(arc, `${arc.id}.later.${arc.stage}`, ARC_TEXT[arc.id].later[arc.stage]);
    return { ...arc, rested, remembered: true };
  }, (arc) => (arc.otherId && !own.players.some((p) => p.id === arc.playerId || p.id === arc.otherId) ? [FEUD_BOTH_GONE] : ARC_TEXT[arc.id].on.gone));
}

type End = 'kept' | 'broken' | 'gone' | 'ignored';
type Tell = (arc: CareerArc, list: string, lines: readonly Pair[]) => void;
function turn(arcs: readonly CareerArc[], when: When, past: PeopleLog | undefined, step: (arc: CareerArc, end: (arc: CareerArc, how: End) => CareerArc, tell: Tell) => CareerArc, goneLines: (arc: CareerArc) => readonly Pair[] = (arc) => ARC_TEXT[arc.id].on.gone): ArcTurn {
  const news: ArcNews[] = [], effects: ArcEffect[] = [], log = logFor(past, when.season);
  const tell: Tell = (arc, list, lines) => { const line = sayOnce(log, list, lines, `${arc.playerId}|${arc.season}`); if (line) news.push({ arc: arc.id, playerId: arc.playerId, title: fillPair(ARC_TEXT[arc.id].title, wordsOf(arc)), text: fillPair(line, wordsOf(arc)) }); };
  const end = (arc: CareerArc, how: End): CareerArc => {
    const lines = how === 'gone' ? goneLines(arc) : ARC_TEXT[arc.id].on[how];
    tell(arc, lines.length === 1 && how === 'gone' ? `${arc.id}.allGone` : `${arc.id}.${how}`, lines);
    if (how !== 'gone') effects.push(...both(arc, how === 'ignored' ? ARC_MORALE.no : ARC_MORALE[how]));
    return { ...arc, stage: how === 'ignored' ? 'refused' : how, rested: 0 };
  };
  return { arcs: arcs.map((arc) => step(arc, end, tell)).slice(-ARCS_KEPT), news, effects, log };
}

/** Question, both answers and what was agreed, ready to be shown. */
export function arcQuestion(arc: CareerArc): Record<'title' | 'ask' | 'yes' | 'no' | 'deal', [de: string, en: string]> {
  const text = ARC_TEXT[arc.id], words = wordsOf(arc);
  return { title: fillPair(text.title, words), ask: fillPair(text.ask[(arc.way ?? 0) % text.ask.length], words), yes: fillPair(text.yes, words), no: fillPair(text.no, words), deal: fillPair(text.deal, words) };
}

const both = (arc: CareerArc, morale: number): ArcEffect[] => [arc.playerId, arc.otherId].filter((id): id is string => !!id).map((playerId) => ({ playerId, morale }));
const wordsOf = (arc: CareerArc) => ({ name: arc.name, other: arc.other, n: arc.need, w: arc.within, age: arc.age });
