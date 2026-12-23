import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { I18nService } from '../../../core/services/i18n.service';
import { Team } from '../../../models/team.model';
import { ClubCrestComponent } from '../../../shared/components/club-crest.component';

/** The compact score of the live picture: sides, score, minute, red cards, added time and the restart timer. */
@Component({
  selector: 'app-match-score',
  imports: [ClubCrestComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="scoreboard" [style.--sb-home]="colors().home" [style.--sb-away]="colors().away">
      <div class="sb-team">
        @if (home(); as team) { <app-club-crest [team]="team" [size]="26" /> <strong>{{ team.shortName }}</strong> }
        @if (homeReds()) { <span class="sb-reds" role="img" [attr.aria-label]="redLabel(homeReds())">@for (card of marks(homeReds()); track card) { <i></i> }</span> }
      </div>
      <div class="sb-score" role="group" [attr.aria-label]="homeScore() + ':' + awayScore() + ', ' + minute()">
        <span>{{ homeScore() }}</span><b>{{ minute() }} · {{ period() }}</b><span>{{ awayScore() }}</span>
      </div>
      <div class="sb-team right">
        @if (awayReds()) { <span class="sb-reds" role="img" [attr.aria-label]="redLabel(awayReds())">@for (card of marks(awayReds()); track card) { <i></i> }</span> }
        @if (away(); as team) { <strong>{{ team.shortName }}</strong> <app-club-crest [team]="team" [size]="26" /> }
      </div>
    </header>
    <div class="sb-extra">
      @if (stoppage() > 0) { <span class="stoppage-board" role="img" [attr.aria-label]="i18n.pick('Nachspielzeit ', 'Added time ') + stoppage()">+{{ stoppage() }}</span> }
      @if (restartSeconds() > 0) { <span class="restart-timer" role="img" [attr.aria-label]="i18n.pick('Standard wird automatisch ausgeführt in ', 'Restart is taken automatically in ') + restartSeconds()">{{ restartSeconds() }}</span> }
    </div>
  `,
  styles: `
    :host { position: absolute; z-index: 6; top: 12px; left: 50%; width: max-content; max-width: 400px; translate: -50% 0; scale: var(--hud-scale, 1); transform-origin: 50% 0; pointer-events: none; }
    .scoreboard { position: relative; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 12px; min-height: 40px; padding: 4px 16px; overflow: hidden; border: 1px solid var(--hud-line); border-radius: var(--r-xl); background: var(--hud-panel); color: var(--text); }
    .scoreboard::before, .scoreboard::after { content: ''; position: absolute; top: 0; bottom: 0; width: 5px; }
    .scoreboard::before { left: 0; background: var(--sb-home); }
    .scoreboard::after { right: 0; background: var(--sb-away); }
    .sb-team { display: flex; align-items: center; gap: 7px; font: 700 16px/1 var(--font-display); letter-spacing: .02em; }
    .sb-team.right { justify-content: flex-end; }
    .sb-score { display: flex; align-items: center; gap: 9px; }
    .sb-score span { min-width: 20px; text-align: center; font: 700 26px/1 var(--font-display); font-variant-numeric: tabular-nums; }
    .sb-score b { padding: 4px 8px; border-radius: var(--r-md); background: var(--surface-2); color: var(--text-dim); font: 600 13px/1.1 var(--font-body); font-variant-numeric: tabular-nums; white-space: nowrap; }
    .sb-reds { display: inline-flex; gap: 3px; }
    .sb-reds i { width: 7px; height: 11px; border-radius: 1px; background: var(--danger-solid); box-shadow: 0 0 0 1px var(--text); }
    .sb-extra { position: absolute; top: 50%; left: calc(100% + 6px); display: flex; gap: 4px; translate: 0 -50%; }
    .sb-extra span { min-width: 30px; padding: 5px 7px; border-radius: var(--r-md); background: var(--chosen); color: var(--on-chosen); font: 700 16px/1 var(--font-display); text-align: center; font-variant-numeric: tabular-nums; }
    @media (pointer: coarse) {
      :host { top: max(6px, env(safe-area-inset-top)); max-width: min(360px, calc((100vw - 220px) / var(--hud-scale, 1))); }
      .scoreboard { gap: 8px; min-height: 36px; padding: 2px 12px; }
      .sb-team { gap: 5px; font-size: 14px; }
      .sb-score { gap: 6px; }
      .sb-score span { min-width: 16px; font-size: 21px; }
      .sb-score b { padding: 3px 5px; }
    }
  `,
})
export class MatchScoreComponent {
  protected readonly i18n = inject(I18nService);
  readonly home = input<Team | null>(null);
  readonly away = input<Team | null>(null);
  readonly homeScore = input(0);
  readonly awayScore = input(0);
  readonly minute = input('');
  readonly period = input('');
  readonly homeReds = input(0);
  readonly awayReds = input(0);
  readonly stoppage = input(0);
  readonly restartSeconds = input(0);
  readonly colors = input.required<{ home: string; away: string }>();

  protected marks(count: number): number[] { return Array.from({ length: count }, (_, index) => index); }
  protected redLabel(count: number): string { return `${this.i18n.pick('Rote Karten', 'Red cards')}: ${count}`; }
}
