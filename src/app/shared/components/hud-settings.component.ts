import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MinimapPlace, TEXT_SCALES } from '../../core/hud-prefs';
import { GameStateService } from '../../core/services/game-state.service';
import { HudPrefsService } from '../../core/services/hud-prefs.service';
import { I18nService } from '../../core/services/i18n.service';

/** Display and accessibility choices of this device, for the settings page and (`compact`) the pause menu. */
@Component({
  selector: 'app-hud-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.compact]': 'compact()' },
  styleUrl: './hud-settings.component.scss',
  template: `
    <div class="options">
      <div class="option">
        <span class="name">{{ i18n.pick('Größe der Spielanzeige', 'Size of the match display') }}</span>
        <div class="size">
          <button type="button" [disabled]="percent() === 80" (click)="setPercent(percent() - 5)" [attr.aria-label]="i18n.pick('Anzeige kleiner', 'Smaller display')">−</button>
          <input type="range" min="80" max="140" step="5" [value]="percent()" (input)="setPercent(+$any($event.target).value)"
            [attr.aria-label]="i18n.pick('Größe der Spielanzeige', 'Size of the match display')" [attr.aria-valuetext]="percent() + ' %'" />
          <button type="button" [disabled]="percent() === 140" (click)="setPercent(percent() + 5)" [attr.aria-label]="i18n.pick('Anzeige größer', 'Larger display')">+</button>
          <output>{{ percent() }} %</output>
        </div>
      </div>

      <div class="option map">
        <span class="name">{{ i18n.pick('Platz der Minikarte', 'Minimap position') }}</span>
        <div class="places" role="group" [attr.aria-label]="i18n.pick('Platz der Minikarte', 'Minimap position')" (keydown)="moveInGroup($event)">
          <div class="screen">
            @for (corner of corners; track corner.value) {
              <button type="button" [class]="corner.value" [attr.aria-pressed]="hud.prefs().minimap === corner.value"
                [attr.aria-label]="i18n.pick(corner.de, corner.en)" [title]="i18n.pick(corner.de, corner.en)" (click)="hud.update({ minimap: corner.value })"><i></i></button>
            }
          </div>
          <div class="seg">
            <button type="button" [attr.aria-pressed]="hud.prefs().minimap === null" (click)="hud.update({ minimap: null })">{{ i18n.pick('Automatisch', 'Automatic') }}</button>
            <button type="button" [attr.aria-pressed]="hud.prefs().minimap === 'off'" (click)="hud.update({ minimap: 'off' })">{{ i18n.pick('Aus', 'Off') }}</button>
          </div>
        </div>
      </div>

      <div class="option">
        <span class="name">{{ i18n.pick('Teamfarben', 'Team colours') }}</span>
        <div class="seg" role="group" [attr.aria-label]="i18n.pick('Teamfarben', 'Team colours')" (keydown)="moveInGroup($event)">
          <button type="button" [attr.aria-pressed]="!hud.prefs().safeColors" (click)="hud.update({ safeColors: false })">{{ i18n.pick('Wie die Trikots', 'As the shirts') }}</button>
          <button type="button" [attr.aria-pressed]="hud.prefs().safeColors" (click)="hud.update({ safeColors: true })">{{ i18n.pick('Blau und Orange', 'Blue and orange') }}</button>
        </div>
      </div>

      <div class="option">
        <span class="name">{{ i18n.pick('Textgröße der Menüs', 'Text size of menus') }}</span>
        <div class="seg" role="group" [attr.aria-label]="i18n.pick('Textgröße der Menüs', 'Text size of menus')" (keydown)="moveInGroup($event)">
          @for (size of textScales; track size.value) {
            <button type="button" [attr.aria-pressed]="hud.prefs().textScale === size.value" (click)="hud.update({ textScale: size.value })">{{ size.label }}</button>
          }
        </div>
      </div>

      @for (item of switches; track item.key) {
        <button type="button" class="switch" [attr.aria-pressed]="isOn(item.key)" (click)="toggle(item.key)">
          <span class="name">{{ i18n.pick(item.de, item.en) }}</span>
          <span class="state" aria-hidden="true">{{ isOn(item.key) ? i18n.pick('An', 'On') : i18n.pick('Aus', 'Off') }}</span>
        </button>
      }
      <button type="button" class="btn btn--ghost btn--sm reset" (click)="reset()">{{ i18n.pick('Anzeige zurücksetzen', 'Reset display') }}</button>
    </div>
  `,
})
export class HudSettingsComponent {
  readonly compact = input(false);
  protected readonly hud = inject(HudPrefsService);
  protected readonly i18n = inject(I18nService);
  private readonly gs = inject(GameStateService);

  protected readonly textScales = TEXT_SCALES.map((value) => ({ value, label: `${Math.round(value * 100)} %` }));
  protected readonly percent = computed(() => Math.round(this.hud.prefs().scale * 100));
  protected readonly corners: { value: MinimapPlace; de: string; en: string }[] = [
    { value: 'top-left', de: 'Oben links', en: 'Top left' },
    { value: 'top-right', de: 'Oben rechts', en: 'Top right' },
    { value: 'bottom-left', de: 'Unten links', en: 'Bottom left' },
    { value: 'bottom-right', de: 'Unten rechts', en: 'Bottom right' },
  ];
  protected readonly switches = [
    { key: 'hints', de: 'Tastenhinweise', en: 'Key hints' },
    { key: 'passTarget', de: 'Passempfänger anzeigen', en: 'Show pass receiver' },
    { key: 'shotCone', de: 'Schussstreuung anzeigen', en: 'Show shot scatter' },
    { key: 'switchMarks', de: 'Wechselziele anzeigen', en: 'Show switch targets' },
    { key: 'highContrast', de: 'Hoher Kontrast', en: 'High contrast' },
    { key: 'reducedMotion', de: 'Weniger Bewegung', en: 'Reduced motion' },
    { key: 'vibration', de: 'Vibration', en: 'Vibration' },
  ] as const;

  /** A career that already asked for calm pictures counts as switched on. */
  protected isOn(key: (typeof this.switches)[number]['key']): boolean {
    return this.hud.prefs()[key] || (key === 'reducedMotion' && !!this.gs.game()?.settings.reducedMotion);
  }

  protected toggle(key: (typeof this.switches)[number]['key']): void {
    const on = !this.isOn(key);
    this.hud.update({ [key]: on });
    if (key === 'reducedMotion' && !on) this.clearCareerMotion();
  }

  protected setPercent(value: number): void {
    this.hud.update({ scale: value / 100 });
  }

  protected reset(): void {
    this.hud.reset();
    this.clearCareerMotion();
  }

  /** Left and right move inside a row of choices; up and down stay free for the menu around it. */
  protected moveInGroup(event: KeyboardEvent): void {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const buttons = [...(event.currentTarget as HTMLElement).querySelectorAll('button')];
    const index = buttons.indexOf(event.target as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    event.stopPropagation();
    buttons[(index + step + buttons.length) % buttons.length].focus();
  }

  private clearCareerMotion(): void {
    if (this.gs.game()?.settings.reducedMotion) this.gs.patchSettings((settings) => (settings.reducedMotion = false));
  }
}
