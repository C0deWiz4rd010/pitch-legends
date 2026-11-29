import { Injectable, inject, signal } from '@angular/core';
import { PositionGroup } from '../../models/enums';
import { Player } from '../../models/player.model';
import { PlayerLook } from '../../models/visual.model';
import { normalizePlayerLook, resolvePlayerLook, rollPlayerLook } from '../player-appearance';
import { PersistentStore } from '../storage/persistent-store';

const KEY = 'pitch-legends:player-library:v1';
export const FIGURE_GROUPS: readonly PositionGroup[] = ['GK', 'DEF', 'MID', 'ATT'];

export interface StudioFigure {
  id: string;
  seed: number;
  studioReference?: boolean;
  firstName: string;
  lastName: string;
  group: PositionGroup;
  look: PlayerLook;
}

export function newFigureSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

function cleanName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').slice(0, 28);
}

@Injectable({ providedIn: 'root' })
export class PlayerLibraryService {
  private readonly store = inject(PersistentStore);
  private readonly entries = signal<StudioFigure[]>(this.load());
  readonly figures = this.entries.asReadonly();
  readonly storageError = signal(false);

  save(figure: Omit<StudioFigure, 'id'>, id?: string): StudioFigure {
    let nextId = id;
    if (!nextId) {
      do { nextId = `figure-${newFigureSeed().toString(36)}`; }
      while (this.entries().some(entry => entry.id === nextId));
    }
    const next: StudioFigure = {
      ...figure, id: nextId, firstName: cleanName(figure.firstName), lastName: cleanName(figure.lastName),
      look: normalizePlayerLook(figure.look, rollPlayerLook(figure.seed)),
    };
    this.write([next, ...this.entries().filter(entry => entry.id !== next.id)]);
    return next;
  }

  duplicate(id: string): StudioFigure | undefined {
    const figure = this.entries().find(entry => entry.id === id);
    return figure ? this.save(figure) : undefined;
  }

  savePlayerLook(player: Player): StudioFigure {
    const figure = {
      seed: player.visuals.seed >>> 0, group: player.positionGroup,
      firstName: cleanName(player.firstName), lastName: cleanName(player.lastName),
      look: resolvePlayerLook(player.visuals, player.appearanceOverride, player.equipment?.look),
    };
    const key = JSON.stringify(figure.look);
    return this.entries().find(entry => entry.seed === figure.seed && entry.group === figure.group &&
      entry.firstName === figure.firstName && entry.lastName === figure.lastName && JSON.stringify(entry.look) === key) ?? this.save(figure);
  }

  remove(id: string): void {
    this.write(this.entries().filter(entry => entry.id !== id));
  }

  private write(figures: StudioFigure[]): void {
    this.entries.set(figures);
    void this.store.set(KEY, JSON.stringify(figures)).then(result => this.storageError.set(!result.ok));
  }

  private load(): StudioFigure[] {
    try {
      const raw: unknown = JSON.parse(this.store.get(KEY) ?? 'null');
      if (!Array.isArray(raw)) return [];
      const seen = new Set<string>();
      const figures: StudioFigure[] = [];
      for (const entry of raw) {
        if (!entry || typeof entry.id !== 'string' || seen.has(entry.id) || !Number.isInteger(entry.seed) ||
            entry.seed < 0 || entry.seed >= 2 ** 32 || !FIGURE_GROUPS.includes(entry.group) ||
            typeof entry.firstName !== 'string' || typeof entry.lastName !== 'string') continue;
        seen.add(entry.id);
        figures.push({ id: entry.id, seed: entry.seed, group: entry.group,
          firstName: cleanName(entry.firstName), lastName: cleanName(entry.lastName),
          studioReference: entry.studioReference === true && entry.seed < 128,
          look: normalizePlayerLook(entry.look, rollPlayerLook(entry.seed)) });
      }
      return figures;
    } catch {
      return [];
    }
  }
}
