import { rep } from './rep.mjs';
rep('src/app/features/modes/modes.page.ts', [[`        <a routerLink="/challenges" class="tile">`, `        <a routerLink="/tutorial" class="tile"><b>{{ text('Tutorial', 'Tutorial') }}</b><span>{{ text('Laufen, Passen, Schießen, Dribbeln und Verteidigen auf dem Platz lernen.', 'Learn to run, pass, shoot, dribble and defend on the pitch.') }}</span><small>{{ text('Sechs kurze Lektionen', 'Six short lessons') }} ›</small></a>
        <a routerLink="/free-training" class="tile"><b>{{ text('Freies Training', 'Free training') }}</b><span>{{ text('Eine Situation mit so vielen Mitspielern und Gegnern, wie du willst, und sofort noch mal.', 'One situation with as many team-mates and opponents as you like, and straight away again.') }}</span><small>{{ text('Sieben Situationen', 'Seven situations') }} ›</small></a>
        <a routerLink="/challenges" class="tile">`]]);
rep('src/app/features/tutorial/tutorial.page.ts', [
[`          <p>{{ i18n.pick('Sechs kurze Lektionen auf dem Platz. Verlieren kannst du hier nicht.', 'Six short lessons on the pitch. You cannot lose here.') }}</p>
`, `          <p>{{ i18n.pick('Sechs kurze Lektionen auf dem Platz. Verlieren kannst du hier nicht. Danach weiter üben:', 'Six short lessons on the pitch. You cannot lose here. Keep practising afterwards:') }} <a routerLink="/free-training">{{ i18n.pick('Freies Training', 'Free training') }}</a></p>
`],
[`    header .done {`, `    header a { color: var(--accent-2); font-weight: 600; }
    header a:hover { text-decoration: underline; }
    header .done {`]]);
rep('src/app/shared/components/control-handbook.component.html', [[`, then finish in front of goal. Hold Pass or Shoot longer for more power.') }}</p>
`, `, then finish in front of goal. Hold Pass or Shoot longer for more power.') }}</p>
            @if (offMatch()) { <a class="tutorial-link" routerLink="/tutorial" (click)="close()">{{ text('Im Tutorial auf dem Platz lernen', 'Learn it on the pitch in the tutorial') }}</a> }
`]]);
rep('src/app/shared/components/control-handbook.component.ts', [
[`import { ChangeDetectionStrategy, Component, ElementRef,`, `import { Router, RouterLink } from '@angular/router';
import { ChangeDetectionStrategy, Component, ElementRef,`],
[`imports: [TouchControlsComponent],`, `imports: [RouterLink, TouchControlsComponent],`],
[`  protected readonly chapters = CONTROL_CHAPTERS;
`, `  private readonly router = inject(Router);
  protected readonly chapters = CONTROL_CHAPTERS;
  /** A link out of a running match would cost the match. */
  protected readonly offMatch = computed(() => this.help.visible() && !/^\\/(?:match|play)(?:[/?#]|$)/.test(this.router.url));
`]]);
rep('src/app/shared/components/control-handbook.component.scss', [[`.touch-diagram {
`, `.tutorial-link { display: inline-block; margin-top: 8px; color: #c8fc67; font: 650 14px/1.3 system-ui, sans-serif; text-decoration: underline; text-underline-offset: 3px; }
.touch-diagram {
`]]);
