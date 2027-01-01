import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { filter } from 'rxjs';
import { GameStateService } from '../../core/services/game-state.service';
import { I18nService } from '../../core/services/i18n.service';
import { PersistentStore } from '../../core/storage/persistent-store';
import { KitTape } from '../kit/band';
import { KitChalk } from '../kit/thing';

/** Routes where an update prompt would interrupt a running match. */
const MATCH_ROUTE = /^\/(?:match|play)(?:[/?#]|$)/;

/**
 * App-wide notices: failed saves, a new version waiting to be loaded, and offline play.
 * A failed save is always shown – the game never loses progress silently.
 */
@Component({
  selector: 'app-system-notices',
  imports: [KitChalk, KitTape],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="notices" aria-live="polite">
      @if (store.issue(); as issue) {
        <div class="notice danger" role="alert">
          <strong>{{ issue.reason === 'quota' ? text('Speicher voll', 'Storage full') : text('Speichern fehlgeschlagen', 'Save failed') }}</strong>
          <span>{{ issue.reason === 'quota'
            ? text('Der Browser hat keinen Platz mehr. Dein Fortschritt dieser Sitzung ist noch da, aber nicht gesichert. Exportiere die Karriere als Datei.', 'The browser is out of space. This session’s progress is still here but not stored. Export your career to a file.')
            : text('Der Spielstand konnte nicht geschrieben werden. Dein Fortschritt dieser Sitzung ist noch da, aber nicht gesichert.', 'The save could not be written. This session’s progress is still here but not stored.') }}</span>
          <div class="actions">
            @if (gs.hasGame()) {
              <button type="button" appTape="small" (click)="retry()"><span>{{ text('Erneut', 'Retry') }}</span></button>
              <button type="button" appTape="small" (click)="gs.exportSave()"><span>{{ text('Exportieren', 'Export') }}</span></button>
            }
            <button type="button" appChalk (click)="store.dismissIssue()"><span>{{ text('Schließen', 'Dismiss') }}</span></button>
          </div>
        </div>
      }
      @if (store.externalChange()) {
        <div class="notice danger" role="alert">
          <strong>{{ text('Anderer Tab', 'Another tab') }}</strong>
          <span>{{ text('Der Spielstand wurde in einem anderen Tab geändert. Speichert dieser Tab weiter, überschreibt er den anderen. Lade neu, um den neuesten Stand zu holen.', 'The save was changed in another tab. If this tab keeps saving it overwrites the other one. Reload to get the latest state.') }}</span>
          <div class="actions">
            <button type="button" appTape="small" (click)="reload()"><span>{{ text('Neu laden', 'Reload') }}</span></button>
            <button type="button" appChalk (click)="store.externalChange.set(false)"><span>{{ text('Diesen Tab behalten', 'Keep this tab') }}</span></button>
          </div>
        </div>
      }
      @if (showUpdate()) {
        <div class="notice info" role="status">
          <strong>{{ text('Neue Version', 'New version') }}</strong>
          <span>{{ text('Ein Update ist geladen. Dein Spielstand bleibt erhalten.', 'An update is ready. Your saves stay as they are.') }}</span>
          <div class="actions">
            <button type="button" appTape="small" (click)="reload()"><span>{{ text('Neu laden', 'Reload') }}</span></button>
            <button type="button" appChalk (click)="updateDismissed.set(true)"><span>{{ text('Später', 'Later') }}</span></button>
          </div>
        </div>
      }
      @if (offline() && !inMatch()) {
        <div class="notice offline" role="status"><strong>{{ text('Offline', 'Offline') }}</strong><span>{{ text('Du spielst offline. Alles wird auf diesem Gerät gespeichert.', 'You are playing offline. Everything is stored on this device.') }}</span></div>
      }
    </div>
  `,
  styleUrl: './system-notices.component.scss',
})
export class SystemNoticesComponent {
  protected readonly store = inject(PersistentStore);
  protected readonly gs = inject(GameStateService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly updates = inject(SwUpdate);
  private readonly url = signal(this.router.url);
  protected readonly inMatch = computed(() => MATCH_ROUTE.test(this.url()));
  protected readonly updateReady = signal(false);
  protected readonly updateDismissed = signal(false);
  protected readonly offline = signal(typeof navigator !== 'undefined' && navigator.onLine === false);
  /** The update notice waits until the player has left the match. */
  protected readonly showUpdate = computed(() => this.updateReady() && !this.updateDismissed() && !this.inMatch());

  constructor() {
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe((event) => this.url.set((event as NavigationEnd).urlAfterRedirects));
    if (this.updates.isEnabled) {
      this.updates.versionUpdates.pipe(filter((event) => event.type === 'VERSION_READY'), takeUntilDestroyed())
        .subscribe(() => this.updateReady.set(true));
      // A broken cache cannot recover by itself; reloading fetches a fresh copy.
      this.updates.unrecoverable.pipe(takeUntilDestroyed()).subscribe(() => this.updateReady.set(true));
    }
    const online = () => this.offline.set(false);
    const offline = () => this.offline.set(true);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    });
  }

  protected text(de: string, en: string): string { return this.i18n.pick(de, en); }

  protected async retry(): Promise<void> {
    await this.gs.saveNow();
  }

  protected async reload(): Promise<void> {
    await this.gs.flushSave();
    await this.store.flush();
    document.location.reload();
  }
}
