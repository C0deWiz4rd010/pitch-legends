import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink, type UrlTree } from '@angular/router';
import { LESSONS, Lesson, TutorialProgress, nextLesson } from '../../../core/football/tutorial';
import { I18nService } from '../../../core/services/i18n.service';
import { IconComponent } from '../../../shared/components/icon.component';
import { ResultFocusDirective } from './result-focus.directive';

/** After a lesson: what has been done so far, and the next one as the next step. */
@Component({
  selector: 'app-lesson-result',
  imports: [RouterLink, IconComponent, ResultFocusDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card fade-up" aria-labelledby="lesson-done">
      <p class="eyebrow">{{ i18n.pick('Lektion geschafft', 'Lesson complete') }}</p>
      <h1 id="lesson-done"><app-icon name="check" />{{ i18n.pick(lesson().title.de, lesson().title.en) }}</h1>
      <p class="done">{{ done() }} {{ i18n.pick('von', 'of') }} {{ all }} {{ i18n.pick('Lektionen gespielt', 'lessons played') }}</p>
      <div class="actions" appResultFocus>
        @if (next(); as following) {
          <button type="button" class="btn btn--primary" (click)="play.emit(following)">{{ i18n.pick('Weiter', 'Next') }}: {{ i18n.pick(following.title.de, following.title.en) }}</button>
          <a class="btn btn--ghost" [routerLink]="leaveUrl()">{{ leaveLabel() }}</a>
        } @else {
          <a class="btn btn--primary" [routerLink]="leaveUrl()">{{ leaveLabel() }}</a>
        }
        <button type="button" class="btn btn--ghost" (click)="again.emit()">{{ i18n.pick('Noch mal', 'Play again') }}</button>
      </div>
    </section>
  `,
  styles: `
    :host { display: block; padding: 24px 16px; }
    .card { display: grid; justify-items: center; gap: 12px; max-width: 560px; margin: 0 auto; padding: 24px; text-align: center; }
    p { margin: 0; }
    .eyebrow, .done { color: var(--text-dim); font: 600 15px var(--font-body); }
    h1 { display: flex; align-items: center; gap: 10px; margin: 0; font: 700 32px/1.1 var(--font-display); }
    h1 app-icon { color: var(--accent); }
    .actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 8px; }
  `,
})
export class LessonResultComponent {
  protected readonly i18n = inject(I18nService);
  readonly lesson = input.required<Lesson>();
  readonly progress = input.required<TutorialProgress>();
  readonly leaveUrl = input.required<string | UrlTree>();
  readonly leaveLabel = input.required<string>();
  readonly play = output<Lesson>();
  readonly again = output<void>();

  protected readonly all = LESSONS.length;
  protected readonly done = computed(() => LESSONS.filter((lesson) => this.progress()[lesson.id]).length);
  /** The one after this, or an earlier one that was left out. */
  protected readonly next = computed(() => {
    const following = LESSONS[LESSONS.indexOf(this.lesson()) + 1];
    return following && !this.progress()[following.id] ? following : nextLesson(this.progress());
  });
}
