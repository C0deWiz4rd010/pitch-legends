import { Injectable, signal } from '@angular/core';
import type { UrlTree } from '@angular/router';
import { Difficulty } from '../../models/game.model';
import { MatchResult, MatchWeather } from '../../models/match.model';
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
}

/**
 * Hands a match to the match page without touching the career. The request lives in memory only;
 * a reload falls back to the standard practice match, except for lessons, free training and challenges (see `drill-link.ts`).
 */
@Injectable({ providedIn: 'root' })
export class ExhibitionService {
  private readonly pending = signal<ExhibitionRequest | null>(null);
  readonly current = this.pending.asReadonly();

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
