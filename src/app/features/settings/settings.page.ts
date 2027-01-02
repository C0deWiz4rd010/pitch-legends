import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { GameStateService } from '../../core/services/game-state.service';
import { SaveService } from '../../core/services/save.service';
import { tacticLabel } from '../../shared/tactic-labels';
import { GameSettings } from '../../models/game.model';
import { I18nPipe } from '../../shared/i18n.pipe';
import { I18nService } from '../../core/services/i18n.service';
import { RpgService } from '../../core/services/rpg.service';
import { AudioService } from '../../core/services/audio.service';
import { GraphicsPrefsService } from '../../core/services/graphics-prefs.service';
import { CAMERA_VIEWS, CAMERA_ZOOMS } from '../../core/hud-prefs';
import { HudPrefsService } from '../../core/services/hud-prefs.service';
import { FrameCap, GraphicsQualityPref } from '../../core/graphics-prefs';
import { APP_VERSION } from '../../core/version';
import { HudSettingsComponent } from '../../shared/components/hud-settings.component';
import { KitPick } from '../../shared/kit/thing';
import { ManagerPortraitComponent } from '../../shared/components/manager-portrait.component';

@Component({
  selector: 'app-settings',
  imports: [I18nPipe, HudSettingsComponent, KitPick, ManagerPortraitComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.scss',
})
export class SettingsPage {
  protected readonly gs = inject(GameStateService);
  private readonly saves = inject(SaveService);
  private readonly router = inject(Router);
  protected readonly i18n = inject(I18nService);
  private readonly rpg = inject(RpgService);
  protected readonly audio = inject(AudioService);
  protected readonly graphics = inject(GraphicsPrefsService);
  protected readonly hud = inject(HudPrefsService);

  protected readonly message = signal('');
  protected readonly confirmNew = signal(false);
  protected readonly version = APP_VERSION;

  protected readonly locales = ['de', 'en'] as const;
  protected readonly difficulties: GameSettings['difficulty'][] = ['easy', 'normal', 'hard'];
  protected readonly cameraViews = CAMERA_VIEWS;
  protected readonly cameraZooms = CAMERA_ZOOMS;
  protected readonly graphicsLevels: { value: GraphicsQualityPref; de: string; en: string }[] = [
    { value: 'auto', de: 'Auto', en: 'Auto' }, { value: 'high', de: 'Hoch', en: 'High' }, { value: 'balanced', de: 'Mittel', en: 'Medium' }, { value: 'low', de: 'Niedrig', en: 'Low' },
  ];
  protected readonly frameCaps: { value: FrameCap; label: string }[] = [{ value: 0, label: 'Auto' }, { value: 30, label: '30' }, { value: 60, label: '60' }];
  protected readonly renderScales = [0.6, 0.8, 1];
  protected readonly durations: GameSettings['matchDuration'][] = [3, 5, 8];
  protected readonly assistPresets: GameSettings['assistPreset'][] = ['assisted', 'balanced', 'manual'];
  protected readonly perkPaths = ['coaching', 'tactics', 'scouting', 'leadership', 'negotiation', 'youthDevelopment'] as const;

  protected setGraphicsLevel(value: GraphicsQualityPref): void { this.graphics.update({ quality: value }); }
  protected setFrameCap(value: FrameCap): void { this.graphics.update({ frameCap: value }); }
  protected setRenderScale(value: number): void { this.graphics.update({ renderScale: value }); }

  protected setDifficulty(d: GameSettings['difficulty']): void {
    this.gs.patchSettings((settings) => (settings.difficulty = d));
  }
  protected setTeammateAi(d: GameSettings['difficulty']): void {
    this.gs.patchSettings((settings) => (settings.teammateAi = d));
  }
  protected toggleSound(): void {
    this.gs.patchSettings((settings) => (settings.soundEnabled = !settings.soundEnabled));
    this.audio.click();
  }

  protected setLocale(locale: GameSettings['locale']): void {
    this.i18n.setLocale(locale);
  }

  protected setDuration(duration: GameSettings['matchDuration']): void {
    this.gs.patchSettings((settings) => (settings.matchDuration = duration));
  }

  protected setAssistPreset(preset: GameSettings['assistPreset']): void {
    this.gs.patchSettings((settings) => (settings.assistPreset = preset));
  }

  protected setAuras(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    const auras = value === 'subtle' || value === 'off' ? value : 'on';
    this.gs.patchSettings((settings) => (settings.auras = auras));
  }

  protected toggleCameraShake(): void {
    this.gs.patchSettings((settings) => (settings.cameraShake = !settings.cameraShake));
  }

  protected setVolume(kind: 'musicVolume' | 'sfxVolume' | 'crowdVolume', event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.audio.setVolume(kind, value);
    if (kind === 'sfxVolume') this.audio.click();
  }

  protected unlockPerk(path: (typeof this.perkPaths)[number]): void {
    let unlocked = false;
    this.gs.mutate((draft) => (unlocked = this.rpg.unlockManagerPerk(draft.manager, path)));
    this.message.set(this.i18n.t(unlocked ? 'settings.perkUnlocked' : 'settings.noSkillPoint'));
  }
  protected toggleAutosave(): void {
    this.gs.patchSettings((settings) => (settings.autoSave = !settings.autoSave));
  }

  protected async saveNow(): Promise<void> {
    const result = await this.gs.saveNow();
    this.message.set(result.ok ? this.i18n.t('settings.saved') : this.i18n.pick('Speichern fehlgeschlagen – bitte exportieren.', 'Saving failed – please export.'));
  }

  protected exportSave(): void {
    this.gs.exportSave();
    this.message.set(this.i18n.t('settings.exported'));
  }

  protected onImport(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const state = this.saves.parseImport(String(reader.result));
        this.gs.importState(state);
        this.message.set(this.i18n.t('settings.imported'));
      } catch {
        this.message.set(this.i18n.t('settings.importError'));
      }
    };
    reader.readAsText(file);
  }

  protected label(value: string | undefined | null): string {
    return tacticLabel(value, this.i18n.locale());
  }

  /** The season change lives in the season review, with awards and the board verdict. */
  protected openSeasonReview(): void {
    this.router.navigateByUrl('/season-review');
  }

  protected newGame(): void {
    if (!this.confirmNew()) {
      this.confirmNew.set(true);
      return;
    }
    this.gs.deleteGame();
    this.router.navigateByUrl('/');
  }
}
