import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';
import { MetaService } from '../../core/services/meta.service';
import { FILLED_ICONS } from '../kit/icon-shapes';
import { KitThing } from '../kit/thing';
import { IconComponent } from './icon.component';

/** Small messages for unlocked achievements and levels of the Legends Path; each one goes away by itself. */
@Component({
  selector: 'app-meta-toasts',
  imports: [IconComponent, KitThing],
  providers: [{ provide: FILLED_ICONS, useValue: true }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toasts" aria-live="polite">
      @for (toast of shown(); track toast.id) {
        <button type="button" appThing class="stub" [class.level]="toast.kind === 'level'" (click)="meta.dismiss(toast.id)">
          <app-icon [name]="toast.kind === 'achievement' ? 'trophy' : 'trend'" />
          <span class="words"><strong>{{ i18n.pick(toast.title[0], toast.title[1]) }}</strong>
            @if (i18n.pick(toast.text[0], toast.text[1])) { <span>{{ i18n.pick(toast.text[0], toast.text[1]) }}</span> }</span>
        </button>
      }
    </div>
  `,
  styles: `
    .toasts { position: fixed; right: max(14px, env(safe-area-inset-right)); bottom: max(14px, env(safe-area-inset-bottom)); z-index: 40; display: flex; flex-direction: column; align-items: flex-end; gap: 10px; max-width: min(360px, calc(100vw - 28px)); pointer-events: none; }
    /* The stub of a ticket with a badge on it, to keep. */
    .stub { pointer-events: auto; justify-content: flex-start; gap: 13px; padding: 11px 22px 10px 13px; color: #16262b; text-align: left; background: radial-gradient(circle at 100% 50%, transparent 8px, #f1e7cd 8.6px); filter: drop-shadow(2px 5px 5px rgb(2 9 13 / 50%)); transform: rotate(calc(-.8deg * var(--tilt))); animation: handed .32s cubic-bezier(.2, 1.3, .5, 1); }
    .stub app-icon { box-sizing: border-box; flex: none; width: 42px; height: 42px; padding: 9px; border-radius: 50%; color: #f3f6ec; background: #16303a; box-shadow: inset 0 0 0 2px #f1e7cd, 0 0 0 2px #16303a; }
    .level app-icon { color: var(--on-club); background: var(--club); }
    .words { display: grid; gap: 2px; min-width: 0; font: 400 15px/1.3 var(--font-read); letter-spacing: 0; }
    .stub strong { font: 400 18px/1.1 var(--font-sign); }
    /* Notices take the lower edge of a narrow window. */
    @media (max-width: 900px) { .toasts { top: 72px; bottom: auto; } }
    @keyframes handed { from { transform: translateX(60px) rotate(6deg); opacity: 0; } }
    :host-context(body.high-contrast) .stub { background: #fff; color: #000508; border: 3px solid #000508; filter: none; }
    /* In a match the thumbs are at the lower corners: the messages move up to the left, and a tap goes through them. */
    @media (pointer: coarse) {
      :host-context(body.match-immersive) .toasts { top: 104px; right: auto; bottom: auto; left: max(8px, env(safe-area-inset-left)); align-items: flex-start; max-width: 250px; }
      :host-context(body.match-immersive) .stub { padding: 7px 18px 6px 9px; pointer-events: none; }
      :host-context(body.match-immersive) .stub app-icon { width: 32px; height: 32px; padding: 7px; }
    }
  `,
})
export class MetaToastsComponent {
  protected readonly meta = inject(MetaService);
  protected readonly i18n = inject(I18nService);
  protected readonly shown = computed(() => this.meta.quiet() ? [] : this.meta.toasts());
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  constructor() {
    // Every toast stays six seconds, then leaves; a click closes it sooner. One that play has interrupted gets its time again.
    effect(() => {
      const shown = this.shown();
      for (const [id, timer] of this.timers) if (!shown.some((toast) => toast.id === id)) { clearTimeout(timer); this.timers.delete(id); }
      for (const toast of shown) if (!this.timers.has(toast.id)) this.timers.set(toast.id, setTimeout(() => this.meta.dismiss(toast.id), 6000));
    });
  }
}
