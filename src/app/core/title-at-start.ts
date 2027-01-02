import { Location } from '@angular/common';
import { Injector, inject } from '@angular/core';
import { GameStateService } from './services/game-state.service';
import { HudPrefsService } from './services/hud-prefs.service';
import { PersistentStore } from './storage/persistent-store';

/** Only a fresh start leads to the title. A reload, a step back and a link to one page stay where they were. */
export function opensWithTitle(path: string, arrival: string | undefined, hasGame: boolean, titleFirst: boolean): boolean {
  return hasGame && titleFirst && (path === '' || path === '/') && arrival !== 'reload' && arrival !== 'back_forward';
}

/** Reads the saves, and turns the way to the dashboard into the way to the title before anything is drawn. */
export async function prepareStart(): Promise<void> {
  const store = inject(PersistentStore), location = inject(Location), injector = inject(Injector);
  await store.ready();
  const arrival = (performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
  if (opensWithTitle(location.path(), arrival, injector.get(GameStateService).hasStoredSave(), injector.get(HudPrefsService).prefs().titleFirst)) location.replaceState('/menu');
}
