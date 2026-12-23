import type { MatchEvent, ShotRecord, Side } from '../../../models/match.model';
import { FULL_PITCH, PitchGeometry, SMALL_PITCH } from '../../../core/football/match-types';

/** A moment worth showing again at half-time and full time. */
export interface KeyScene {
  minute: number;
  side: Side | null;
  kind: 'goal' | 'chance' | 'red' | 'penalty' | 'post';
  /** Who it was about. */
  title: string;
  /** What happened, in one line. */
  detail: string;
  /** The player belongs to the other side: `side` is the one the goal counts for. */
  ownGoal?: boolean;
  shot?: ShotRecord;
}

export interface KeySceneSource {
  events: readonly MatchEvent[];
  shots: readonly ShotRecord[];
  names: Record<string, string>;
}

export const KEY_SCENE_LIMIT = 12;
/** Chances below this xG are not worth a line, and no more than three misses are shown. */
export const BIG_CHANCE_XG = 0.2;
export const BIG_CHANCES = 3;
/** Football minutes that can pass between the whistle and the penalty: a short match packs one into a few seconds. */
const PENALTY_WAIT = 10;

/** What stays when there are too many scenes. */
const RANK: Record<KeyScene['kind'], number> = { goal: 0, red: 1, penalty: 2, post: 3, chance: 4 };

const other = (side: Side): Side => (side === 'home' ? 'away' : 'home');

/** The pitch a shot was struck on. The record does not name it, but its distance to goal only fits one of the two. */
export function shotPitch(shot: ShotRecord): PitchGeometry {
  if (shot.distance === undefined) return FULL_PITCH;
  const misfit = (pitch: PitchGeometry) => Math.abs(Math.hypot(pitch.length - shot.x, pitch.width / 2 - shot.y) - shot.distance!);
  return misfit(SMALL_PITCH) < misfit(FULL_PITCH) ? SMALL_PITCH : FULL_PITCH;
}

function fromSpot(shot: ShotRecord): boolean {
  const pitch = shotPitch(shot);
  return Math.abs(pitch.length - pitch.penaltySpot - shot.x) <= 2.5 && Math.abs(pitch.width / 2 - shot.y) <= 1.5;
}

/** Goals, the biggest misses, red cards, missed penalties and hits on the woodwork, in the order they happened. */
export function keyScenes(source: KeySceneSource, pick: (de: string, en: string) => string, limit = KEY_SCENE_LIMIT): KeyScene[] {
  const { events, shots, names } = source;
  const used = new Set<ShotRecord>();
  const found: { scene: KeyScene; order: number }[] = [];
  const add = (scene: KeyScene, order: number) => found.push({ scene, order });
  const nameOf = (event: MatchEvent) => event.playerName ?? String(event.params?.['player'] ?? names[event.playerId ?? ''] ?? '');

  const penalties = new Set<ShotRecord>();
  for (const event of events) {
    if (event.messageKey !== 'match.penalty' || !event.side) continue;
    // The event belongs to the side that fouled; the other one takes the penalty.
    const taker = other(event.side);
    const shot = shots.find((candidate) => candidate.side === taker && !penalties.has(candidate) && fromSpot(candidate)
      && candidate.minute >= event.minute && candidate.minute <= event.minute + PENALTY_WAIT);
    if (shot) penalties.add(shot);
  }

  /** Who stopped a shot; empty when more shots fell in that minute, because the log cannot tell them apart. */
  const stoppedBy = (shot: ShotRecord): string => {
    const near = (minute: number) => minute >= shot.minute && minute <= shot.minute + 1;
    if (shots.filter((candidate) => candidate.side === shot.side && Math.abs(candidate.minute - shot.minute) <= 1).length > 1) return '';
    const save = events.find((event) => event.type === 'save' && event.side === other(shot.side) && near(event.minute));
    if (!save) return '';
    const keeper = String(save.params?.['keeper'] ?? save.playerName ?? names[save.playerId ?? ''] ?? '');
    return keeper ? pick(`gehalten von ${keeper}`, `saved by ${keeper}`) : '';
  };
  // A no-break space keeps the number on the line of its unit.
  const chanceValue = (shot: ShotRecord) => `xG\u00a0${shot.xG.toFixed(2)}`;

  const score = { home: 0, away: 0 };
  events.forEach((event, order) => {
    if (event.type === 'goal' && event.side) {
      score[event.side]++;
      const result = `${score.home}:${score.away}`;
      if (event.ownGoal) {
        add({ minute: event.minute, side: event.side, kind: 'goal', title: nameOf(event), detail: pick(`Eigentor zum ${result}`, `Own goal, ${result}`), ownGoal: true }, order);
        return;
      }
      const candidates = shots.filter((shot) => shot.goal && shot.side === event.side && !used.has(shot) && event.minute - shot.minute >= 0 && event.minute - shot.minute <= 1);
      const shot = candidates.find((candidate) => candidate.playerId === event.playerId) ?? candidates[0];
      if (shot) used.add(shot);
      const parts = [shot && penalties.has(shot) ? pick(`Elfmeter zum ${result}`, `Penalty, ${result}`) : pick(`Tor zum ${result}`, `Goal, ${result}`)];
      if (event.params?.['by']) parts.push(pick(`abgefälscht von ${event.params['by']}`, `deflected off ${event.params['by']}`));
      if (event.assistName) parts.push(`${pick('Vorlage', 'Assist')} ${event.assistName}`);
      add({ minute: event.minute, side: event.side, kind: 'goal', title: nameOf(event), detail: parts.join(' · '), ...(shot ? { shot } : {}) }, order);
    } else if (event.type === 'red') {
      add({ minute: event.minute, side: event.side, kind: 'red', title: nameOf(event), detail: pick('Rote Karte', 'Red card') }, order);
    }
  });

  const missedPenalties = [...penalties].filter((shot) => !shot.goal);
  const woodworkShots = new Set<ShotRecord>();
  let looseMinute = -1;
  events.forEach((event, order) => {
    if (event.messageKey !== 'match.post') return;
    const recent = shots.filter((shot) => event.minute - shot.minute >= 0 && event.minute - shot.minute <= 1).reverse();
    const own = recent.filter((shot) => shot.playerId === event.playerId);
    // The last touch may be a keeper's fingertips, so the latest shot counts when the toucher took none.
    const shot = own.find((candidate) => !candidate.goal) ?? own[0] ?? recent[0];
    if (shot) {
      if (shot.goal || woodworkShots.has(shot)) return;
      woodworkShots.add(shot);
      if (penalties.has(shot)) return;
      used.add(shot);
      const title = names[shot.playerId] ?? '';
      add({ minute: shot.minute, side: shot.side, kind: 'post', title, detail: `${pick('Aluminiumtreffer', 'Hit the woodwork')} · ${chanceValue(shot)}`, shot }, order);
    } else if (event.minute !== looseMinute) {
      looseMinute = event.minute;
      add({ minute: event.minute, side: event.side, kind: 'post', title: names[event.playerId ?? ''] ?? '', detail: pick('Aluminiumtreffer', 'Hit the woodwork') }, order);
    }
  });

  for (const shot of missedPenalties) {
    used.add(shot);
    const how = woodworkShots.has(shot) ? pick('ans Aluminium', 'off the woodwork') : stoppedBy(shot);
    add({ minute: shot.minute, side: shot.side, kind: 'penalty', title: names[shot.playerId] ?? '', detail: [pick('Elfmeter vergeben', 'Penalty missed'), how].filter(Boolean).join(' · '), shot }, -1);
  }

  // One goalmouth scramble is one chance: its best shot stands for the others, or the goal or penalty it led to.
  const listed = found.map(({ scene }) => scene);
  const chances: ShotRecord[] = [];
  for (const shot of shots.filter((candidate) => !candidate.goal && !used.has(candidate) && candidate.xG >= BIG_CHANCE_XG).sort((a, b) => b.xG - a.xG)) {
    if (chances.length === BIG_CHANCES) break;
    if (chances.some((kept) => kept.side === shot.side && Math.abs(kept.minute - shot.minute) <= 1)) continue;
    if (listed.some((scene) => scene.side === shot.side && (scene.minute === shot.minute || scene.shot?.minute === shot.minute))) continue;
    chances.push(shot);
  }
  for (const shot of chances) {
    add({ minute: shot.minute, side: shot.side, kind: 'chance', title: names[shot.playerId] ?? '', detail: [pick('Großchance', 'Big chance'), stoppedBy(shot), chanceValue(shot)].filter(Boolean).join(' · '), shot }, -1);
  }

  // Too many scenes: the most important kinds stay, and of the misses the biggest (they are already in that order).
  const kept = found.length > limit ? [...found].sort((a, b) => RANK[a.scene.kind] - RANK[b.scene.kind]).slice(0, Math.max(0, limit)) : found;
  return [...kept].sort((a, b) => a.scene.minute - b.scene.minute || a.order - b.order).map((entry) => entry.scene);
}
