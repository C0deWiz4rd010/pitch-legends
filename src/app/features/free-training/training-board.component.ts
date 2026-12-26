import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FULL_PITCH } from '../../core/football/match-types';
import type { ScenarioSetup } from '../../core/football/scenario';

const { length: LENGTH, width: WIDTH } = FULL_PITCH;
/** How much of the pitch is drawn, from the goal that is attacked (m). */
const DEPTH = 74;

/** The situation from above, as it will be placed: the player's side attacks to the right. */
@Component({
  selector: 'app-training-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'img', '[attr.aria-label]': 'label()' },
  template: `
    <svg [attr.viewBox]="view" aria-hidden="true" focusable="false">
      <path class="line" [attr.d]="lines" />
      @for (man of men(); track $index) { <circle [attr.class]="man.side" [attr.cx]="man.x" [attr.cy]="man.y" r="1.75" /> }
      <circle class="ball" [attr.cx]="setup().ball.x" [attr.cy]="setup().ball.y" r="0.95" />
    </svg>
  `,
  styles: `
    :host { display: block; overflow: hidden; border-radius: var(--r-lg); background: #1d5a45; }
    svg { display: block; width: 100%; height: 100%; }
    .line { fill: none; stroke: rgb(255 255 255 / 50%); stroke-width: .35; }
    .home { fill: #35cdb8; }
    .away { fill: #f1aa57; }
    .home, .away { stroke: #0b202b; stroke-width: .5; transition: cx var(--t-med), cy var(--t-med); }
    .ball { fill: #fff; stroke: #0b202b; stroke-width: .35; }
  `,
})
export class TrainingBoardComponent {
  readonly setup = input.required<ScenarioSetup>();
  readonly label = input('');

  protected readonly view = `${LENGTH - DEPTH} -1 ${DEPTH + 3.5} ${WIDTH + 2}`;
  protected readonly lines = [
    `M${LENGTH - DEPTH - 1} 0H${LENGTH}V${WIDTH}H${LENGTH - DEPTH - 1}M${LENGTH / 2} 0V${WIDTH}`,
    box(FULL_PITCH.penaltyDepth, FULL_PITCH.penaltyHalfWidth * 2), box(FULL_PITCH.goalAreaDepth, 18.32), box(-2, FULL_PITCH.goalWidth),
    `M${LENGTH / 2} ${WIDTH / 2 - 9.15}a9.15 9.15 0 0 1 0 18.3a9.15 9.15 0 0 1 0 -18.3`,
  ].join('');
  protected readonly men = computed(() => (['home', 'away'] as const).flatMap((side) => this.setup()[side].filter((man) => man.x > LENGTH - DEPTH).map(({ x, y }) => ({ side, x, y }))));
}

function box(depth: number, width: number): string {
  return `M${LENGTH} ${(WIDTH - width) / 2}h${-depth}v${width}h${depth}`;
}
