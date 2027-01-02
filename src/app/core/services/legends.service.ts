import { PlayerLook } from '../../models/visual.model';
import { setPlayerAppearance } from '../player-appearance';
import { TIER_RARITY } from '../legends/cards';
import { recastPlayers } from '../player-casting';
import { dnaForRarity } from '../rpg/player-dna';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { LegendsCard, LegendsState, PackId } from '../../models/legends.model';
import type { MetaEvent } from '../meta/meta-events';
import { hash32 } from '../visual-identity';
import { playerName } from '../ratings';
import { replaceFemaleNames } from '../career/men-only';
import { generatePersonName, maleNameFor } from '../../data/world-generator';
import { MatchResult } from '../../models/match.model';
import {
  DRAFT_ROUNDS, RivalsOutcome, applyDraftResult, applyRivalsResult, buyPack, claimDraftReward, claimTask, createLegendsState, draftOpponent,
  draftPick, draftTeam, ensureTasks, openPack, ownTeam, PackResult, repairDraftPositions, rivalsOpponent, sellCards, setFormation, setSlot, startDraft,
  submitSbc, suggestSbc, surplusDuplicates, weekKey, sbcList,
} from '../legends/legends-engine';
import { autoBuild, squadView } from '../legends/squad';
import { PersistentStore } from '../storage/persistent-store';
import { ExhibitionService } from './exhibition.service';
import { MetaService } from './meta.service';
import { UpgradeSelection, albumSetsComplete, cardLevelFor, claimAlbumSet, settleCardXp, upgradeCard } from '../legends/progression';

export const LEGENDS_STORAGE_KEY = 'pitch-legends:legends:v1';

export interface LegendsMatchReport {
  mode: 'rivals' | 'draft';
  opponent: string;
  goalsFor: number;
  goalsAgainst: number;
  won: boolean;
  rivals?: RivalsOutcome;
  development?: { name: string; gain: number; minutes: number; level: number; previousLevel: number }[];
}

/** The Legends Team mode: its own save and currency, never connected to the career. */
/** Cards from before DNA existed (or with a changed tier mapping) get the DNA of their tier. Idempotent. */
export function ensureCardDna(state: LegendsState): void {
  for (const card of state.cards) {
    const rarity = TIER_RARITY[card.tier];
    if (card.player.dna?.rarity === rarity && card.player.dna.signatures && card.player.dna.quirks) continue;
    card.player.dna = dnaForRarity(card.player, rarity);
  }
}

/** The same pool slot drawn again gives the same man, so an old card takes the name a new one would bear. */
export function renameFemaleCards(state: LegendsState): void {
  replaceFemaleNames(state, ['clubName'], ({ id, nationality }) => {
    const slot = /^lp-([a-z]+-\d+)/.exec(id)?.[1];
    return slot ? generatePersonName(state.seed, `legends-${slot}`).firstName : maleNameFor(id, nationality);
  });
}

@Injectable({ providedIn: 'root' })
export class LegendsService {
  private readonly exhibitions = inject(ExhibitionService);
  private readonly router = inject(Router);
  private readonly meta = inject(MetaService);
  private readonly store = inject(PersistentStore);
  private readonly stateSignal = signal<LegendsState | null>(this.load());
  readonly state = this.stateSignal.asReadonly();
  readonly hasClub = computed(() => !!this.stateSignal());
  readonly squad = computed(() => { const state = this.stateSignal(); return state ? squadView(state) : null; });
  readonly lastReport = signal<LegendsMatchReport | null>(null);
  readonly storageError = signal(false);

  constructor() {
    const state = this.stateSignal();
    if (!state) return;
    const highest = highestCardLevel(state);
    const meta = this.meta.state().counters;
    const bestDraft = Math.max(this.meta.state().records.draftWins, state.draft?.wins ?? 0);
    if (highest > (meta['cardLevelMax'] ?? 0) || albumSetsComplete(state) > (meta['albumSets'] ?? 0) || bestDraft > (meta['draftRunBest'] ?? 0)) {
      void this.meta.recordTogether([
        collectionEvent(state), { type: 'legends-card-level', level: highest }, { type: 'legends-draft', winsInRun: bestDraft },
      ]);
    }
  }

  private load(): LegendsState | null {
    try {
      const raw = this.store.get(LEGENDS_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as LegendsState;
      if (parsed?.version !== 1 || !Array.isArray(parsed.cards) || !parsed.squad) return null;
      ensureTasks(parsed);
      ensureCardDna(parsed);
      repairDraftPositions(parsed);
      renameFemaleCards(parsed);
      // One by one: two cards of the same man keep the same face.
      for (const { player } of parsed.cards) recastPlayers([player]);
      return parsed;
    } catch {
      return null;
    }
  }

  private persist(state: LegendsState | null, events: readonly MetaEvent[] = [], receipt?: string): void {
    const operations = [{ key: LEGENDS_STORAGE_KEY, value: state ? JSON.stringify(state) : null }];
    void this.meta.recordTogether(events, operations, receipt).then((result) => this.storageError.set(!result.ok));
  }

  retrySave(): void {
    this.persist(this.stateSignal());
  }

  private mutate<T>(fn: (draft: LegendsState, now: number) => T, facts?: (result: T, next: LegendsState) => readonly MetaEvent[], receipt?: string): T | null {
    const current = this.stateSignal();
    if (!current) return null;
    const draft = structuredClone(current);
    const now = Date.now();
    ensureTasks(draft, now);
    const result = fn(draft, now);
    draft.updatedAt = now;
    this.stateSignal.set(draft);
    this.persist(draft, facts?.(result, draft), receipt);
    return result;
  }

  create(clubName: string, seed = Date.now() >>> 0): void {
    const state = createLegendsState(clubName, seed);
    this.lastReport.set(null);
    this.stateSignal.set(state);
    this.persist(state, [collectionEvent(state)]);
  }

  deleteClub(): void {
    this.lastReport.set(null);
    this.stateSignal.set(null);
    this.persist(null);
  }

  refreshTasks(): void { this.mutate(() => undefined); }
  buy(packId: PackId) { return this.mutate((draft) => buyPack(draft, packId)) ?? { ok: false }; }
  open(packId: PackId): PackResult | null {
    return this.mutate((draft) => openPack(draft, packId), (result, draft) =>
      result ? [{ type: 'legends-pack' }, collectionEvent(draft)] : []);
  }
  sell(cardIds: string[]): number { return this.mutate((draft) => sellCards(draft, cardIds)) ?? 0; }
  sellDuplicates(): number { return this.mutate((draft) => sellCards(draft, surplusDuplicates(draft))) ?? 0; }
  /** Takes a card up a tier with spare copies or upgrade tokens. */
  upgrade(cardId: string, selection?: UpgradeSelection) {
    return this.mutate((draft) => upgradeCard(draft, cardId, selection), (result, draft) => result.ok ? [collectionEvent(draft)] : []) ?? { ok: false as const, reason: 'card' as const }; }
  /** Claims the reward of a complete album set. */
  claimAlbum(setId: string) { return this.mutate((draft) => claimAlbumSet(draft, setId), (reward, draft) => reward ? [collectionEvent(draft)] : []); }
  /** The fixed challenges and this week's. */
  challenges() { const state = this.stateSignal(); return state ? sbcList(state) : []; }
  duplicates(): string[] { const state = this.stateSignal(); return state ? surplusDuplicates(state) : []; }
  setAppearance(cardId: string, look: PlayerLook | null): void {
    if (!this.stateSignal()?.cards.some(card => card.id === cardId)) return;
    this.mutate(draft => {
      const card = draft.cards.find(entry => entry.id === cardId);
      if (card) setPlayerAppearance(card.player, look);
    });
  }

  setSlot(slotIndex: number, cardId: string | null) { return this.mutate((draft) => setSlot(draft, slotIndex, cardId)) ?? { ok: false }; }
  setFormation(formationId: string): void { this.mutate((draft) => setFormation(draft, formationId)); }
  autoBuild(): void { this.mutate((draft) => { draft.squad = autoBuild(draft.cards, draft.squad.formationId); }); }
  claimTask(taskId: string): boolean { return this.mutate((draft) => claimTask(draft, taskId)) ?? false; }
  startDraft() { return this.mutate((draft, now) => startDraft(draft, weekKey(new Date(now)))) ?? { ok: false }; }
  draftPick(slotIndex: number, cardId: string): boolean { return this.mutate((draft) => draftPick(draft, slotIndex, cardId)) ?? false; }
  claimDraft() { return this.mutate((draft) => claimDraftReward(draft)); }
  suggestSbc(sbcId: string): string[] | null { const state = this.stateSignal(); return state ? suggestSbc(state, sbcId) : null; }
  submitSbc(sbcId: string, cardIds: string[]) {
    return this.mutate((draft, now) => submitSbc(draft, sbcId, cardIds, now), (result, draft) =>
      result.ok ? [{ type: 'legends-sbc' }, collectionEvent(draft)] : []) ?? { ok: false };
  }

  /** Opens the match page with the Legends squad against the next Rivals opponent. */
  playRivals(): void {
    const state = this.stateSignal();
    if (!state) return;
    const serial = state.rivals.matchSerial;
    const home = ownTeam(state);
    const squad = new Set([...state.squad.slots, ...state.squad.bench]);
    const cards = state.cards.filter((card) => squad.has(card.id));
    const starters = new Set(home.formation.slots.map((slot) => slot.playerId));
    const id = `legends-rivals-${clubKey(state)}-${serial}`;
    const away = rivalsOpponent(state);
    this.exhibitions.start({
      id,
      home, away, controlledTeamId: home.id,
      seed: (state.seed + state.rivals.matchSerial * 7919) >>> 0,
      title: { de: `Division Rivals · Division ${state.rivals.division}`, en: `Division Rivals · Division ${state.rivals.division}` },
      returnUrl: '/legends', returnLabel: { de: 'Legends Team', en: 'Legends Team' },
      onResult: (result) => {
        if (validMatch(result, id, home.id, away.id)) this.finishRivals(result, state, serial, away.name, cards, starters);
      },
    });
    void this.router.navigateByUrl('/play');
  }

  playDraft(): void {
    const state = this.stateSignal();
    const home = state ? draftTeam(state) : null;
    const away = state ? draftOpponent(state) : null;
    if (!state?.draft || !home || !away) return;
    const round = state.draft.round;
    const id = `${state.draft.id}-r${round}`;
    this.exhibitions.start({
      id,
      home, away, controlledTeamId: home.id, knockout: true,
      seed: hash32(`${id}|match`),
      title: { de: `Draft-Turnier · Runde ${round}/4`, en: `Draft tournament · round ${round}/4` },
      returnUrl: this.router.createUrlTree(['/legends'], { queryParams: { tab: 'draft' } }),
      returnLabel: { de: 'Zum Draft', en: 'Back to Draft' },
      onResult: (result) => {
        if (validMatch(result, id, home.id, away.id)) this.finishDraft(result, state, id, away.name);
      },
    });
    void this.router.navigateByUrl('/play');
  }

  private finishRivals(result: MatchResult, source: LegendsState, serial: number, opponent: string, cards: LegendsCard[], starters: Set<string | null>): void {
    const current = this.stateSignal();
    if (!current || clubKey(current) !== clubKey(source) || current.rivals.matchSerial !== serial) return;
    const eligible = result.participation ? cards : cards.filter((card) => starters.has(card.player.id));
    const report = this.mutate((draft, now) => {
      const rivals = applyRivalsResult(draft, result.homeScore, result.awayScore, opponent, now);
      const development = settleCardXp(draft, result, eligible).map(({ card, ...gain }) => ({ ...gain, name: playerName(card.player) }));
      return { rivals, development };
    }, (_, draft) => [
      { type: 'legends-match', mode: 'rivals', goalsFor: result.homeScore, goalsAgainst: result.awayScore, won: result.homeScore > result.awayScore },
      { type: 'legends-division', division: draft.rivals.division },
      { type: 'legends-card-level', level: highestCardLevel(draft) },
    ], `legends:rivals:${clubKey(source)}:${serial}`);
    if (report) this.lastReport.set({ mode: 'rivals', opponent, goalsFor: result.homeScore, goalsAgainst: result.awayScore, won: result.homeScore > result.awayScore, ...report });
  }

  private finishDraft(result: MatchResult, source: LegendsState, id: string, opponent: string): void {
    const current = this.stateSignal();
    const run = current?.draft;
    if (!current || clubKey(current) !== clubKey(source) || !run || `${run.id}-r${run.round}` !== id || run.eliminated) return;
    if (result.homeScore === result.awayScore && !result.shootout) return;
    const won = result.homeScore > result.awayScore || (result.homeScore === result.awayScore && result.shootout?.winner === 'home');
    const settled = this.mutate((draft, now) => applyDraftResult(draft, won, result.homeScore, result.awayScore, opponent, now, id), (applied, draft) => {
      if (!applied) return [];
      const facts: MetaEvent[] = [{ type: 'legends-match', mode: 'draft', goalsFor: result.homeScore, goalsAgainst: result.awayScore, won }];
      if (draft.draft && (draft.draft.eliminated || draft.draft.round > DRAFT_ROUNDS)) facts.push({ type: 'legends-draft', winsInRun: draft.draft.wins });
      return facts;
    }, `legends:${id}`);
    if (settled) this.lastReport.set({ mode: 'draft', opponent, goalsFor: result.homeScore, goalsAgainst: result.awayScore, won });
  }
}

function clubKey(state: LegendsState): string {
  return `${state.seed}-${state.createdAt}`;
}

function highestCardLevel(state: LegendsState): number {
  return Object.values(state.cardXp ?? {}).reduce((best, xp) => Math.max(best, cardLevelFor(xp)), 0);
}

function collectionEvent(state: LegendsState): MetaEvent {
  const distinct = (tier: string) => new Set(state.cards.filter((card) => card.tier === tier).map((card) => card.baseId)).size;
  return { type: 'legends-collection', cards: state.cards.length, gold: distinct('gold'), legends: distinct('legend'), albumSets: albumSetsComplete(state) };
}

function validMatch(result: MatchResult, id: string, home: string, away: string): boolean {
  return result.played && (!result.fixtureId || result.fixtureId === id) && result.homeTeamId === home && result.awayTeamId === away
    && [result.homeScore, result.awayScore].every((score) => Number.isInteger(score) && score >= 0);
}
