import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { headOf } from '../../core/player-casting';
import { I18nService } from '../../core/services/i18n.service';
import { FRAME_LABELS, HAIR_CATALOG, HEAD_LABELS, LookLabel, RUN_LABELS } from '../../data/player-look-catalog';
import { PlayerLook } from '../../models/visual.model';

@Component({
  selector: 'app-player-look-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl>
      <div><dt>{{ i18n.pick('Kopf', 'Head') }}</dt><dd>{{ label(head()) }}</dd></div>
      <div><dt>{{ i18n.pick('Frisur', 'Haircut') }}</dt><dd>{{ label(hairCatalog[look().hair.style].label) }}</dd></div>
      <div><dt>{{ i18n.pick('Körperbau', 'Build') }}</dt><dd>{{ label(frames[look().body.frame]) }}, {{ look().body.heightCm }} cm</dd></div>
      <div><dt>{{ i18n.pick('Laufstil', 'Running form') }}</dt><dd>{{ label(running[look().motion.run]) }}</dd></div>
    </dl>
  `,
  styles: [`
    :host { display: block; min-width: 0; }
    dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 130px), 1fr)); gap: 8px 18px; margin: 0; font: 400 15px/1.3 var(--font-read); }
    /* No colours of its own: it stands on paper as well as on a dark wall. */
    dt { opacity: .82; }
    dd { margin: 0; font-weight: 600; overflow-wrap: break-word; }
  `],
})
export class PlayerLookSummaryComponent {
  readonly look = input.required<PlayerLook>();
  protected readonly i18n = inject(I18nService);
  protected readonly head = computed(() => HEAD_LABELS[headOf(this.look().face.shape, 0, true)]);
  protected readonly frames = FRAME_LABELS;
  protected readonly hairCatalog = HAIR_CATALOG;
  protected readonly running = RUN_LABELS;

  protected label([de, en]: LookLabel): string { return this.i18n.pick(de, en); }
}
