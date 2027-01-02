import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { instructionParts } from '../../../core/controls/action-names';
import type { DrillHud } from '../../../core/football/drill';
import { ControlPrefsService } from '../../../core/services/control-prefs.service';
import { I18nService } from '../../../core/services/i18n.service';
import type { HumanInputDevice } from '../../../data/control-bindings';
import { IconComponent } from '../../../shared/components/icon.component';
import { RepeatButtonComponent } from './repeat-button.component';

/** How long the panel has been there before its sentence is spoken (ms). */
const SPEAK_AFTER_MS = 200;

/** What to do right now in a lesson, how far along the player is, and a button to be placed again. It lies where the key hints are otherwise. */
@Component({
  selector: 'app-lesson-panel',
  imports: [IconComponent, RepeatButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.touch]': "device() === 'touch'", '[class.left-handed]': 'controls.prefs().touch.leftHanded', '[style.--touch-scale]': 'controls.prefs().touch.scale' },
  template: `
    <!-- A screen reader only notices what changes inside an element it already knows, so both places are there from the start. -->
    <div role="status">@if (hud().flash; as flash) { <strong class="flash" [class.good]="flash.good">@if (flash.good) { <app-icon name="check" /> }{{ i18n.pick(flash.de, flash.en) }}</strong> }</div>
    <div class="spoken" role="status">{{ spoken() }}</div>
    @if (hud().lesson; as lesson) {
      <section class="panel" [attr.aria-label]="i18n.pick(lesson.title.de, lesson.title.en)">
        <header>
          <span class="step">{{ i18n.pick('Schritt', 'Step') }} {{ lesson.step }}/{{ lesson.steps }}</span>
          @if (lesson.goals > 1) {
            <span class="count" role="img" [attr.aria-label]="lesson.count + ' ' + i18n.pick('von', 'of') + ' ' + lesson.goals">@for (goal of goals(); track $index) { <i [class.done]="goal"></i> }</span>
          }
          @if (lesson.progress !== undefined) { <span class="bar" aria-hidden="true"><i [style.width.%]="lesson.progress * 100"></i></span> }
          @if (hud().seconds) { <span class="time">{{ hud().seconds.toFixed(1).replace('.', i18n.pick(',', '.')) }} s</span> }
          <app-repeat-button [device]="device()" [button]="repeatButton()" (repeat)="repeat.emit()" />
        </header>
        <p aria-hidden="true">@for (part of parts(); track $index) { @if (part.key) {<kbd>{{ part.text }}</kbd>} @else {<span>{{ part.text }}</span>} }</p>
      </section>
    }
  `,
  styles: `
    :host { position: absolute; z-index: 4; left: 50%; bottom: 16px; display: grid; justify-items: center; width: max-content; max-width: min(560px, calc(100% - 32px)); translate: -50% 0; color: var(--text); pointer-events: none; }
    /* Between the stick and the action buttons, which the player can enlarge. */
    /* On a phone the way from the panel to the score is short: the answer stands below the score, and the ball is played between the two. */
    :host(.touch) { top: calc(6px + 52px * var(--hud-scale, 1)); bottom: 8px; align-content: space-between; left: calc(50% - 45px * var(--touch-scale)); max-width: clamp(220px, 100% - 396px * var(--touch-scale), 430px); }
    :host(.touch.left-handed) { left: calc(50% + 45px * var(--touch-scale)); }
    .panel { display: grid; gap: 6px; padding: 8px 12px 10px; border: 1px solid var(--hud-line); border-radius: var(--r-xl); background: var(--hud-panel); }
    header { display: flex; align-items: center; gap: 12px; color: var(--text-dim); font: 600 calc(13px * var(--hud-scale, 1))/1 var(--font-body); }
    p { margin: 0; font: 600 calc(17px * var(--hud-scale, 1))/1.35 var(--font-body); white-space: normal; }
    :host(.touch) p { font-size: calc(15px * var(--hud-scale, 1)); line-height: 1.3; }
    span { white-space: pre-wrap; }
    kbd { display: inline-block; padding: 1px 7px; border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface-2); color: var(--text); font: 700 .95em/1.25 var(--font-display); }
    .count { display: flex; gap: 5px; }
    .count i { width: 11px; height: 11px; border: 2px solid var(--text-dim); border-radius: 50%; }
    .count i.done { border-color: var(--accent); background: var(--accent); }
    .bar { width: 90px; height: 8px; overflow: hidden; border-radius: 4px; background: var(--surface-2); }
    .bar i { display: block; height: 100%; background: var(--accent); }
    .time { color: var(--text); font-variant-numeric: tabular-nums; }
    app-repeat-button { margin-left: auto; }
    .spoken { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .flash { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; padding: 7px 14px; border-radius: var(--r-xl); background: var(--hud-panel); font: 700 calc(18px * var(--hud-scale, 1))/1.2 var(--font-display); text-align: center; }
    .flash.good { background: var(--accent); color: var(--on-accent); }
  `,
})
export class LessonPanelComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly controls = inject(ControlPrefsService);
  readonly hud = input.required<DrillHud>();
  readonly device = input.required<HumanInputDevice>();
  /** The controller button that starts the try again, or nothing if it is taken. */
  readonly repeatButton = input<number | null>(null);
  readonly repeat = output<void>();

  /** The template of the sentence stays the same object for a whole step, so this is not worked out ten times a second. */
  private readonly text = computed(() => this.hud().lesson?.text);
  protected readonly parts = computed(() => {
    const text = this.text();
    return text ? instructionParts(this.i18n.pick(text.de, text.en), { prefs: this.controls.prefs(), device: this.device(), locale: this.i18n.locale() }) : [];
  });
  private readonly known = signal(false);
  /** The sentence in one piece, for screen readers; every new step and every return from a pause says it anew. */
  protected readonly spoken = computed(() => this.known() ? this.parts().map((part) => part.text).join('') : '');
  protected readonly goals = computed(() => Array.from({ length: this.hud().lesson?.goals ?? 0 }, (_, index) => index < this.hud().lesson!.count));

  constructor() {
    const timer = setTimeout(() => this.known.set(true), SPEAK_AFTER_MS);
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }
}
