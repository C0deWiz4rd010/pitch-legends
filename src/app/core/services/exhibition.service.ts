import { Location } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { NavigationEnd, Router, type UrlTree } from '@angular/router';
import { Difficulty } from '../../models/game.model';
import { MatchCheckpoint, MatchResult, MatchWeather } from '../../models/match.model';
import { Team } from '../../models/team.model';
import type { TrainingSettings } from '../football/training';

/** Settings of a match outside the career: Legends Team, quick match, challenges, small-sided. */
export interface ExhibitionRequest {
  id: string;
  home: Team;
  away: Team;
  controlledTeamId: string;
  seed: number;
  title: { de: string; en: string };
  /** Where the "continue" button leads after the match. */
  returnUrl: string | UrlTree;
  returnLabel: { de: string; en: string };
  knockout?: boolean;
  weather?: MatchWeather;
  halfMinutes?: 3 | 5 | 8;
  /** Level of the opponents when it is part of the task; otherwise the player's own setting counts. */
  difficulty?: Difficulty;
  /** Skip the preview and kick off immediately. */
  autoStart?: boolean;
  /** Offer "rematch" instead of reporting a result. */
  rematch?: boolean;
  smallSided?: boolean;
  challengeId?: string;
  /** A lesson of the tutorial is played on top of this match. */
  lessonId?: string;
  /** Free training on top of this match. */
  training?: TrainingSettings;
  onResult?: (result: MatchResult) => void;
  /** Report at the final whistle instead of with the "continue" button, so that nobody loses a result by leaving the table of goals. */
  reportAtWhistle?: boolean;
  /** Nobody on our side has seen these opponents play: the preview keeps quiet about them. */
  strangers?: boolean;
  /** Show the teams walking on although the preview is skipped. */
  walkOn?: boolean;
  /** Takes the state of the running match whenever the page would save it. */
  onCheckpoint?: (checkpoint: MatchCheckpoint) => void;
  /** Go on from here instead of kicking off. */
  resume?: MatchCheckpoint;
}

/** The `state` for the way to /play of a match that cannot be started again from the address alone. */
export const exhibitionState = (backTo: string): { exhibition: string } => ({ exhibition: backTo });

/**
 * Hands a match to the match page without touching the career. The request lives in memory only;
 * a reload falls back to the standard practice match, except for lessons, free training and challenges (see `drill-link.ts`)
 * and for matches that name the page which knows about them: a reload or the forward button leads back there.
 */
@Injectable({ providedIn: 'root' })
export class ExhibitionService {
  private readonly pending = signal<ExhibitionRequest | null>(null);
  readonly current = this.pending.asReadonly();

  constructor() {
    const router = inject(Router), location = inject(Location);
    router.events.subscribe((event) => {
      if (!(event instanceof NavigationEnd) || this.pending() || event.urlAfterRedirects.split(/[?#]/)[0] !== '/play') return;
      const back = (location.getState() as { exhibition?: unknown } | null)?.exhibition;
      if (typeof back === 'string' && /^\/(?!\/)/.test(back)) void router.navigateByUrl(back, { replaceUrl: true });
    });
  }

  start(request: ExhibitionRequest): void {
    this.pending.set(request);
  }

  /** Reports the result once and keeps the request for a possible rematch. */
  report(result: MatchResult): void {
    const request = this.pending();
    if (!request?.onResult) return;
    const handler = request.onResult;
    this.pending.set({ ...request, onResult: undefined });
    handler(result);
  }

  clear(): void {
    this.pending.set(null);
  }
}
