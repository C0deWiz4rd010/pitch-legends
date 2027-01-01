import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Team } from '../../models/team.model';
import { ClubCrestComponent } from '../../shared/components/club-crest.component';

/** What the captains hand over before kick-off: a cloth pennant in the colours of the shirt, with fringe, on a cord. */
@Component({
  selector: 'app-pennant',
  imports: [ClubCrestComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 120 190">
      <path d="M12 32Q60 -18 108 32" fill="none" [attr.stroke]="trim()" stroke-width="2.6" /><path d="M12 32Q60 -18 108 32" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="2.6" stroke-dasharray="3 4" />
      <path d="M10 34H110L106 112L60 168L14 112z" [attr.fill]="cloth()" /><path d="M10 34H110L106 112L60 168L14 112z" fill="none" [attr.stroke]="trim()" stroke-width="5" stroke-linejoin="round" stroke-dasharray="1.6 2.2" /><path d="M17 40H103L99 109L60 157L21 109z" fill="none" [attr.stroke]="trim()" stroke-width="1.8" />
      <path d="M60 166v20M57 166l-1 18M63 166l1 18" [attr.stroke]="trim()" stroke-width="2.4" stroke-linecap="round" />
    </svg>
    <app-club-crest [team]="team()" [cloth]="true" [size]="1" />
    <svg viewBox="0 0 120 190" class="folds">
      <defs><linearGradient [attr.id]="id()" x1="0" x2="1" y2=".25"><stop offset="0" stop-color="#fff" stop-opacity=".3" /><stop offset=".3" stop-color="#fff" stop-opacity="0" /><stop offset=".55" stop-color="#000" stop-opacity=".1" /><stop offset=".72" stop-color="#fff" stop-opacity=".08" /><stop offset="1" stop-color="#000" stop-opacity=".3" /></linearGradient></defs>
      <path d="M10 34H110L106 112L60 168L14 112z" [attr.fill]="'url(#' + id() + ')'" /><path d="M10 34H110L106 112L60 168L14 112z" fill="none" stroke="#1c1408" stroke-opacity=".35" stroke-width="1" />
      <path d="M4 32Q60 27 116 32L116 38Q60 33 4 38z" fill="#b98a3c" /><path d="M4 32Q60 27 116 32L116 33.6Q60 28.6 4 33.6z" fill="#f7dc93" />
    </svg>
  `,
  styles: `
    :host { position: relative; display: block; aspect-ratio: 120 / 190; filter: drop-shadow(2px 4px 3px rgb(60 30 8 / 38%)); }
    svg { position: absolute; inset: 0; width: 100%; height: 100%; }
    app-club-crest { position: absolute; left: 24%; top: 25%; width: 52% !important; height: 38% !important; }
  `,
})
export class PennantComponent {
  readonly team = input.required<Team>();
  protected readonly cloth = computed(() => this.team().visuals.kits.home.shirt);
  protected readonly trim = computed(() => this.team().visuals.kits.home.trim === this.cloth() ? this.team().visuals.kits.home.secondary : this.team().visuals.kits.home.trim);
  protected readonly id = computed(() => `folds-${this.team().id}`);
}
