import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';
import { FACE_FORMS, FRAME_LABELS, HAIR_CATALOG, LookLabel, RUN_LABELS } from '../../data/player-look-catalog';
import { PlayerLook } from '../../models/visual.model';

@Component({
  selector: 'app-player-look-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl>
      <div><dt>{{ i18n.pick('Gesichtsform', 'Face shape') }}</dt><dd>{{ label(faceForms[look().face.shape]) }}</dd></div>
      <div><dt>{{ i18n.pick('Frisur', 'Haircut') }}</dt><dd>{{ label(hairCatalog[look().hair.style].label) }}</dd></div>
      <div><dt>{{ i18n.pick('Körperbau', 'Build') }}</dt><dd>{{ label(frames[look().body.frame]) }} · {{ look().body.heightCm }} cm</dd></div>
      <div><dt>{{ i18n.pick('Laufstil', 'Running form') }}</dt><dd>{{ label(running[look().motion.run]) }}</dd></div>
    </dl>
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 130px), 1fr)); gap: 6px; margin: 0; }
    dl div { padding: 7px 9px; border: 1px solid var(--border-soft, #39515d); border-radius: 8px; background: var(--surface-2, #143340); }
    dt { color: var(--text-dim, #afc1c6); font-size: 11px; }
    dd { margin: 3px 0 0; color: inherit; font-size: 12px; font-weight: 700; overflow-wrap: anywhere; }
  `],
})
export class PlayerLookSummaryComponent {
  readonly look = input.required<PlayerLook>();
  protected readonly i18n = inject(I18nService);
  protected readonly faceForms = FACE_FORMS;
  protected readonly frames = FRAME_LABELS;
  protected readonly hairCatalog = HAIR_CATALOG;
  protected readonly running = RUN_LABELS;

  protected label([de, en]: LookLabel): string { return this.i18n.pick(de, en); }
}
