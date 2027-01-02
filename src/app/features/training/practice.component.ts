import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { PRACTICE_ROUNDS, PracticeLane, practiceFor, practiceGrade, practiceMultiplier, practiceRounds } from '../../core/rpg/optional-training';
import { I18nService } from '../../core/services/i18n.service';
import { TrainingSessionPlan } from '../../models/game.model';
import { TallyComponent } from '../../shared/kit/progress';
import { KIT } from '../../shared/kit/kit';

/** One exercise, drawn once; its situations stay the same however often it is opened. */
export interface Practice {
  plan: TrainingSessionPlan;
  seed: number;
  exercise: NonNullable<ReturnType<typeof practiceFor>>;
  rounds: ReturnType<typeof practiceRounds>;
}

const LANES = [['Links', 'Left'], ['Mitte', 'Centre'], ['Rechts', 'Right']] as const;

/** The individual drill: six situations, three ways out of each. It lies in the dialog of the page, which closes it. */
@Component({
  selector: 'app-practice',
  imports: [...KIT, TallyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 id="practice-heading">{{ pair(practice().exercise.title) }}</h2>
    @if (round(); as round) {
      <p>{{ pair(practice().exercise.instruction) }}</p>
      <div class="where"><p>{{ text('Situation', 'Situation') }} {{ step() + 1 }}/{{ count }}</p><app-tally [value]="score()" [of]="count" [label]="text('Richtige Antworten', 'Correct answers')" /></div>
      <div class="practice-lanes">
        @for (lane of lanes; track lane) {
          <button type="button" appThing="card" [chosen]="answer() === null ? undefined : round.best === lane" [attr.aria-disabled]="answer() !== null" (click)="choose(lane)">
            <span class="lane"><strong>{{ pair(names[lane]) }}</strong><span>{{ pair(round.lanes[lane]) }}</span>@if (answer() === lane && round.best !== lane) { <small>{{ text('deine Wahl', 'your choice') }}</small> }</span>
          </button>
        }
      </div>
      <p role="status" class="verdict">
        @if (answer() === round.best) { {{ text('Richtig!', 'Correct!') }} }
        @else if (answer() !== null) { {{ text('Beste Wahl', 'Best choice') }} · {{ pair(names[round.best]) }} }
      </p>
    } @else {
      <p role="status" class="verdict">{{ score() }}/{{ count }} {{ text('richtig', 'correct') }} · {{ text('Note', 'Grade') }} {{ practiceGrade(score()) }}</p>
      <p>+{{ bonus() }} % {{ text('auf XP, Wachstumschance und Meisterschaft der Einheit.', 'to session XP, growth chance and mastery.') }}</p>
    }
    <div class="kit-actions">
      <button type="button" appTape (click)="closed.emit()"><span>{{ text('Schließen', 'Close') }}</span></button>
      @if (round()) { <button type="button" appBand [attr.aria-disabled]="answer() === null" (click)="next()"><span>{{ step() + 1 === count ? text('Auswertung', 'See result') : text('Weiter', 'Next') }}</span></button> }
      @else { <button type="button" appBand (click)="finished.emit(score())"><span>{{ text('Ergebnis übernehmen', 'Apply result') }}</span></button> }
    </div>
  `,
  styles: `
    p { margin: 4px 0 0; }
    .where { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 20px; min-height: 42px; margin-top: 10px; font-weight: 600; p { margin: 0; } }
    .practice-lanes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 10px; > button { align-items: stretch; min-height: 118px; padding: 12px 12px 10px; } }
    .lane { display: flex; flex-direction: column; gap: 4px; flex: 1; strong { font: 400 22px/1 var(--font-sign); } small { margin-top: auto; font-size: 14px; font-weight: 600; } }
    .verdict { min-height: 30px; margin-top: 12px; font: 400 22px/1.2 var(--font-sign); }
    @media (max-width: 520px) { .practice-lanes { grid-template-columns: minmax(0, 1fr); > button { min-height: 62px; padding: 8px 14px; } } }
  `,
})
export class PracticeComponent {
  private readonly i18n = inject(I18nService);
  readonly practice = input.required<Practice>();
  readonly closed = output<void>();
  readonly finished = output<number>();

  protected readonly lanes = [0, 1, 2] as const;
  protected readonly names = LANES;
  protected readonly count = PRACTICE_ROUNDS;
  protected readonly practiceGrade = practiceGrade;
  protected readonly step = signal(0);
  protected readonly score = signal(0);
  protected readonly answer = signal<PracticeLane | null>(null);
  protected readonly round = computed(() => this.practice().rounds[this.step()]);
  protected readonly bonus = computed(() => Math.round((practiceMultiplier({ ...this.practice().plan, practiceScore: this.score() }) - 1) * 100));

  protected text(de: string, en: string): string { return this.i18n.pick(de, en); }
  protected pair(value: readonly [string, string]): string { return this.i18n.pick(value[0], value[1]); }

  protected choose(lane: PracticeLane): void {
    if (this.answer() !== null) return;
    this.answer.set(lane);
    if (lane === this.round().best) this.score.update((score) => score + 1);
  }

  protected next(): void {
    if (this.answer() === null) return;
    this.step.update((step) => step + 1);
    this.answer.set(null);
  }
}
