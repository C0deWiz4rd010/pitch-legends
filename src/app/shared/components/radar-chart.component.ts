import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';
import { PlayerAttributes } from '../../models/player.model';
import { ATTRIBUTE_KEYS, AttributeKey } from '../../models/enums';

interface Axis {
  key: AttributeKey;
  short: string;
  x: number;
  y: number;
  lx: number;
  ly: number;
  value: number;
}

const SHORT: Record<AttributeKey, readonly [de: string, en: string]> = {
  pace: ['TEM', 'PAC'],
  shooting: ['SCH', 'SHO'],
  passing: ['PAS', 'PAS'],
  dribbling: ['DRI', 'DRI'],
  defending: ['VER', 'DEF'],
  physical: ['PHY', 'PHY'],
  stamina: ['AUS', 'STA'],
  goalkeeping: ['TW', 'GK'],
};

@Component({
  selector: 'app-radar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.viewBox]="'0 0 ' + size() + ' ' + size()" class="radar">
      @for (ring of rings(); track ring) {
        <polygon [attr.points]="ring" class="grid" />
      }
      @for (a of axes(); track a.key) {
        <line [attr.x1]="center()" [attr.y1]="center()" [attr.x2]="a.x" [attr.y2]="a.y" class="spoke" />
        <text [attr.x]="a.lx" [attr.y]="a.ly" class="axis-label">{{ a.short }}</text>
      }
      @if (compare()) { <polygon [attr.points]="comparePoints()" class="data compare" /> }
      <polygon [attr.points]="dataPoints()" class="data" />
      @for (a of axes(); track a.key) {
        <circle [attr.cx]="pointFor(a).x" [attr.cy]="pointFor(a).y" r="2.6" class="dot" />
      }
    </svg>
  `,
  styles: [
    `
      .radar {
        width: 100%;
        height: auto;
        display: block;
      }
      .grid {
        fill: none;
        stroke: var(--border-soft);
        stroke-width: 1;
      }
      .spoke {
        stroke: var(--border-soft);
        stroke-width: 1;
      }
      .axis-label {
        fill: var(--text-mute);
        font-size: 10px;
        font-weight: 700;
        text-anchor: middle;
        dominant-baseline: middle;
      }
      .data {
        fill: var(--radar, rgb(200 252 103 / 22%));
        stroke: var(--accent);
        stroke-width: 2;
      }
      .dot {
        fill: var(--accent);
      }
      .data.compare {
        fill: rgb(147 217 208 / 18%);
        stroke: var(--accent-2);
        stroke-dasharray: 4 3;
      }
    `,
  ],
})
export class RadarChartComponent {
  private readonly i18n = inject(I18nService);
  readonly attributes = input.required<PlayerAttributes>();
  readonly size = input(240);
  /** Optional second player drawn underneath for comparisons. */
  readonly compare = input<PlayerAttributes | null>(null);

  comparePoints = computed(() => {
    const other = this.compare();
    if (!other) return '';
    const c = this.center(), r = this.radius();
    return ATTRIBUTE_KEYS.map((key, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / ATTRIBUTE_KEYS.length;
      const scale = other[key] / 99;
      return `${c + Math.cos(angle) * r * scale},${c + Math.sin(angle) * r * scale}`;
    }).join(' ');
  });

  center = computed(() => this.size() / 2);
  private radius = computed(() => this.size() / 2 - 26);

  axes = computed<Axis[]>(() => {
    const c = this.center();
    const r = this.radius();
    const attrs = this.attributes();
    return ATTRIBUTE_KEYS.map((key, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / ATTRIBUTE_KEYS.length;
      return {
        key,
        short: this.i18n.pick(...SHORT[key]),
        x: c + Math.cos(angle) * r,
        y: c + Math.sin(angle) * r,
        lx: c + Math.cos(angle) * (r + 14),
        ly: c + Math.sin(angle) * (r + 14),
        value: attrs[key],
      };
    });
  });

  rings = computed<string[]>(() => {
    const c = this.center();
    const r = this.radius();
    return [0.25, 0.5, 0.75, 1].map((scale) =>
      ATTRIBUTE_KEYS.map((_, i) => {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / ATTRIBUTE_KEYS.length;
        return `${c + Math.cos(angle) * r * scale},${c + Math.sin(angle) * r * scale}`;
      }).join(' '),
    );
  });

  dataPoints = computed(() =>
    this.axes()
      .map((a) => {
        const p = this.pointFor(a);
        return `${p.x},${p.y}`;
      })
      .join(' '),
  );

  pointFor(a: Axis): { x: number; y: number } {
    const c = this.center();
    const r = this.radius();
    const i = this.axes().indexOf(a);
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / ATTRIBUTE_KEYS.length;
    const scale = a.value / 99;
    return { x: c + Math.cos(angle) * r * scale, y: c + Math.sin(angle) * r * scale };
  }
}
