import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18nService } from '../../../core/services/i18n.service';
import { acuteChronicRatio, loadZone } from '../../../core/rpg/training-rules';
import { getDrill } from '../../../data/training-drills';
import { ATTRIBUTE_KEYS } from '../../../models/enums';
import { Player } from '../../../models/player.model';
import { attributeName } from '../../attribute-name';
import { drillName } from '../../drill-name';
import { CareComponent } from '../../kit/small';
import { IconComponent } from '../icon.component';

const RING = 2 * Math.PI * 20;

/** What training has left behind in a player: mastery, the load of four weeks and what he takes into the next match. */
@Component({
  selector: 'app-training-panel',
  imports: [CareComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h3>
        {{ text('Was er sich erarbeitet hat', 'What he has worked for') }}
        <app-care
          [label]="text('Was bringt das?', 'What is it good for?')"
          [text]="
            text(
              'Jede Übung füllt ihren Ring. Bei 25 gibt es 50 XP, bei 50 einen Skillpunkt, bei 100 die passende Besonderheit geschenkt.',
              'Every drill fills its ring. At 25 he gets 50 XP, at 50 a skill point, at 100 the matching trait for free.'
            )
          "
        />
      </h3>
      <div class="rings">
        @for (ring of rings(); track ring.key) {
          <figure>
            <svg
              viewBox="0 0 52 52"
              role="img"
              [attr.aria-label]="ring.label + ' ' + ring.value + ' / 100'"
            >
              <circle class="track" cx="26" cy="26" r="20" />
              <circle
                class="value"
                cx="26"
                cy="26"
                r="20"
                [attr.stroke-dasharray]="ring.dash"
                transform="rotate(-90 26 26)"
                [class.full]="ring.value >= 100"
              />
              <path class="marks" d="M42.5 26H49.500M26 42.500V49.500" />
              <text x="26" y="32" text-anchor="middle">{{ ring.value }}</text>
            </svg>
            <figcaption aria-hidden="true">{{ ring.label }}</figcaption>
          </figure>
        }
      </div>
    </section>

    <section>
      <h3>
        {{ text('Belastung', 'Load') }}
        <app-care
          [label]="text('Was heißt das?', 'What does that mean?')"
          [text]="
            text(
              'Diese Woche verglichen mit den vier davor. Ab 1,3-mal so viel steigt die Verletzungsgefahr.',
              'This week compared with the four before. From 1.3 times as much the risk of injury goes up.'
            )
          "
        />
      </h3>
      <div class="load">
        <svg
          viewBox="0 0 240 78"
          role="img"
          [attr.aria-label]="
            text(
              'Belastung der letzten vier Wochen und dieser Woche',
              'Load of the last four weeks and this week'
            ) +
            ': ' +
            series().join(', ')
          "
        >
          <path class="floor" d="M2 66H238" />
          <polyline [attr.points]="curve()" />
          @for (point of dots(); track $index) {
            <circle [attr.cx]="point.x" [attr.cy]="point.y" [attr.r]="$last ? 6 : 4" />
          }
        </svg>
        <span class="chip" [attr.data-zone]="zone()"
          ><b>{{ zoneLabel() }}</b
          ><span>{{
            series().at(-1)
              ? ratio() + text('-mal so viel wie sonst', ' times the usual')
              : text('Diese Woche noch nichts', 'Nothing yet this week')
          }}</span></span
        >
      </div>
    </section>

    <section>
      <h3>{{ text('Das nimmt er ins nächste Spiel mit', 'What he takes into the next match') }}</h3>
      @for (buff of buffs(); track $index) {
        <p class="buff">
          <app-icon name="bolt" /> <b>{{ buff.name }}</b> {{ buff.text }}
        </p>
      } @empty {
        <p>
          {{ text('Nichts. Gute Einheiten ändern das.', 'Nothing. Good sessions change that.') }}
        </p>
      }
    </section>
  `,
  styles: [
    `
      @use './file';
      .rings {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(76px, 1fr));
        gap: 12px 6px;
      }
      figure {
        text-align: center;
      }
      figure svg {
        width: 72px;
        height: 72px;
      }
      circle {
        fill: none;
      }
      .track {
        stroke: rgb(22 48 58 / 20%);
        stroke-width: 7;
      }
      .value {
        stroke: #1f6b56;
        stroke-width: 7;
      }
      .value.full {
        stroke: #b07a10;
      }
      .marks {
        stroke: #16303a;
        stroke-width: 2;
      }
      text {
        fill: #16303a;
        font: 400 19px var(--font-sign);
      }
      figcaption {
        line-height: 1.2;
      }
      .load {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 20px;
      }
      .load svg {
        flex: 1 1 200px;
        max-width: 320px;
        height: auto;
      }
      .floor {
        stroke: rgb(22 48 58 / 45%);
        stroke-width: 1.5;
        stroke-dasharray: 5 5;
      }
      polyline {
        fill: none;
        stroke: #16303a;
        stroke-width: 3;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .load circle {
        fill: #16303a;
      }
      .load circle:last-of-type {
        fill: #f4ecd8;
        stroke: #16303a;
        stroke-width: 3;
      }
      .chip {
        display: grid;
        color: #16262b;
        border: 0;
        border-radius: 0;
        font: 400 15px/1.3 var(--font-read);
        padding: 8px 13px;
        background: #cfe2c8;
      }
      .chip b {
        font: 400 20px/1.1 var(--font-sign);
      }
      .chip[data-zone='yellow'] {
        background: #f5d777;
      }
      .chip[data-zone='red'] {
        color: #fff;
        background: #a2293d;
      }
      .buff app-icon {
        vertical-align: -0.16em;
        color: #7a4f00;
      }
      :host-context(body.high-contrast) .chip {
        color: #000508;
        background: #fff;
        outline: 2px solid #000508;
      }
    `,
  ],
})
export class TrainingPanelComponent {
  private readonly i18n = inject(I18nService);
  readonly player = input.required<Player>();
  protected text(de: string, en: string): string {
    return this.i18n.pick(de, en);
  }

  protected readonly rings = computed(() =>
    ATTRIBUTE_KEYS.map((key) => {
      const value = this.player().training?.mastery[key] ?? 0;
      return {
        key,
        label: attributeName(key, this.i18n.locale()),
        value: Math.round(value),
        dash: `${(Math.min(100, value) / 100) * RING} ${RING}`,
      };
    }),
  );

  protected readonly series = computed(() => {
    const training = this.player().training;
    return [...(training?.load ?? [2, 2, 2, 2]), training?.weekLoad ?? 0].map(
      (load) => Math.round(load * 10) / 10,
    );
  });

  protected readonly dots = computed(() => {
    const values = this.series(),
      max = Math.max(6, ...values);
    return values.map((value, index) => ({
      x: 12 + (index * 216) / Math.max(1, values.length - 1),
      y: 66 - (value / max) * 54,
    }));
  });
  protected readonly curve = computed(() =>
    this.dots()
      .map((point) => `${point.x},${point.y}`)
      .join(' '),
  );

  private readonly ratioValue = computed(() => acuteChronicRatio(this.player()));
  protected readonly ratio = computed(() =>
    (Math.round(this.ratioValue() * 10) / 10).toLocaleString(
      this.i18n.locale() === 'de' ? 'de-DE' : 'en-GB',
    ),
  );
  protected readonly zone = computed(() => loadZone(this.ratioValue()));
  protected readonly zoneLabel = computed(
    () =>
      ({
        green: this.text('Alles im Lot', 'All fine'),
        yellow: this.text('Ganz schön viel', 'Quite a lot'),
        red: this.text('Zu viel', 'Too much'),
      })[this.zone()],
  );

  protected readonly buffs = computed(() =>
    (this.player().training?.buffs ?? []).map((buff) => {
      const label = getDrill(buff.drillId)?.buff?.label;
      return {
        name: drillName(buff.drillId, this.i18n.locale()),
        text: label ? this.text(label[0], label[1]) : '',
      };
    }),
  );
}
