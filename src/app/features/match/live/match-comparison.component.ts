import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface ComparisonRow { label: string; home: number; away: number; fewerIsBetter?: boolean }

/** Both sides next to each other: numbers outside, the share of each side as a bar underneath. */
@Component({
  selector: 'app-match-comparison',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.--home]': 'colors().home', '[style.--away]': 'colors().away' },
  template: `
    <div class="names" aria-hidden="true"><strong>{{ home() }}</strong><strong>{{ away() }}</strong></div>
    @for (row of rows(); track row.label) {
      <div class="row">
        <b [class.lead]="leads(row, 1)">{{ text(row.home, row) }}</b><span>{{ row.label }}</span><b [class.lead]="leads(row, -1)">{{ text(row.away, row) }}</b>
        <div class="bar" aria-hidden="true"><i class="h" [style.width.%]="share(row.home, row)"></i><i class="a" [style.width.%]="share(row.away, row)"></i></div>
      </div>
    }
  `,
  styles: `
    :host { display: grid; gap: 10px; }
    .names { display: flex; justify-content: space-between; font: 700 16px/1 var(--font-display); }
    .names strong { padding: 2px 8px; border-left: 4px solid var(--home); }
    .names strong:last-child { border-right: 4px solid var(--away); border-left: 0; }
    .row { display: grid; grid-template-columns: 56px 1fr 56px; align-items: baseline; gap: 5px 8px; }
    .row span { color: var(--text-dim); font: 600 14px/1.2 var(--font-body); text-align: center; }
    b { color: var(--text-dim); font: 700 18px/1 var(--font-display); font-variant-numeric: tabular-nums; }
    b:last-of-type { text-align: right; }
    b.lead { color: var(--text); }
    .bar { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
    .bar::before, .bar::after { content: ''; grid-row: 1; height: 6px; border-radius: 3px; background: var(--bg-900); }
    .bar i { grid-row: 1; height: 6px; border-radius: 3px; }
    .bar .h { grid-column: 1; justify-self: end; background: var(--home); }
    .bar .a { grid-column: 2; background: var(--away); }
  `,
})
export class MatchComparisonComponent {
  readonly rows = input.required<readonly ComparisonRow[]>();
  readonly home = input('');
  readonly away = input('');
  readonly colors = input.required<{ home: string; away: string }>();

  protected leads(row: ComparisonRow, side: 1 | -1): boolean { return Math.sign(row.home - row.away) === (row.fewerIsBetter ? -side : side); }

  /** Decimals on both sides as soon as one side has them. */
  protected text(value: number, row: ComparisonRow): string { return value.toFixed(Number.isInteger(row.home) && Number.isInteger(row.away) ? 0 : 2); }

  protected share(value: number, row: ComparisonRow): number {
    const total = row.home + row.away;
    return total > 0 ? Math.round((value / total) * 100) : 0;
  }
}
