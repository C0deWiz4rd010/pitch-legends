import type { ProfileProgress } from './meta.service';
import { PlayerLook } from '../../models/visual.model';
import { setPlayerAppearance } from '../player-appearance';
import { Injectable, computed, inject, signal } from '@angular/core';
import { GameState } from '../../models/game.model';
import { Team } from '../../models/team.model';
import { Player } from '../../models/player.model';
import { Fixture, StandingRow } from '../../models/league.model';
import { ensureRivalries } from '../career/club-rivals';
import { createNewGame, NewGameOptions } from '../../data/generators';
import { playerName } from '../ratings';
import { LoadResult, SaveService } from './save.service';
import { SaveResult, StoreOperation } from '../storage/persistent-store';
import { prepareTravelEvent } from '../travel-engine';
import { computeStandings } from '../standings';
import { openCupTie } from '../career/cup';
import { allLeagues } from '../career/divisions';

@Injectable({ providedIn: 'root' })
export class GameStateService {
  private readonly saves = inject(SaveService);
  private readonly state = signal<GameState | null>(null);
  private pendingSave: GameState | null = null;
  private readonly pendingProgress: { progress: ProfileProgress; clearCheckpoint?: () => StoreOperation[] }[] = [];
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // The flushed career is mirrored synchronously in case the browser drops the running IndexedDB write.
    if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { void this.flushSave(); this.saves.store.persistPendingSync(); });
  }

  readonly game = this.state.asReadonly();
  /** Set when the stored career could not be read; the start screen offers the backup and an export. */
  readonly loadIssue = signal<Extract<LoadResult, { status: 'corrupt' }> | null>(null);
  readonly hasGame = computed(() => this.state() !== null);

  readonly playerTeam = computed<Team | null>(() => {
    const g = this.state();
    if (!g) return null;
    return g.teams.find((t) => t.id === g.clubId) ?? null;
  });

  readonly squad = computed<Player[]>(() => this.playerTeam()?.players ?? []);
  readonly coins = computed(() => this.playerTeam()?.coins ?? 0);
  readonly currentWeek = computed(() => this.state()?.league.currentWeek ?? 1);
  readonly season = computed(() => this.state()?.league.season ?? 1);
  readonly totalWeeks = computed(() => this.state()?.league.totalWeeks ?? 0);
  readonly news = computed(() => this.state()?.news ?? []);
  readonly trainingSlotsRemaining = computed(() => {
    const training = this.state()?.trainingWeek;
    return training ? Math.max(0, training.maxSlots - training.slotsUsed) : 0;
  });
  readonly manager = computed(() => this.state()?.manager ?? null);

  /** Clubs of the division the player's club plays in. */
  readonly leagueTeams = computed<Team[]>(() => {
    const g = this.state();
    if (!g) return [];
    const ids = new Set(g.league.teamIds);
    return g.teams.filter((team) => ids.has(team.id));
  });

  readonly leagues = computed(() => {
    const g = this.state();
    return g ? allLeagues(g) : [];
  });

  /** Full league standings sorted by points, then goal difference, then goals. */
  readonly standings = computed<StandingRow[]>(() => {
    const g = this.state();
    return g ? computeStandings(this.leagueTeams(), g.league.fixtures) : [];
  });

  /** The cup tie of this week comes before the league fixture. */
  readonly nextFixture = computed<Fixture | null>(() => {
    const g = this.state();
    const team = this.playerTeam();
    if (!g || !team) return null;
    const cupTie = openCupTie(g.cup, team.id, g.league.currentWeek);
    if (cupTie) return cupTie;
    return (
      g.league.fixtures.find(
        (f) => !f.played && (f.homeTeamId === team.id || f.awayTeamId === team.id),
      ) ?? null
    );
  });

  readonly seasonOver = computed(() => {
    const g = this.state();
    if (!g) return false;
    return g.league.fixtures.every((f) => f.played);
  });

  readonly topScorers = computed(() => {
    const g = this.state();
    if (!g) return [];
    return this.leagueTeams()
      .flatMap((t) => t.players.map((p) => ({ player: p, teamName: t.shortName })))
      .filter((e) => e.player.seasonStats.goals > 0)
      .sort((a, b) => b.player.seasonStats.goals - a.player.seasonStats.goals)
      .slice(0, 12);
  });

  // ── Lifecycle ──────────────────────────────────────────────────────────────
  newGame(opts: NewGameOptions): void {
    const g = createNewGame(opts);
    this.discardPendingSave();
    prepareTravelEvent(g);
    ensureRivalries(g);
    this.state.set(g);
    this.loadIssue.set(null);
    void this.saves.save(g);
  }

  loadFromStorage(): boolean {
    const result = this.saves.load();
    this.discardPendingSave();
    this.loadIssue.set(result.status === 'corrupt' ? result : null);
    if (result.status !== 'ok') return false;
    prepareTravelEvent(result.state);
    this.state.set(result.state);
    return true;
  }

  /** Replaces a damaged career with the backup from the last session start. */
  restoreBackup(): boolean {
    const result = this.saves.restoreBackup();
    if (result.status !== 'ok') return false;
    this.discardPendingSave();
    this.loadIssue.set(null);
    prepareTravelEvent(result.state);
    this.state.set(result.state);
    return true;
  }

  importState(g: GameState): void {
    this.discardPendingSave();
    this.state.set(g);
    this.loadIssue.set(null);
    void this.saves.save(g);
  }

  deleteGame(): void {
    this.discardPendingSave();
    void this.saves.clear();
    this.loadIssue.set(null);
    this.state.set(null);
  }

  exportSave(): void {
    const g = this.state();
    if (g) this.saves.exportToFile(g);
  }

  hasStoredSave(): boolean {
    return this.saves.hasSave();
  }

  hasLegacySave(): boolean {
    return this.saves.hasLegacySave();
  }

  /**
   * Apply a mutation to a cloned copy of state and persist it. All game logic
   * goes through here so persistence & change-detection stay consistent.
   */
  mutate(fn: (draft: GameState) => void): void {
    const current = this.state();
    if (!current) return;
    const draft = structuredClone(current) as GameState;
    fn(draft);
    draft.updatedAt = Date.now();
    this.state.set(draft);
    if (draft.settings.autoSave) this.scheduleSave(draft);
  }

  setAppearance(playerId: string, look: PlayerLook | null): void {
    const game = this.state();
    if (!game || (!this.squad().some(player => player.id === playerId) &&
        !game.academy?.prospects.some(player => player.id === playerId))) return;
    this.mutate(draft => {
      const club = draft.teams.find(team => team.id === draft.clubId);
      const player = club?.players.find(entry => entry.id === playerId) ??
        draft.academy?.prospects.find(entry => entry.id === playerId);
      if (player) setPlayerAppearance(player, look);
    });
  }

  /**
   * Changes only the settings: a toggle or a slider must not copy the whole world (hundreds of players)
   * the way `mutate` does. Everything else in the state is shared with the previous version, untouched.
   */
  patchSettings(fn: (settings: GameState['settings']) => void): void {
    const current = this.state();
    if (!current) return;
    const settings = structuredClone(current.settings);
    fn(settings);
    const next: GameState = { ...current, settings, updatedAt: Date.now() };
    this.state.set(next);
    if (next.settings.autoSave) this.scheduleSave(next);
    else this.cancelPendingAutosave();
  }

  /** Bursts of mutations (season simulation, bulk edits) serialise the career once. */
  private scheduleSave(state: GameState): void {
    this.pendingSave = state;
    if (this.saveTimer === null) this.saveTimer = setTimeout(() => this.flushSave(), 150);
  }

  private cancelPendingAutosave(): GameState | null {
    if (this.saveTimer !== null) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    const scheduled = this.pendingSave;
    this.pendingSave = null;
    return scheduled;
  }

  private discardPendingSave(): void {
    this.cancelPendingAutosave();
    this.pendingProgress.length = 0;
  }

  /** Profile rewards follow the career snapshot, including when the player saves manually. */
  queueProgress(progress: ProfileProgress, clearCheckpoint?: () => StoreOperation[]): void {
    this.pendingProgress.push({ progress, clearCheckpoint });
  }

  /** Persists a pending autosave immediately. */
  flushSave(): Promise<SaveResult> {
    return this.persistWith([]);
  }

  /**
   * Writes the pending career together with other values in one transaction – used to store a finished match
   * and drop its checkpoint at once, so a crash can never leave both or neither behind.
   */
  persistWith(operations: StoreOperation[]): Promise<SaveResult> {
    const state = this.cancelPendingAutosave();
    return state ? this.saveCareer(state, operations) : this.saves.persistTogether(operations);
  }

  private saveCareer(state: GameState, operations: StoreOperation[] = []): Promise<SaveResult> {
    const pending = this.pendingProgress.splice(0);
    const checkpoints = pending.flatMap(({ clearCheckpoint }) => clearCheckpoint?.() ?? []);
    return this.saves.save(state, [...operations, ...checkpoints], pending.map(({ progress }) => progress));
  }

  /** Saves the current career right now, whatever the autosave setting says. */
  saveNow(): Promise<SaveResult> {
    this.cancelPendingAutosave();
    const state = this.state();
    return state ? this.saveCareer(state) : Promise.resolve({ ok: true });
  }

  /** Convenience lookup helpers. */
  teamById(id: string): Team | undefined {
    return this.state()?.teams.find((t) => t.id === id);
  }

  managerForTeam(teamId: string) {
    const game = this.state();
    if (!game) return undefined;
    return teamId === game.clubId ? game.manager : game.managers.find((manager) => manager.clubId === teamId);
  }

  cityForTeam(teamId: string) {
    return this.state()?.world.cities.find((city) => city.teamId === teamId);
  }

  playerLabel(id: string | null): string {
    if (!id) return '—';
    const p = this.state()
      ?.teams.flatMap((t) => t.players)
      .find((pl) => pl.id === id);
    return p ? playerName(p) : '—';
  }
}
