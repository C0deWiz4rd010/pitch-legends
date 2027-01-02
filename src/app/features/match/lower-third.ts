import type { MatchEvent, ShotRecord, Side } from '../../models/match.model';

/** A broadcast caption at the bottom of the picture: what just happened and to whom. */
export interface LowerThird {
  kind: 'goal' | 'own-goal' | 'yellow' | 'red' | 'sub' | 'injury' | 'signature' | 'notice' | 'rival';
  side: Side | null;
  /** Small line on top: what it is and the minute. */
  kicker: string;
  /** The name in large letters. */
  title: string;
  /** One line of detail under it. */
  detail: string;
}

export interface LowerThirdContext {
  pick(de: string, en: string): string;
  teamName(side: Side): string;
  /** The score right after the event, as "2:1". */
  score: string;
  shots: readonly ShotRecord[];
}

/** Seconds a caption stays up, and the pause before the next one. */
export const LOWER_THIRD_SECONDS = 4.2;
export const LOWER_THIRD_GAP = 0.35;
const SIGNATURE_SECONDS = 2.6;
/** A whole sentence takes longer to read than a name. */
const RIVAL_SECONDS = 6;
const SIGNATURE_INTERVAL = 15_000;

const param = (event: MatchEvent, key: string): string => String(event.params?.[key] ?? '');

/** The man of the other side everybody is talking about, introduced once at kick-off. */
export function rivalBanner(name: string, line: readonly [de: string, en: string], side: Side, pick: LowerThirdContext['pick']): LowerThird {
  return { kind: 'rival', side, kicker: pick('Ein alter Bekannter', 'An old acquaintance'), title: name, detail: pick(line[0], line[1]) };
}

/** The caption an event gets, or null for events that are not shown as one (shots, fouls, kick-off …). */
export function lowerThirdFor(event: MatchEvent, c: LowerThirdContext): LowerThird | null {
  const minute = `${event.minute}'`;
  const team = event.side ? c.teamName(event.side) : '';
  switch (event.type) {
    case 'goal': {
      if (event.ownGoal) {
        return { kind: 'own-goal', side: event.side, kicker: `${c.pick('Eigentor', 'Own goal')} · ${minute}`, title: event.playerName ?? param(event, 'player'), detail: `${team} ${c.score}` };
      }
      // The shot that went in, for its xG (the last goal of the side in the shot log).
      let xG: number | null = null;
      for (let index = c.shots.length - 1; index >= 0; index--) {
        const shot = c.shots[index];
        if (shot.side === event.side && shot.goal) { xG = shot.xG; break; }
      }
      const parts = [`${team} ${c.score}`];
      if (event.params?.['by']) parts.push(`${c.pick('abgefälscht von', 'deflected off')} ${param(event, 'by')}`);
      if (event.assistName) parts.push(`${c.pick('Vorlage', 'Assist')} ${event.assistName}`);
      if (xG !== null) parts.push(`xG ${xG.toFixed(2)}`);
      return { kind: 'goal', side: event.side, kicker: `${c.pick('Tor', 'Goal')} · ${minute}`, title: event.playerName ?? param(event, 'player'), detail: parts.join(' · ') };
    }
    case 'commentary': {
      if (event.messageKey?.startsWith('match.flankSeen.')) {
        const right = event.messageKey.endsWith('.right');
        return {
          // The event is the player's, the caption is about the others.
          kind: 'notice', side: event.side === 'home' ? 'away' : 'home', kicker: `${c.pick('Gegner stellt um', 'Opponent adapts')} · ${minute}`,
          title: right ? c.pick('Rechts wird es eng', 'Right flank closing') : c.pick('Links wird es eng', 'Left flank closing'),
          detail: c.pick(`${param(event, 'team')} hat dein Muster erkannt`, `${param(event, 'team')} have read your pattern`),
        };
      }
      const ultimate = event.messageKey === 'match.ultimate';
      if (!ultimate && event.messageKey !== 'match.signature') return null;
      const title = event.playerName ?? param(event, 'player');
      const detail = ultimate ? c.pick('Ultimate aktiviert', 'Ultimate activated') : c.pick(param(event, 'nameDe'), param(event, 'nameEn'));
      if (!title || !detail) return null;
      return { kind: 'signature', side: event.side, kicker: c.pick('Signatur aktiviert', 'Signature activated') + ' · ' + minute, title, detail };
    }
    case 'yellow':
      return { kind: 'yellow', side: event.side, kicker: `${c.pick('Gelbe Karte', 'Yellow card')} · ${minute}`, title: param(event, 'player'), detail: team };
    case 'red':
      return { kind: 'red', side: event.side, kicker: `${c.pick('Rote Karte', 'Red card')} · ${minute}`, title: param(event, 'player'), detail: `${team} · ${c.pick('in Unterzahl', 'down to ten')}` };
    case 'sub':
      return { kind: 'sub', side: event.side, kicker: `${c.pick('Wechsel', 'Substitution')} · ${team} · ${minute}`, title: `▲ ${param(event, 'incoming')}`, detail: `▼ ${param(event, 'outgoing')}` };
    case 'injury':
      return { kind: 'injury', side: event.side, kicker: `${c.pick('Verletzung', 'Injury')} · ${minute}`, title: param(event, 'player'), detail: team };
    default:
      return null;
  }
}

/**
 * Match incidents are shown in order, with a short gap. A goal replay holds the queue until play resumes.
 * Signature activations can fill a free moment but are never kept in the queue.
 */
export class LowerThirdQueue {
  private waiting: LowerThird[] = [];
  private pendingSignature: LowerThird | null = null;
  private nextSignatureAt = 0;
  private until = 0;
  current: LowerThird | null = null;

  push(banner: LowerThird): void {
    if (banner.kind === 'signature') {
      if (!this.current && !this.waiting.length) this.pendingSignature ??= banner;
      return;
    }
    this.waiting.push(banner);
    this.pendingSignature = null;
  }

  clear(): void {
    this.waiting = [];
    this.pendingSignature = null;
    this.nextSignatureAt = 0;
    this.until = 0;
    this.current = null;
  }

  /** Moves on by the clock (milliseconds); returns true when the caption on screen changed. */
  advance(now: number, hold: boolean): boolean {
    const signature = this.pendingSignature;
    this.pendingSignature = null;
    if (hold) return false;
    if (this.current?.kind === 'signature' && this.waiting.length) {
      this.current = null;
      this.until = now;
    }
    if (now < this.until) return false;
    if (this.current) {
      this.current = null;
      this.until = now + LOWER_THIRD_GAP * 1000;
      return true;
    }
    const next = this.waiting.shift() ?? (now >= this.nextSignatureAt ? signature : null);
    if (!next) return false;
    this.current = next;
    const isSignature = next.kind === 'signature';
    this.until = now + (isSignature ? SIGNATURE_SECONDS : next.kind === 'rival' ? RIVAL_SECONDS : LOWER_THIRD_SECONDS) * 1000;
    if (isSignature) this.nextSignatureAt = now + SIGNATURE_INTERVAL;
    return true;
  }
}
