import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { drillState } from '../../core/football/drill-link';
import { LESSONS, Lesson, LessonId, lessonRequest, loadTutorialProgress, nextLesson } from '../../core/football/tutorial';
import { ExhibitionService } from '../../core/services/exhibition.service';
import { GameStateService } from '../../core/services/game-state.service';
import { I18nService } from '../../core/services/i18n.service';
import { PersistentStore } from '../../core/storage/persistent-store';
import { IconComponent } from '../../shared/components/icon.component';
import type { IconName } from '../../shared/icons';

const LESSON_ICONS: Record<LessonId, IconName> = { move: 'run', pass: 'pass', shoot: 'shot', dribble: 'dribble', defend: 'tackle', setpiece: 'corner' };

/** The six lessons. They can be played in any order and as often as wanted, with or without a career, which they never touch. */
@Component({
  selector: 'app-tutorial',
  imports: [RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="tutorial fade-up">
      @if (!gs.hasGame()) { <a routerLink="/" class="back"><app-icon name="back" />{{ i18n.pick('Hauptmenü', 'Main menu') }}</a> }
      <header>
        <div>
          <h1>{{ i18n.pick('Tutorial', 'Tutorial') }}</h1>
          <p>{{ i18n.pick('Sechs kurze Lektionen auf dem Platz. Verlieren kannst du hier nicht. Danach weiter üben:', 'Six short lessons on the pitch. You cannot lose here. Keep practising afterwards:') }} <a routerLink="/free-training">{{ i18n.pick('Freies Training', 'Free training') }}</a></p>
        </div>
        <p class="done">{{ done() }} {{ i18n.pick('von', 'of') }} {{ lessons.length }} {{ i18n.pick('gespielt', 'played') }}</p>
      </header>
      <ol>
        @for (lesson of lessons; track lesson.id) {
          <li [class.next]="lesson === next()" [attr.data-lesson]="lesson.id">
            <app-icon class="picture" [name]="icons[lesson.id]" />
            <div>
              <h2>{{ $index + 1 }}. {{ i18n.pick(lesson.title.de, lesson.title.en) }}</h2>
              <p>{{ i18n.pick(lesson.summary.de, lesson.summary.en) }}</p>
            </div>
            <footer>
              @if (progress()[lesson.id]) { <span class="played"><app-icon name="check" />{{ i18n.pick('Gespielt', 'Played') }}</span> }
              <button type="button" class="btn" [class.btn--primary]="lesson === next()" [class.btn--ghost]="lesson !== next()" (click)="play(lesson)"
                [attr.aria-label]="(progress()[lesson.id] ? i18n.pick('Noch mal', 'Play again') : i18n.pick('Starten', 'Start')) + ': ' + i18n.pick(lesson.title.de, lesson.title.en)">{{ progress()[lesson.id] ? i18n.pick('Noch mal', 'Play again') : i18n.pick('Starten', 'Start') }}</button>
            </footer>
          </li>
        }
      </ol>
    </section>
  `,
  styles: `
    :host { display: block; }
    .tutorial { display: flex; flex-direction: column; gap: 16px; padding-bottom: 24px; }
    .back { display: inline-flex; align-items: center; align-self: flex-start; gap: 4px; min-height: 32px; color: var(--accent-2); font: 600 14px var(--font-body); }
    header { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 8px 24px; }
    h1 { margin: 0 0 4px; font: 700 36px/1.05 var(--font-display); }
    p { margin: 0; color: var(--text-dim); font-size: 15px; line-height: 1.4; }
    header a { color: var(--accent-2); font-weight: 600; }
    header a:hover { text-decoration: underline; }
    header .done { color: var(--text); font-weight: 600; }
    ol { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr)); gap: 10px; margin: 0; padding: 0; list-style: none; }
    li { display: grid; grid-template-columns: auto 1fr; grid-template-rows: 1fr auto; gap: 12px 14px; padding: 16px; border: 1px solid transparent; border-radius: var(--r-xl); background: var(--surface); }
    .picture { --icon-size: 40px; --icon-stroke: 1.6; color: var(--text-dim); }
    .next .picture { color: var(--accent); }
    h2 { margin: 0 0 4px; font: 700 22px/1.15 var(--font-display); color: var(--text); }
    footer { grid-column: 1 / -1; display: flex; align-items: center; justify-content: flex-end; gap: 12px; }
    .played { display: inline-flex; align-items: center; gap: 6px; margin-right: auto; color: var(--text-dim); font: 600 14px var(--font-body); }
  `,
})
export class TutorialPage {
  private readonly exhibitions = inject(ExhibitionService);
  private readonly router = inject(Router);
  protected readonly gs = inject(GameStateService);
  protected readonly i18n = inject(I18nService);
  protected readonly lessons = LESSONS;
  protected readonly icons = LESSON_ICONS;
  protected readonly progress = signal(loadTutorialProgress(inject(PersistentStore)));
  protected readonly next = computed(() => nextLesson(this.progress()));
  protected readonly done = computed(() => LESSONS.filter((lesson) => this.progress()[lesson.id]).length);

  protected play(lesson: Lesson): void {
    const request = lessonRequest(lesson);
    this.exhibitions.start(request);
    void this.router.navigateByUrl('/play', { state: drillState(request) });
  }
}
