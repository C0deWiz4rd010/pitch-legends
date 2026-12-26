import { BUTTON_ACTIONS, ButtonAction, MOVE_ACTIONS, buttonFor, buttonLabel, keyLabel, primaryKey } from '../../core/controls/control-prefs';
import { swipeSide } from '../../core/controls/touch-gestures';
import { ControlPrefsService } from '../../core/services/control-prefs.service';
import { Router, RouterLink } from '@angular/router';
import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, viewChild } from '@angular/core';
import { CONTROL_BINDINGS, CONTROL_CHAPTERS, ControlBinding, ControlGlyph, HumanInputDevice, KEEPER_LABELS, TOUCH_BUTTONS, TOUCH_PADS, TOUCH_SWIPES } from '../../data/control-bindings';
import { I18nService } from '../../core/services/i18n.service';
import { ControlHelpService } from '../../core/services/control-help.service';
import { TouchControlsComponent } from './touch-controls.component';

@Component({
  selector: 'app-control-handbook',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TouchControlsComponent],
  templateUrl: './control-handbook.component.html',
  styleUrl: './control-handbook.component.scss',
})
export class ControlHandbookComponent {
  protected readonly help = inject(ControlHelpService);
  protected readonly i18n = inject(I18nService);
  private readonly controls = inject(ControlPrefsService);
  private readonly router = inject(Router);
  protected readonly chapters = CONTROL_CHAPTERS;
  /** A link out of a running match would cost the match. */
  protected readonly offMatch = computed(() => this.help.visible() && !/^\/(?:match|play)(?:[/?#]|$)/.test(this.router.url));
  protected readonly devices: readonly HumanInputDevice[] = ['keyboard', 'gamepad', 'touch'];
  protected readonly layout = computed(() => this.controls.prefs().touch);
  private readonly bookBody = viewChild<ElementRef<HTMLElement>>('bookBody');
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('handbookDialog');
  protected readonly visibleBindings = computed(() => {
    const chapter = this.help.chapter();
    return CONTROL_BINDINGS.filter(({ action, chapter: bindingChapter }) => chapter === 'basics'
      ? action === 'move' || action === 'pass' || action === 'shoot' || action === 'jockey'
      : bindingChapter === chapter);
  });

  constructor() {
    effect(() => {
      if (this.help.visible() && this.help.chapter()) this.bookBody()?.nativeElement.scrollTo(0, 0);
    });
    effect(() => {
      const dialog = this.dialog()?.nativeElement;
      const visible = this.help.visible();
      if (!dialog) return;
      if (visible && !dialog.open) dialog.showModal();
      if (!visible && dialog.open) dialog.close();
    });
  }

  /** Shows the player's own bindings where they differ from the defaults. */
  protected glyphs(binding: ControlBinding): readonly ControlGlyph[] {
    const device = this.help.device();
    const prefs = this.controls.prefs();
    const action = (binding.action === 'keeper' ? 'through' : binding.action === 'keeper-hand' ? 'shoot' : binding.action) as ButtonAction;
    if (device === 'keyboard') {
      if (binding.action === 'move') {
        const movement = MOVE_ACTIONS.some((move) => prefs.keyboard[move])
          ? MOVE_ACTIONS.map((move) => ({ label: keyLabel(primaryKey(prefs, move)) })) : binding.keyboard;
        return [...movement, { label: '↑ ← ↓ →' }];
      }
      if (BUTTON_ACTIONS.includes(action) && prefs.keyboard[action]) return [{ label: keyLabel(primaryKey(prefs, action)) }];
      return binding.keyboard;
    }
    if (binding.action === 'tactics') return [{ label: this.text('Pause → Taktik', 'Pause → Tactics') }];
    if (device === 'gamepad') {
      return BUTTON_ACTIONS.includes(action) && prefs.gamepad[action] !== undefined
        ? [{ label: buttonLabel(buttonFor(prefs, action)) }] : binding.gamepad;
    }
    if (binding.action === 'move') return [{ label: this.text('Stick', 'Stick') }];
    if (binding.action === 'keeper-hand') {
      const { shoot, jockey } = KEEPER_LABELS.goal;
      return [{ label: this.text(shoot!.de, shoot!.en), tone: 'red' }, { label: this.text(jockey!.de, jockey!.en), tone: 'blue' }];
    }
    if (this.layout().gestures) return this.gestureGlyphs(action);
    const button = TOUCH_BUTTONS.flatMap(group => group.actions).find(candidate => candidate.action === action);
    return button ? [{ label: this.text(button.label.de, button.label.en), tone: button.tone }] : [];
  }

  protected description(binding: ControlBinding): string {
    const touch = this.help.device() === 'touch' ? binding.touch : undefined;
    const own = this.layout().gestures ? touch?.gestures : touch?.buttons;
    const text = own ?? binding.description;
    return this.text(text.de, text.en);
  }

  /** The button itself, or the buttons whose swipes trigger the action. */
  private gestureGlyphs(action: ButtonAction): readonly ControlGlyph[] {
    const pad = TOUCH_PADS.find((candidate) => candidate.action === action);
    if (pad) {
      const labels = action === 'jockey' && pad.offBall ? [pad.offBall, pad.label] : [pad.label];
      return labels.map((label) => ({ label: this.text(label.de, label.en), tone: pad.tone }));
    }
    return TOUCH_SWIPES.filter((swipe) => swipe.actions[0] === action).map((swipe) => {
      const from = TOUCH_PADS.find((candidate) => candidate.action === swipe.on)!;
      const arrow = { up: '↑', left: '←', right: '→' }[swipeSide(swipe.direction, this.layout().leftHanded)];
      return { label: `${this.text(from.label.de, from.label.en)} ${arrow}`, tone: from.tone };
    });
  }

  protected dismiss(event: Event): void {
    if (!this.dialog()?.nativeElement.open || !this.help.visible()) return;
    event.preventDefault();
    event.stopPropagation();
    this.close();
  }

  protected close(): void {
    this.help.close(true);
  }

  protected backdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.close();
  }

  protected text(de: string, en: string): string { return this.i18n.pick(de, en); }
}
