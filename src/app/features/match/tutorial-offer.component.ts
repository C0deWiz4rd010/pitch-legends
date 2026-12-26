import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon.component';

/** Shown before the first match of a career, once: whoever has never played may learn it on the pitch first. */
@Component({
  selector: 'app-tutorial-offer',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="offer fade-up">
      <app-icon name="run" />
      <div>
        <h2>{{ i18n.pick('Zum ersten Mal auf dem Platz?', 'First time on the pitch?') }}</h2>
        <p>{{ i18n.pick('Sechs kurze Lektionen zeigen dir Laufen, Passen, Schießen und Verteidigen. Dein Spiel wartet so lange.', 'Six short lessons show you how to run, pass, shoot and defend. Your match waits for you.') }}</p>
      </div>
      <div class="actions">
        <button type="button" class="btn btn--ghost" (click)="dismiss.emit()">{{ i18n.pick('Nicht nötig', 'No need') }}</button>
        <button type="button" class="btn" (click)="open.emit()">{{ i18n.pick('Erst das Tutorial', 'Tutorial first') }}</button>
      </div>
    </section>
  `,
  styles: `
    :host { display: block; margin-bottom: 14px; }
    .offer { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 18px; padding: 16px 18px; border-radius: var(--r-xl); background: var(--surface); }
    app-icon { --icon-size: 36px; --icon-stroke: 1.6; color: var(--text-dim); }
    .offer > div:nth-of-type(1) { flex: 1 1 280px; }
    h2 { margin: 0 0 4px; font: 700 22px/1.15 var(--font-display); }
    p { margin: 0; color: var(--text-dim); font-size: 15px; line-height: 1.4; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-left: auto; }
  `,
})
export class TutorialOfferComponent {
  protected readonly i18n = inject(I18nService);
  readonly open = output<void>();
  readonly dismiss = output<void>();
}
