import { ChangeDetectionStrategy, Component, ElementRef, OnInit, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { RouterLink, type UrlTree } from '@angular/router';
import { AudioService } from '../../../core/services/audio.service';
import { CAMERA_ZOOMS, CameraView, HudPrefs } from '../../../core/hud-prefs';
import { HudPrefsService } from '../../../core/services/hud-prefs.service';
import { I18nService } from '../../../core/services/i18n.service';
import { Mentality, PressingIntensity, Width } from '../../../models/enums';
import { MatchConfig, MatchEvent } from '../../../models/match.model';
import { Player } from '../../../models/player.model';
import { FocusMeterComponent } from '../../../shared/components/focus-meter.component';
import { HudSettingsComponent } from '../../../shared/components/hud-settings.component';
import { PitchEntry, SubstitutionPanelComponent } from '../../../shared/components/substitution-panel.component';
import { ComparisonRow, MatchComparisonComponent } from './match-comparison.component';
import { MatchTacticsComponent, TacticPreset } from './match-tactics.component';

export type PauseSection = 'tactics' | 'subs' | 'camera' | 'display' | 'sound' | 'stats';
export type SwitchPolicy = NonNullable<MatchConfig['autoSwitch']>;

const SECTIONS: readonly { key: PauseSection; de: string; en: string }[] = [
  { key: 'tactics', de: 'Taktik', en: 'Tactics' },
  { key: 'subs', de: 'Wechsel', en: 'Subs' },
  { key: 'camera', de: 'Kamera', en: 'Camera' },
  { key: 'display', de: 'Anzeige', en: 'Display' },
  { key: 'sound', de: 'Ton', en: 'Sound' },
  { key: 'stats', de: 'Statistik', en: 'Stats' },
];

/** Everything that is not needed while the ball rolls: a rail with the next steps and sections, and one open section. */
@Component({
  selector: 'app-match-pause-menu',
  imports: [RouterLink, FocusMeterComponent, HudSettingsComponent, SubstitutionPanelComponent, MatchComparisonComponent, MatchTacticsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './match-pause-menu.component.html',
  styleUrl: './match-pause-menu.component.scss',
})
export class MatchPauseMenuComponent implements OnInit {
  protected readonly i18n = inject(I18nService);
  protected readonly audio = inject(AudioService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly homeName = input('');
  readonly awayName = input('');
  readonly homeScore = input(0);
  readonly awayScore = input(0);
  readonly minute = input('');
  readonly message = input('');
  /** Section that is open when the menu appears. */
  readonly start = input<PauseSection>('tactics');
  readonly auto = input(false);
  /** A challenge or a lesson: nothing to simulate, to substitute or to give up, the way out is to leave. */
  readonly drill = input(false);
  /** A lesson or free training: the try can be placed again. */
  readonly repeatable = input(false);
  readonly mentality = input<Mentality>();
  readonly pressing = input<PressingIntensity>();
  readonly width = input<Width>();
  readonly counter = input(false);
  readonly onPitch = input<PitchEntry[]>([]);
  readonly bench = input<Player[]>([]);
  readonly subsRemaining = input(0);
  readonly switchPolicy = input<SwitchPolicy>('receivers');
  readonly rows = input<readonly ComparisonRow[]>([]);
  readonly events = input<readonly MatchEvent[]>([]);
  readonly colors = input.required<{ home: string; away: string }>();
  /** Focus meter of the own side, or null without a Mythic player. */
  readonly focus = input<number | null>(null);
  readonly leaveUrl = input<string | UrlTree>('/');
  readonly leaveLabel = input('');

  readonly resume = output<void>();
  readonly repeat = output<void>();
  readonly controls = output<MouseEvent>();
  readonly autoToggle = output<void>();
  readonly simulate = output<void>();
  readonly forfeit = output<void>();
  readonly preset = output<TacticPreset>();
  readonly mentalityChange = output<Mentality>();
  readonly pressingChange = output<PressingIntensity>();
  readonly widthChange = output<Width>();
  readonly counterToggle = output<void>();
  readonly substitute = output<{ outId: string; inId: string }>();
  readonly switchPolicyChange = output<SwitchPolicy>();

  protected readonly section = signal<PauseSection>('tactics');
  private readonly resumeButton = viewChild.required<ElementRef<HTMLButtonElement>>('resumeButton');
  protected readonly latest = computed(() => [...this.events()].reverse().slice(0, 12));
  protected readonly sections = computed(() => SECTIONS.filter((entry) => !this.drill() || (entry.key !== 'tactics' && entry.key !== 'subs')));
  private readonly cameras: readonly { key: CameraView; de: string; en: string; hintDe: string; hintEn: string }[] = [
    { key: 'ARCADE', de: 'Arcade', en: 'Arcade', hintDe: 'Folgt Ball und Spieler, der Standard', hintEn: 'Follows ball and player, the default' },
    { key: 'TV', de: 'TV', en: 'TV', hintDe: 'Mehr Abstand, wie im Fernsehen', hintEn: 'Further away, as on television' },
    { key: 'TAKTIK', de: 'Taktik', en: 'Tactics', hintDe: 'Weit weg, mit Blick auf die Räume', hintEn: 'Far away, with an eye for space' },
    { key: 'SPIELER', de: 'Spieler', en: 'Player', hintDe: 'Folgt dem Spieler, den du steuerst', hintEn: 'Follows the player you control' },
  ];
  protected readonly cameraGroups: readonly { id: string; de: string; en: string; options: readonly { key: string; de: string; en: string; hintDe: string; hintEn: string; patch: Partial<HudPrefs> }[] }[] = [
    { id: 'pause-camera', de: 'Kamera', en: 'Camera', options: this.cameras.map((view) => ({ ...view, patch: { cameraView: view.key } })) },
    { id: 'pause-zoom', de: 'Wie nah', en: 'How close', options: CAMERA_ZOOMS.map((zoom) => ({ ...zoom, patch: { cameraZoom: zoom.key } })) },
  ];
  protected readonly policies: readonly { key: SwitchPolicy; de: string; en: string; hintDe: string; hintEn: string }[] = [
    { key: 'receivers', de: 'Ruhig', en: 'Calm', hintDe: 'Wechselt, wenn dein Team den Ball bekommt oder dein Mann klar überlaufen ist', hintEn: 'Switches when your team gets the ball or your man is clearly beaten' },
    { key: 'assisted', de: 'Automatisch', en: 'Automatic', hintDe: 'Wechselt früher und auch bei freien Bällen zu dem, der zuerst dort ist', hintEn: 'Switches earlier, and at loose balls to whoever gets there first' },
    { key: 'manual', de: 'Von Hand', en: 'Manual', hintDe: 'Wechselt nur auf Tastendruck', hintEn: 'Switches only when you press the key' },
  ];

  protected readonly hud = inject(HudPrefsService);
  protected readonly keeperWays: readonly { byHand: boolean; de: string; en: string; hintDe: string; hintEn: string }[] = [
    { byHand: false, de: 'Automatisch', en: 'Automatic', hintDe: 'Er hält von allein; beim Elfmeter gibst du mit der Richtung die Ecke vor', hintEn: 'He keeps goal on his own; at a penalty your direction picks the corner' },
    { byHand: true, de: 'Von Hand', en: 'By hand', hintDe: 'Du übernimmst ihn, wenn ein Gegner allein vor dem Tor steht, und springst selbst', hintEn: 'You take him over when an opponent is alone in front of goal, and dive yourself' },
  ];

  constructor() {
    afterNextRender(() => this.resumeButton().nativeElement.focus({ preventScroll: true }));
  }

  ngOnInit(): void {
    this.show(this.start());
  }

  /** Opens a section from outside (the tactics key) and moves the focus to its tab. */
  show(section: PauseSection): void {
    this.section.set(this.sections().some((entry) => entry.key === section) ? section : this.sections()[0].key);
    this.host.nativeElement.querySelector<HTMLElement>(`#pause-tab-${this.section()}`)?.focus();
  }

  protected tabKey(event: KeyboardEvent, from: PauseSection): void {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const sections = this.sections(), index = sections.findIndex((entry) => entry.key === from);
    this.show(sections[(index + step + sections.length) % sections.length].key);
  }

  protected percent(value: number): string { return `${Math.round(value * 100)} %`; }

  /** Tab stays inside the menu. */
  protected trap(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const items = [...this.host.nativeElement.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]')]
      .filter((element) => element.offsetParent !== null);
    if (!items.length) return;
    const active = this.host.nativeElement.ownerDocument.activeElement as HTMLElement;
    const last = items.length - 1, index = items.indexOf(active);
    if (event.shiftKey ? index <= 0 : index === last || index < 0) {
      event.preventDefault();
      items[event.shiftKey ? last : 0].focus();
    }
  }
}
