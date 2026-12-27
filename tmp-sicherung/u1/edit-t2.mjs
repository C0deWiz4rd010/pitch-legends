import { rep } from './rep.mjs';
rep('src/app/features/match/live/lesson-panel.component.ts', [
[`import { buttonLabel } from '../../../core/controls/control-prefs';
`, ''],
[`import { IconComponent } from '../../../shared/components/icon.component';
`, `import { IconComponent } from '../../../shared/components/icon.component';
import { RepeatButtonComponent } from './repeat-button.component';
`],
[`imports: [IconComponent],`, `imports: [IconComponent, RepeatButtonComponent],`],
[`          <button type="button" (click)="repeat.emit()" [attr.aria-label]="i18n.pick('Noch mal von vorn', 'Start this try again')">
            <app-icon name="repeat" />@if (repeatKey(); as key) { <kbd>{{ key }}</kbd> }
          </button>
`, `          <app-repeat-button [device]="device()" [button]="repeatButton()" (repeat)="repeat.emit()" />
`],
[`    button { display: inline-flex; align-items: center; gap: 6px; min-height: 28px; margin-left: auto; padding: 3px 8px; border: 0; border-radius: var(--r-md); background: none; color: var(--text); font: inherit; pointer-events: auto; cursor: pointer; }
    button:hover { background: var(--surface-2); }
    :host(.touch) button { min-width: 44px; min-height: 36px; justify-content: center; margin-block: -6px; }
`, `    app-repeat-button { margin-left: auto; }
`],
[`  protected readonly repeatKey = computed(() => {
    const button = this.repeatButton();
    return this.device() === 'touch' ? '' : this.device() === 'gamepad' ? (button === null ? '' : buttonLabel(button)) : '⌫';
  });
`, ''],
]);
rep('src/app/core/controls/control-prefs.ts', [[`export interface TouchLayout {`, `/** Up on the directional pad: places a try of a lesson or of free training again. */
export const REPEAT_BUTTON = 12;

export interface TouchLayout {`]]);
rep('src/app/shared/icons.ts', [
[`  check: 'M5 12.5l4.5 4.5L19 7.5',
`, `  check: 'M5 12.5l4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
`],
[`  corner: 'M5 21V3l9 3.5L5 10M5 21h15M13 21a8 8 0 0 0-8-8',
`, `  corner: 'M5 21V3l9 3.5L5 10M5 21h15M13 21a8 8 0 0 0-8-8',
  // Situations of free training
  duel: 'M7 5.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM17 5.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM3.5 19c0-4.5 1.5-6.5 3.5-6.5s3.5 2 3.5 6.5M13.5 19c0-4.5 1.5-6.5 3.5-6.5s3.5 2 3.5 6.5',
  cross: 'M14 4h7v16h-7M4 20c0-7 4-11 11-10M12 6.5l3.5 3.5-3 3.5',
  wall: 'M5 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM19 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM2.5 20v-5.5h5V20M9.5 20v-5.5h5V20M16.5 20v-5.5h5V20',
  penalty: 'M2 4h20M5 4v11h14V4M9 15a4 4 0 0 0 6 0M12 10.5v.01',
`]]);
rep('src/app/core/football/tutorial.ts', [[`/** The first lesson that is still open, or nothing once all are done. */`, `const OFFER_KEY = 'pitch-legends:tutorial-offer:v1';

/** Whether the first match of a career should offer the lessons: only to somebody who has played none and has not been asked yet. */
export function tutorialWanted(store: RecordStore): boolean {
  return store.get(OFFER_KEY) === null && !Object.keys(loadTutorialProgress(store)).length;
}

/** The question is asked once on this device, whatever the answer. */
export function answerTutorialOffer(store: RecordStore): void {
  void store.set(OFFER_KEY, 'true');
}

/** The first lesson that is still open, or nothing once all are done. */`]]);
rep('src/app/features/match/match.page.ts', [
[`import { BINDABLE_ACTIONS, BUTTON_ACTIONS, ButtonAction, buttonFor, keysFor } from`, `import { BINDABLE_ACTIONS, BUTTON_ACTIONS, ButtonAction, REPEAT_BUTTON, buttonFor, keysFor } from`],
[`const REPEAT_BUTTON = 12;

`, ''],
[`import { Lesson, TutorialController, TutorialProgress, completeLesson, lessonById, lessonRequest } from '../../core/football/tutorial';
`, `import { LESSONS, Lesson, TutorialController, TutorialProgress, answerTutorialOffer, completeLesson, lessonById, lessonRequest, tutorialWanted } from '../../core/football/tutorial';
import { TrainingController } from '../../core/football/training';
`],
[`import { MatchHintsComponent } from './live/match-hints.component';
`, `import { TrainingPanelComponent } from './live/training-panel.component';
import { TutorialOfferComponent } from './tutorial-offer.component';
import { MatchHintsComponent } from './live/match-hints.component';
`],
[`LessonPanelComponent, LessonResultComponent, MatchHintsComponent,`, `LessonPanelComponent, LessonResultComponent, TrainingPanelComponent, TutorialOfferComponent, MatchHintsComponent,`],
[`  /** What is played on top of this match, if anything: a challenge or a lesson of the tutorial. */
  private drill: DrillController | null = null;
  protected readonly drillHud = signal<DrillHud | null>(null);
`, `  /** What is played on top of this match, if anything: a challenge, a lesson of the tutorial or free training. */
  private drill: DrillController | null = null;
  protected readonly drillHud = signal<DrillHud | null>(null);
  protected readonly repeatable = computed(() => !!(this.drillHud()?.lesson || this.drillHud()?.training));
`],
[`  private repeatHeld = false;
`, `  private repeatHeld = false;
  /** Before the very first match of a career the lessons are offered, once. */
  protected readonly tutorialOffer = signal(false);
`],
[`|| this.showTactics() || this.autoEnabled() || this.drillHud() || (device`, `|| this.showTactics() || this.autoEnabled() || (this.drillHud() && !this.drillHud()!.training) || (device`],
[`    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);
    window.addEventListener('blur', this.blur);
`, `    this.tutorialOffer.set(this.firstCareerMatch() && !this.autoStartRequested && !this.instantStartRequested && tutorialWanted(this.store));
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);
    window.addEventListener('blur', this.blur);
`],
[`    if (!this.practice) this.travel.resolveSafeForFixture(fixture.id);
`, `    this.dismissTutorial();
    if (!this.practice) this.travel.resolveSafeForFixture(fixture.id);
`],
[`  private createDrill(match: ArcadeMatch): DrillController | null {
    const lesson = lessonById(this.exhibition?.lessonId);
`, `  private createDrill(match: ArcadeMatch): DrillController | null {
    if (this.exhibition?.training) return new TrainingController(this.exhibition.training, match);
    const lesson = lessonById(this.exhibition?.lessonId);
`],
[`  protected teamRating(team: Team | null): number {`, `  private firstCareerMatch(): boolean {
    const game = this.gs.game(), club = this.gs.playerTeam()?.id;
    return !this.practice && !!game && this.gs.season() === 1 && !game.league.fixtures.some((fixture) => fixture.played && (fixture.homeTeamId === club || fixture.awayTeamId === club));
  }

  protected dismissTutorial(): void {
    if (!this.tutorialOffer()) return;
    this.tutorialOffer.set(false);
    answerTutorialOffer(this.store);
  }

  /** The lessons lead back here, where the match still waits. */
  protected async openTutorial(): Promise<void> {
    this.dismissTutorial();
    this.exhibitions.start(lessonRequest(LESSONS[0], { returnUrl: '/match', returnLabel: { de: 'Zum ersten Spiel', en: 'To the first match' } }));
    await this.router.navigateByUrl('/play');
  }

  protected teamRating(team: Team | null): number {`],
[`  protected retryDrill(): void {`, `  /** The same from the pause menu: play goes on with it. */
  protected repeatFromMenu(): void {
    this.togglePlay();
    this.repeatDrill();
  }

  protected retryDrill(): void {`],
[`    this.disposed = true;
`, `    this.disposed = true;
    // Otherwise "Play now" in the main menu would bring this lesson or challenge back instead of a match.
    if (this.exhibition && this.exhibitions.current()?.id === this.exhibition.id) this.exhibitions.clear();
`],
]);
rep('src/app/features/match/match.page.html', [
[`  @if (homeTeam() && awayTeam()) {
    <section class="card preview fade-up">`, `  @if (homeTeam() && awayTeam()) {
    @if (tutorialOffer()) { <app-tutorial-offer (open)="openTutorial()" (dismiss)="dismissTutorial()" /> }
    <section class="card preview fade-up">`],
[`(repeat)="repeatDrill()" /> }
        } @else {`, `(repeat)="repeatDrill()" /> }
        } @else if (hud.training) {
          @if (livePlay()) { <app-training-panel [hud]="hud" [device]="lessonDevice()" [repeatButton]="repeatButton()" (repeat)="repeatDrill()" /> }
        } @else {`],
[`[drill]="!!drillHud()"`, `[drill]="!!drillHud()" [repeatable]="repeatable()"`],
[`            (resume)="togglePlay()" (controls)`, `            (resume)="togglePlay()" (repeat)="repeatFromMenu()" (controls)`],
]);
rep('src/app/features/match/live/match-pause-menu.component.ts', [
[`  readonly drill = input(false);
`, `  readonly drill = input(false);
  /** A lesson or free training: the try can be placed again. */
  readonly repeatable = input(false);
`],
[`  readonly resume = output<void>();
`, `  readonly resume = output<void>();
  readonly repeat = output<void>();
`]]);
rep('src/app/features/match/live/match-pause-menu.component.html', [[`{{ i18n.pick('Weiterspielen', 'Resume') }}</button>
`, `{{ i18n.pick('Weiterspielen', 'Resume') }}</button>
      @if (repeatable()) { <button type="button" class="btn btn--ghost" (click)="repeat.emit()">{{ i18n.pick('Noch mal von vorn', 'Start this try again') }}</button> }
`]]);
rep('src/app/app.routes.ts', [[`  { path: 'legends', loadComponent`, `  { path: 'free-training', loadComponent: () => import('./features/free-training/free-training.page').then((m) => m.FreeTrainingPage) },
  { path: 'legends', loadComponent`]]);
rep('src/app/app-navigation.ts', [[`{ path: 'tutorial', de: 'Tutorial', en: 'Tutorial' }, `, `{ path: 'tutorial', de: 'Tutorial', en: 'Tutorial' }, { path: 'free-training', de: 'Freies Training', en: 'Free training' }, `]]);
rep('src/app/app.ts', [[`challenges|tutorial|modes`, `challenges|tutorial|free-training|modes`]]);
rep('src/styles.scss', [[`.challenges, .tutorial, .quick`, `.challenges, .tutorial, .free-training, .quick`]]);
rep('src/app/features/start/start.component.html', [[`    <a class="guide-link" routerLink="/controls">`, `    @if (view() === 'menu') { <a class="guide-link" routerLink="/tutorial">{{ i18n.pick('Tutorial', 'Tutorial') }}</a> }
    <a class="guide-link" routerLink="/controls">`]]);
