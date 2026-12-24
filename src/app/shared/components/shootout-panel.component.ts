import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';
import type { ShootoutPrompt } from '../../core/services/arcade-match';
import type { Aim } from '../../core/football/shootout';
import { ShootoutBoardComponent } from './shootout-board.component';

export interface ShootoutOutcomeView {
  scored: boolean;
  saved: boolean;
  offTarget: boolean;
  player: string;
}

/** Share of the bar at which the ball lies. */
const BALL_AT = 0.75;

/**
 * The player's side of an interactive shoot-out: as the shooter pick a corner and power, as the
 * keeper guess a corner. The scoreboard above shows every kick so far.
 */
@Component({
  selector: 'app-shootout-panel',
  imports: [ShootoutBoardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="overlay"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="i18n.pick('Elfmeterschießen', 'Penalty shoot-out')"
    >
      <!-- The match page takes the space bar for itself; here it presses the button. -->
      <div class="panel" tabindex="-1" (keydown.space)="$event.stopPropagation()">
        <app-shootout-board
          [shootout]="prompt().shootout"
          [homeName]="homeName()"
          [awayName]="awayName()"
          [instant]="true"
          [live]="true"
        />
        @if (last(); as result) {
          <p class="last" [class.good]="result.scored" aria-live="assertive">
            {{ result.player }}:
            {{
              result.scored
                ? i18n.pick('Tor!', 'Goal!')
                : result.offTarget
                  ? i18n.pick('Drüber!', 'Over the bar!')
                  : i18n.pick('Gehalten!', 'Saved!')
            }}
          </p>
        }
        @if (prompt().role === 'shoot') {
          <h3>{{ i18n.pick('Du schießt: ', 'You shoot: ') }}{{ prompt().takerName }}</h3>
          <small
            >{{ i18n.pick('Schuss', 'Shooting') }} {{ prompt().takerShooting }} ·
            {{ i18n.pick('gegen Torwart', 'against keeper') }} {{ prompt().keeperName }} ({{
              prompt().keeperGoalkeeping
            }})</small
          >
          <div
            class="aims"
            role="group"
            [attr.aria-label]="i18n.pick('Ecke wählen', 'Choose a corner')"
          >
            @for (option of aims; track option.aim) {
              <button
                type="button"
                [class.on]="aim() === option.aim"
                [attr.aria-pressed]="aim() === option.aim"
                (click)="aim.set(option.aim)"
              >
                {{ i18n.pick(option.de, option.en) }}
              </button>
            }
          </div>
          <label class="power"
            ><input type="checkbox" [checked]="power()" (change)="power.set(!power())" />
            {{
              i18n.pick(
                'Kraftschuss (schwerer zu halten, kann daneben gehen)',
                'Power shot (harder to save, can miss)'
              )
            }}</label
          >
          <button type="button" class="go" (click)="shoot.emit({ aim: aim(), power: power() })">
            {{ i18n.pick('Schießen', 'Shoot') }}
          </button>
        } @else {
          <h3>{{ i18n.pick('Du hältst: ', 'You defend: ') }}{{ prompt().keeperName }}</h3>
          <small
            >{{ i18n.pick('Schütze', 'Taker') }} {{ prompt().takerName }} ({{
              prompt().takerShooting
            }})</small
          >
          <div
            class="aims"
            role="group"
            [attr.aria-label]="i18n.pick('Ecke raten', 'Guess a corner')"
          >
            @for (option of aims; track option.aim) {
              <button
                type="button"
                class="dive"
                [class.on]="byHand() && aim() === option.aim"
                [attr.aria-pressed]="byHand() ? aim() === option.aim : null"
                (click)="byHand() ? aim.set(option.aim) : dive.emit({ dive: option.aim })"
              >
                {{ i18n.pick(option.de, option.en) }}
              </button>
            }
          </div>
          @if (byHand()) {
            <p class="help">
              {{
                i18n.pick(
                  'Der Punkt läuft an. Spring, wenn er am Strich ist: zu früh, und der Schütze sieht es; zu spät, und der Ball ist vorbei.',
                  'The dot runs up. Dive when it is at the line: too early and the taker sees it, too late and the ball is past you.'
                )
              }}
            </p>
            <div class="moment">
              <div class="runup" aria-hidden="true">
                <i class="mark"></i><i class="taker" [style.left.%]="runShare() * 100"></i>
              </div>
              <button
                type="button"
                class="go"
                (pointerdown)="press($event)"
                (keydown)="press($event)"
                (click)="act()"
              >
                {{
                  running()
                    ? i18n.pick('Springen!', 'Dive!')
                    : i18n.pick('Bereit, er darf anlaufen', 'Ready, let him run up')
                }}
              </button>
            </div>
          }
        }
      </div>
    </div>
  `,
  styles: `
    .overlay {
      position: fixed;
      inset: 0;
      z-index: 60;
      display: grid;
      place-items: center;
      padding: 16px;
      background: color-mix(in srgb, var(--ink-950) 85%, transparent);
    }
    .panel {
      width: min(560px, 100%);
      padding: 14px;
      max-height: 100%;
      overflow: auto;
      border: 1px solid var(--border);
      border-radius: var(--r-xl);
      background: var(--surface);
      box-shadow: var(--shadow-2);
    }
    h3 {
      margin: 12px 0 2px;
      font-size: 16px;
    }
    small {
      color: var(--muted);
      font-size: 13px;
    }
    .last {
      margin: 8px 0 0;
      padding: 6px 8px;
      color: var(--danger);
      border: 1px solid var(--danger);
      border-radius: var(--r-md);
      font: 700 15px/1.2 var(--font-display);
    }
    .last.good {
      color: var(--success);
      border-color: var(--success);
    }
    .aims {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin: 10px 0;
    }
    .aims button {
      min-height: 44px;
      padding: 14px 6px;
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: var(--r-lg);
      background: var(--surface-2);
      font: 700 15px/1 var(--font-display);
      cursor: pointer;
    }
    .aims button.on {
      color: var(--on-chosen);
      border-color: var(--chosen);
      background: var(--chosen);
    }
    .panel:focus {
      outline: none;
    }
    .aims button:focus-visible,
    .go:focus-visible {
      outline: 3px solid var(--accent);
      outline-offset: 2px;
    }
    .runup {
      position: relative;
      height: 26px;
      margin: 4px 0;
      border: 1px solid var(--border);
      border-radius: var(--r-md);
      background: var(--surface-2);
    }
    .runup i {
      position: absolute;
      top: 3px;
      bottom: 3px;
    }
    .mark {
      left: 75%;
      width: 3px;
      background: var(--accent);
    }
    .taker {
      width: 18px;
      margin-left: -9px;
      border-radius: 50%;
      background: var(--text);
    }
    .help {
      margin: 6px 0 10px;
      color: var(--muted);
      font-size: 13px;
    }
    .power {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-bottom: 10px;
      font-size: 13px;
    }
    .go {
      width: 100%;
      min-height: 46px;
      padding: 12px;
      color: var(--on-accent);
      border: 0;
      border-radius: var(--r-lg);
      background: var(--accent);
      font: 700 16px/1 var(--font-display);
      cursor: pointer;
      touch-action: manipulation;
    }
    /* A phone held sideways: the moment of the dive has to be in sight without scrolling. */
    @media (max-height: 430px) {
      .overlay {
        padding: 6px;
      }
      .panel {
        width: min(720px, 100%);
        padding: 8px 12px;
      }
      h3 {
        display: inline-block;
        margin: 6px 8px 0 0;
      }
      .aims {
        margin: 6px 0;
      }
      .aims button {
        padding: 8px 6px;
      }
      .help {
        margin: 4px 0 6px;
        line-height: 1.25;
      }
      .moment {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        align-items: center;
      }
      .moment .runup {
        height: 100%;
        margin: 0;
      }
    }
  `,
})
export class ShootoutPanelComponent {
  protected readonly i18n = inject(I18nService);
  readonly prompt = input.required<ShootoutPrompt>();
  readonly homeName = input('');
  readonly awayName = input('');
  readonly last = input<ShootoutOutcomeView | null>(null);
  readonly shoot = output<{ aim: Aim; power: boolean }>();
  readonly dive = output<{ dive: Aim; timing?: number }>();
  /** The player keeps goal himself: he chooses the moment as well as the corner. */
  readonly byHand = input(false);

  constructor() {
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.frame));
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // The panel and not a button: a key still held from the match must not choose a corner.
    afterNextRender(() =>
      host.querySelector<HTMLElement>('.panel')?.focus({ preventScroll: true }),
    );
  }

  protected readonly aim = signal<Aim>(1);
  protected readonly running = signal(false);
  /** Where the taker is on his way: the ball lies at three quarters. */
  protected readonly runShare = signal(0);
  private strikeAt = 0;
  private startedAt = 0;
  private frame = 0;

  /** The press already was the dive: the click that follows it means nothing. */
  private spent = false;

  /** The dive goes off as the button goes down, not when it is let go; a key that is still held from the start does nothing. */
  protected press(event: PointerEvent | KeyboardEvent): void {
    if (event instanceof KeyboardEvent) {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (event.repeat) {
        // Enter clicks again with every repeat, Space only once when it is let go.
        if (event.key === 'Enter') event.preventDefault();
        return;
      }
    } else if (event.button) return;
    this.spent = this.running();
    if (this.spent) this.settle((performance.now() - this.strikeAt) / 1000);
  }

  /** The first press lets him run up, the second one is the dive. A gamepad only clicks. */
  protected act(): void {
    if (this.spent) {
      this.spent = false;
      return;
    }
    if (this.running()) {
      this.settle((performance.now() - this.strikeAt) / 1000);
      return;
    }
    this.running.set(true);
    this.startedAt = performance.now();
    // Not always the same run-up, or it would only have to be counted out.
    this.strikeAt = this.startedAt + 1000 + Math.random() * 900;
    const step = () => {
      const now = performance.now();
      const share = ((now - this.startedAt) / (this.strikeAt - this.startedAt)) * BALL_AT;
      // Whoever never presses stays in the middle of the goal.
      if (share >= 1) return this.settle(undefined);
      this.runShare.set(share);
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  private settle(timing: number | undefined): void {
    cancelAnimationFrame(this.frame);
    this.running.set(false);
    this.runShare.set(0);
    this.dive.emit(timing === undefined ? { dive: 0 } : { dive: this.aim(), timing });
  }

  protected readonly power = signal(false);
  protected readonly aims: { aim: Aim; de: string; en: string }[] = [
    { aim: -1, de: '◀ Links', en: '◀ Left' },
    { aim: 0, de: 'Mitte', en: 'Centre' },
    { aim: 1, de: 'Rechts ▶', en: 'Right ▶' },
  ];
}
