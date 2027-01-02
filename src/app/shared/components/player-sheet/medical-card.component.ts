import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rehabForecast } from '../../../core/injury-engine';
import { GameStateService } from '../../../core/services/game-state.service';
import { I18nService } from '../../../core/services/i18n.service';
import { MedicalService } from '../../../core/services/medical.service';
import { InjuryArea, InjuryRecord, Player, RehabPlan } from '../../../models/player.model';
import {
  CAUSE_NAMES,
  REHAB_NAMES,
  SEVERITY_NAMES,
  Words,
  diagnosisWords,
  weeksWords,
} from '../../player-condition';
import { KIT } from '../../kit/kit';
import { MoneyComponent } from '../../kit/small';

const PLANS: readonly RehabPlan[] = ['conservative', 'standard', 'accelerated'];
/** Where the plaster sticks on the man of the physio's drawing. */
const SPOTS: Record<InjuryArea, readonly [x: number, y: number]> = {
  head: [30, 12],
  shoulder: [18, 31],
  back: [30, 42],
  groin: [30, 65],
  hamstring: [23, 78],
  knee: [23, 92],
  calf: [22, 104],
  ankle: [22, 115],
  foot: [19, 121],
};

/** The physio's slip: what he has, how long it takes and how to go about it. */
@Component({
  selector: 'app-medical-card',
  imports: [KIT, MoneyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="medical-panel" role="region" aria-labelledby="medical-title">
      <svg class="man" viewBox="0 0 60 128" aria-hidden="true">
        <path
          d="M30 4a8 8 0 0 1 0 17a8 8 0 0 1 0-17M26 21v4L14 29 8 62M34 21v4L46 29 52 62M19 32L20 62 21 118 14 122M41 32L40 62 39 118 46 122M30 66 28 118M30 66 32 118M20 62H40"
        />
        <g [attr.transform]="'translate(' + spot()[0] + ' ' + spot()[1] + ') rotate(-24)'">
          <rect x="-9" y="-4" width="18" height="8" rx="3" />
          <path class="seam" d="M-3 -4V4M3 -4V4" />
        </g>
      </svg>
      <div>
        <h3 id="medical-title">{{ say(diagnosis()) }}</h3>
        <p>{{ say(severity[injury().severity]) }}, {{ say(causes[injury().cause]) }}</p>
        <p>
          <b>{{ text('Noch', 'Another') }} {{ say(weeks(injury().remainingWeeks)) }}.</b>
          {{ text('Rückfallrisiko', 'Relapse risk') }} {{ percent(injury().recurrenceRisk) }} %.
        </p>
      </div>
      @if (editable()) {
        <div
          class="plans"
          role="group"
          [attr.aria-label]="text('So soll er gesund werden', 'How he should recover')"
        >
          @for (plan of plans(); track plan.plan) {
            <button
              type="button"
              appThing
              [chosen]="plan.chosen"
              [attr.aria-disabled]="
                plan.chosen || (plan.available && plan.affordable) ? null : 'true'
              "
              (click)="set(plan.plan, plan.chosen)"
            >
              <span
                class="plan"
                [class.on]="plan.chosen"
                [class.out]="!plan.available || !plan.affordable"
              >
                <b>{{ say(names[plan.plan]) }}</b>
                <span>{{ say(weeks(plan.weeks)) }}</span>
                <span>{{ text('Rückfall', 'Relapse') }} {{ percent(plan.risk) }} %</span>
                <span>{{ text('danach Fitness', 'fitness after') }} {{ plan.returnFitness }}</span>
                @if (plan.cost) {
                  <app-money [value]="plan.cost" />
                }
                @if (!plan.available) {
                  <span>{{
                    text(
                      'braucht das Medizinzentrum auf Stufe 2',
                      'needs the medical centre at level 2'
                    )
                  }}</span>
                } @else if (!plan.affordable) {
                  <span>{{
                    text('So viel Geld ist nicht da.', 'There is not that much money.')
                  }}</span>
                }
              </span>
            </button>
          }
        </div>
      }
    </section>
  `,
  styles: [
    `
      @use './file';
      .medical-panel {
        display: grid;
        grid-template-columns: 62px minmax(0, 1fr);
        gap: 10px 16px;
        align-items: center;
        padding: 14px 16px 16px;
        background: linear-gradient(115deg, #f4faf8, #dcebe8);
        box-shadow: 1px 2px 5px rgb(60 30 5 / 35%);
      }
      .man {
        width: 62px;
        height: 116px;
        overflow: visible;
      }
      .man path {
        fill: none;
        stroke: #40606a;
        stroke-width: 2.6;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .man rect {
        fill: #e9b98b;
        stroke: #951a33;
        stroke-width: 1.6;
      }
      .man .seam {
        stroke: #951a33;
        stroke-width: 1.2;
      }
      p {
        margin-top: 3px;
        line-height: 1.35;
      }
      p::first-letter {
        text-transform: uppercase;
      }
      .plans {
        grid-column: 1 / -1;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(132px, 1fr));
        gap: 8px;
      }
      .plans > * {
        align-items: stretch;
      }
      @container file (max-width: 480px) {
        .plans > :last-child {
          grid-column: 1 / -1;
        }
      }
      .plan {
        display: grid;
        align-content: start;
        gap: 2px;
        width: 100%;
        box-sizing: border-box;
        padding: 9px 12px;
        text-align: left;
        color: #16262b;
        background: #bcd2ce;
        box-shadow: 1px 2px 4px rgb(20 50 50 / 35%);
        font: 400 15px/1.25 var(--font-read);
        letter-spacing: 0;
      }
      .plan b {
        font: 400 19px/1.1 var(--font-sign);
      }
      .plan app-money {
        font-size: 18px;
        --money: #573600;
      }
      .on {
        background: #f9fbf3;
        outline: 3px solid #16303a;
        outline-offset: -3px;
      }
      .out {
        background: none;
        box-shadow: none;
        outline: 2px dashed #40606a;
        outline-offset: -3px;
      }
      :host-context(body.high-contrast) :is(.medical-panel, .plan) {
        background: #fff;
        outline: 2px solid #000508;
        outline-offset: -2px;
      }
      :host-context(body.high-contrast) .on {
        outline-width: 6px;
        outline-offset: -6px;
      }
    `,
  ],
})
export class MedicalCardComponent {
  private readonly gs = inject(GameStateService);
  private readonly medical = inject(MedicalService);
  private readonly i18n = inject(I18nService);
  readonly player = input.required<Player>();
  readonly injury = input.required<InjuryRecord>();
  readonly editable = input(false);
  protected readonly severity = SEVERITY_NAMES;
  protected readonly causes = CAUSE_NAMES;
  protected readonly names = REHAB_NAMES;
  protected readonly weeks = weeksWords;
  protected text(de: string, en: string): string {
    return this.i18n.pick(de, en);
  }
  protected say(words: Words | undefined): string {
    return words ? this.i18n.pick(words[0], words[1]) : '';
  }
  protected percent(share: number): number {
    return Math.round(share * 100);
  }
  protected readonly diagnosis = computed(() => diagnosisWords(this.injury()));
  protected readonly spot = computed(() => SPOTS[this.injury().area] ?? SPOTS.back);
  protected readonly plans = computed(() => {
    const club = this.gs.playerTeam(),
      level = club?.facilities.medicalCenter ?? 1;
    return PLANS.map((plan) => {
      const forecast = rehabForecast(this.injury(), plan, level);
      return {
        ...forecast,
        chosen: this.injury().rehabPlan === plan,
        returnFitness: Math.min(100, forecast.returnFitness + Math.max(0, level - 1) * 3),
        affordable: (club?.coins ?? 0) >= forecast.cost,
      };
    });
  });
  protected set(plan: RehabPlan, chosen: boolean): void {
    if (!chosen) this.medical.setPlan(this.player().id, plan);
  }
}
