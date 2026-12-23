import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { HintEntry } from './match-hints';

/** What the action keys do right now, at the bottom of the live picture. A help for the eye only. */
@Component({
  selector: 'app-match-hints',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `@for (entry of entries(); track entry.keys) { <span><kbd>{{ entry.keys }}</kbd>{{ entry.label }}</span> }`,
  styles: `
    :host { position: absolute; z-index: 4; left: 50%; bottom: 16px; display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 14px; width: max-content; max-width: 560px; padding: 6px 12px; border-radius: var(--r-xl); background: var(--hud-panel); color: var(--text); font: 600 calc(13px * var(--hud-scale, 1))/1.2 var(--font-body); translate: -50% 0; pointer-events: none; }
    span { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
    kbd { min-width: 22px; padding: 3px 6px; border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface-2); color: var(--text); font: 700 1em/1.1 var(--font-display); text-align: center; }
  `,
})
export class MatchHintsComponent {
  readonly entries = input.required<readonly HintEntry[]>();
}
