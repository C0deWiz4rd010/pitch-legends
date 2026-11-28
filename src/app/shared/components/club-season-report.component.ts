import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MANAGER_PATHS } from '../../core/career/manager-effects';
import { I18nService } from '../../core/services/i18n.service';
import type { ClubMovementKind, ClubSeasonReport } from '../../models/career.model';
import { formatCoins } from '../rating-color';

const LABELS: Record<ClubMovementKind, readonly [string, string]> = {
  arrival: ['Zugang', 'Arrival'],
  departure: ['Abgang', 'Departure'],
  'loan-in': ['Geliehen', 'Loan in'],
  'loan-out': ['Verliehen', 'Loan out'],
  'loan-return': ['Leihe beendet', 'Loan ended'],
  academy: ['Aus der Akademie', 'Academy promotion'],
};

@Component({
  selector: 'app-club-season-report',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    ':host { display: block; }',
    'dl { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .3rem .6rem; margin: .65rem 0; }',
    'dd { margin: 0; text-align: end; }',
    'h3 { margin: .9rem 0 .35rem; }',
    'ul { list-style: none; margin: 0; padding: 0; }',
    'li { padding-block: .28rem; border-block-end: 1px solid var(--border); }',
    'small { display: block; color: var(--text-mute); }',
  ],
  template: `
    @if (report(); as data) {
    <dl>
      @if (data.path; as path) { <dt>{{ text('Trainerschwerpunkt', 'Manager path') }}</dt><dd>{{ text(paths[path].label[0], paths[path].label[1]) }}</dd> }
      <dt>{{ text('Kontostand', 'Balance') }}</dt><dd>CR {{ coins(data.balance) }}</dd>
      <dt>{{ text('Laufender Saisonbetrieb', 'Season operating result') }}</dt><dd>CR {{ signed(data.operatingResult) }}</dd>
      <dt>{{ text('Durchschnittliche Moral', 'Average morale') }}</dt><dd>{{ data.averageMorale }}/100</dd>
      @if (data.youthMinutes !== undefined) { <dt>{{ text('Einsatzminuten bis 22 Jahre', 'Minutes played at age 22 or under') }}</dt><dd>{{ data.youthMinutes }}</dd> }
    </dl>

    @if (data.movements.length) {
      <h3>{{ text('Kaderbewegungen', 'Squad moves') }}</h3>
      <ul>
        @for (move of data.movements; track move.id) {
          <li><b>{{ move.name }}</b>
            <small>{{ text(labels[move.kind][0], labels[move.kind][1]) }} · {{ text('Woche', 'Week') }} {{ move.week }}
              @if (move.otherClub) { · {{ move.otherClub }} }
              @if (move.fee) { · CR {{ coins(move.fee) }} }
            </small>
          </li>
        }
      </ul>
    }
    @if (data.progress.length) {
      <h3>{{ text('Spielerentwicklung', 'Player development') }}</h3>
      <ul>
        @for (player of data.progress; track player.id) {
          <li>{{ player.name }}
            <small>{{ player.overallFrom + ' → ' + player.overallTo }} OVR
              @if (player.positionPoints) { · +{{ player.positionPoints }} {{ text('Positionspunkte', 'position points') }} }
            </small>
          </li>
        }
      </ul>
    }
    }
  `,
})
export class ClubSeasonReportComponent {
  readonly report = input.required<ClubSeasonReport>();
  private readonly i18n = inject(I18nService);
  protected readonly labels = LABELS;
  protected readonly paths = MANAGER_PATHS;
  protected readonly coins = formatCoins;

  protected text(de: string, en: string): string {
    return this.i18n.pick(de, en);
  }

  protected signed(value: number): string {
    return (value < 0 ? '−' : '+') + formatCoins(Math.abs(value));
  }
}
