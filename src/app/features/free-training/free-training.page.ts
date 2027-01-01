import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { buttonLabel, repeatButtonFor } from '../../core/controls/control-prefs';
import { drillState } from '../../core/football/drill-link';
import { SITUATIONS, TRAINING_SITUATIONS, TrainingSettings, TrainingSituation, loadTraining, saveTraining, trainingPlayers, trainingRequest, trainingSetup } from '../../core/football/training';
import { ControlPrefsService } from '../../core/services/control-prefs.service';
import { ExhibitionService } from '../../core/services/exhibition.service';
import { GameStateService } from '../../core/services/game-state.service';
import { I18nService } from '../../core/services/i18n.service';
import { PersistentStore } from '../../core/storage/persistent-store';
import { IconComponent } from '../../shared/components/icon.component';
import type { IconName } from '../../shared/icons';
import { TrainingBoardComponent } from './training-board.component';

const ICONS: Record<TrainingSituation, IconName> = { open: 'pitch', oneOnOne: 'duel', finishing: 'shot', cross: 'cross', corner: 'corner', freeKick: 'wall', penalty: 'penalty' };

/** Free training: one situation, set up the way the player wants it and repeated as often as he likes. The choice is remembered on this device. */
@Component({
  selector: 'app-free-training',
  imports: [RouterLink, IconComponent, TrainingBoardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './free-training.page.html',
  styleUrl: './free-training.page.scss',
})
export class FreeTrainingPage {
  private readonly exhibitions = inject(ExhibitionService);
  private readonly router = inject(Router);
  private readonly store = inject(PersistentStore);
  private readonly controls = inject(ControlPrefsService);
  protected readonly gs = inject(GameStateService);
  protected readonly i18n = inject(I18nService);

  protected readonly situations = TRAINING_SITUATIONS.map((id) => ({ id, icon: ICONS[id], ...SITUATIONS[id] }));
  protected readonly settings = signal(loadTraining(this.store));
  protected readonly situation = computed(() => SITUATIONS[this.settings().situation]);
  protected readonly players = computed(() => this.settings().players[this.settings().situation]);
  protected readonly setup = computed(() => trainingSetup(this.settings(), 0));
  protected readonly line = computed(() => {
    const { own, opponents } = this.players();
    return `${own} ${this.i18n.pick('gegen', 'against')} ${opponents}${this.settings().keeper ? this.i18n.pick(' mit Torwart', ' with a keeper') : ''}`;
  });
  protected readonly counters = [
    { key: 'own', de: 'Eigene Feldspieler', en: 'Your outfield players', lessDe: 'Einer weniger bei dir', lessEn: 'One fewer for you', moreDe: 'Einer mehr bei dir', moreEn: 'One more for you' },
    { key: 'opponents', de: 'Gegner', en: 'Opponents', lessDe: 'Ein Gegner weniger', lessEn: 'One opponent fewer', moreDe: 'Ein Gegner mehr', moreEn: 'One opponent more' },
  ] as const;
  protected readonly levels = [{ key: 'easy', de: 'Leicht', en: 'Easy' }, { key: 'normal', de: 'Normal', en: 'Normal' }, { key: 'hard', de: 'Schwer', en: 'Hard' }] as const;
  /** The ways to start a try again. The controller has none if the player uses its button for something else. */
  protected readonly repeatWays = computed(() => {
    const button = repeatButtonFor(this.controls.prefs()), pad = button === null ? '' : buttonLabel(button);
    return this.i18n.pick(`Jederzeit von vorn: Rücktaste${pad && `, Steuerkreuz ${pad}`} oder der Knopf im Spiel.`, `Start again at any time: Backspace${pad && `, D-pad ${pad}`} or the button on screen.`);
  });

  private changed(key: 'own' | 'opponents', step: 1 | -1) {
    const { situation, players } = this.settings();
    return trainingPlayers(situation, { ...players[situation], [key]: players[situation][key] + step });
  }

  protected possible(key: 'own' | 'opponents', step: 1 | -1): boolean {
    return this.changed(key, step)[key] !== this.players()[key];
  }

  protected update(change: Partial<TrainingSettings>): void {
    this.settings.update((current) => ({ ...current, ...change }));
    saveTraining(this.store, this.settings());
  }

  protected count(key: 'own' | 'opponents', step: 1 | -1): void {
    const { situation, players } = this.settings();
    this.update({ players: { ...players, [situation]: this.changed(key, step) } });
  }

  protected start(): void {
    const request = trainingRequest(this.settings(), (Math.random() * 0xffffffff) >>> 0);
    this.exhibitions.start(request);
    void this.router.navigateByUrl('/play', { state: drillState(request) });
  }
}
