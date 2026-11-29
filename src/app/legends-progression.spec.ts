import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { createCard, PACKS, packTiers, quickSellValue } from './core/legends/cards';
import {
  applyDraftResult,
  applyRivalsResult,
  createLegendsState,
  claimDraftReward,
  draftPick,
  draftRounds,
  ensureTasks,
  ownTeam,
  sellCards,
  startDraft,
  weekKey,
} from './core/legends/legends-engine';
import {
  albumProgress,
  cardDevelopment,
  claimAlbumSet,
  previewUpgrade,
  settleCardXp,
  upgradeCard,
} from './core/legends/progression';
import { ExhibitionRequest, ExhibitionService } from './core/services/exhibition.service';
import { LEGENDS_STORAGE_KEY, LegendsService } from './core/services/legends.service';
import { META_STORAGE_KEY, MetaService } from './core/services/meta.service';
import { INDEXED_DB, PersistentStore } from './core/storage/persistent-store';
import type { LegendsState, PackId } from './models/legends.model';
import { emptyMatchRoleActions, emptyTeamMatchStats, MatchResult } from './models/match.model';
import { emptyMeta } from './models/meta.model';

function fixture(request: ExhibitionRequest): MatchResult {
  return {
    id: request.id + '-result',
    fixtureId: request.id,
    week: 0,
    homeTeamId: request.home.id,
    awayTeamId: request.away.id,
    homeTeamName: request.home.name,
    awayTeamName: request.away.name,
    homeScore: 2,
    awayScore: 0,
    played: true,
    homeStats: emptyTeamMatchStats(),
    awayStats: emptyTeamMatchStats(),
    events: [],
    keyframes: [],
    ratings: {},
    contributions: {},
    manOfTheMatchId: null,
  };
}

describe('Legends progression', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('shares experience once per base identity and matches the boost to the role', () => {
    const state = createLegendsState('Progress XI', 3101);
    const [keeper, other] = state.cards;
    const same = { ...structuredClone(keeper), id: 'copy' };
    const match = {
      homeScore: 0,
      awayScore: 0,
      contributions: {},
      participation: {
        [keeper.player.id]: {
          started: false,
          minutes: 30,
          position: 'GK',
          interceptions: 0,
          roleActions: { ...emptyMatchRoleActions(), saves: 4 },
        },
        [other.player.id]: { started: false, minutes: 0, position: 'GK', interceptions: 0 },
      },
    } as MatchResult;
    expect(settleCardXp(state, match, [keeper, same, other])).toHaveLength(1);
    expect(state.cardXp).toEqual({ [keeper.baseId]: 12 });
    state.cardXp![keeper.baseId] = 560;
    expect(cardDevelopment(state, same)).toEqual({
      xp: 560,
      level: 4,
      nextXp: 900,
      bonus: 2,
      attributes: ['goalkeeping', 'passing'],
    });
    const defender = state.cards.find((card) => card.player.positionGroup === 'DEF')!;
    expect(cardDevelopment(state, defender).attributes).toEqual(['defending', 'physical']);
    const untrained = ownTeam({ ...state, cardXp: {} });
    const trained = ownTeam(state);
    const before = untrained.players.find((player) => player.id === keeper.player.id)!;
    const after = trained.players.find((player) => player.id === keeper.player.id)!;
    expect(after.attributes.goalkeeping - before.attributes.goalkeeping).toBe(2);
    expect(after.attributes.shooting).toBe(before.attributes.shooting);
  });

  it('previews exact copies, preserves protected variants and keeps established signature identity', () => {
    const state = createLegendsState('Progress XI', 3102);
    const original = createCard(state.seed, 500, 'bronze', { index: 110 });
    const spare = { ...structuredClone(original), id: 'spare', acquiredAt: 501 };
    const bench = { ...structuredClone(original), id: 'bench' };
    const gold = { ...structuredClone(original), id: 'gold', tier: 'gold' as const };
    state.cards.push(original, spare, bench, gold);
    state.squad.bench.push(bench.id);
    state.cardXp = { [original.baseId]: 320 };
    state.tokens = 4;
    const signature = structuredClone(original.player.dna!.signatures![0]);
    const preview = previewUpgrade(state, original)!;
    expect(preview.consumed.map((card) => card.id)).toEqual([spare.id]);
    state.squad.bench.push(spare.id);
    expect(upgradeCard(state, original.id, preview.payment('duplicates')).ok).toBe(false);
    expect(state.tokens).toBe(4);
    state.squad.bench.pop();
    expect(upgradeCard(state, original.id, preview.payment('duplicates')).ok).toBe(true);
    expect(state.cards.map((card) => card.id)).toEqual(
      expect.arrayContaining([bench.id, gold.id, original.id]),
    );
    expect(state.cards.some((card) => card.id === spare.id)).toBe(false);
    expect(original.player.overall).toBe(preview.overall);
    expect(original.player.dna?.signatures?.[0]).toMatchObject({
      id: signature.id,
      name: signature.name,
      level: signature.level,
      path: signature.path,
    });
    expect(state.cardXp[original.baseId]).toBe(320);
  });

  it('keeps discovered cards even after sale and pays the album reward only once', () => {
    const state = createLegendsState('Progress XI', 3103);
    state.cards = Array.from({ length: 30 }, (_, index) =>
      createCard(state.seed, index, 'bronze', { index }),
    );
    state.squad.slots = Array(11).fill(null);
    state.squad.bench = [];
    const sold = state.cards.map((card) => card.id);
    sellCards(state, sold);
    const reloaded: LegendsState = JSON.parse(JSON.stringify(state));
    expect(albumProgress(reloaded).find((entry) => entry.set.id === 'bronze-30')?.have).toBe(30);
    expect(claimAlbumSet(reloaded, 'bronze-30')?.coins).toBe(1000);
    expect(claimAlbumSet(reloaded, 'bronze-30')).toBeNull();
  });

  it('earns a token every three Rivals matches across calendar resets', () => {
    const state = createLegendsState('Progress XI', 3104, Date.UTC(2026, 9, 1));
    for (let match = 0; match < 6; match++) {
      const now = Date.UTC(2026, 9, 1 + match * 9);
      ensureTasks(state, now);
      applyRivalsResult(state, 0, 1, 'Opponents', now);
    }
    expect(state.tokens).toBe(2);
    expect(state.tokenMatches).toBe(0);
  });

  it('keeps deterministic pack resale below the purchase price on average', () => {
    for (const id of Object.keys(PACKS) as PackId[]) {
      const values = [101010, 20260809, 27112026].flatMap((seed) => {
        let serial = 21;
        return Array.from({ length: 200 }, (_, number) =>
          packTiers(seed, id, number).reduce(
            (sum, tier) => sum + quickSellValue(createCard(seed, serial++, tier)),
            0,
          ),
        );
      });
      expect(values.reduce((sum, value) => sum + value, 0) / values.length).toBeLessThan(
        PACKS[id].price * 0.8,
      );
    }
  });

  it('rejects a repeated Draft round and assigns a fresh run ID after the history is full', () => {
    const state = createLegendsState('Progress XI', 3105);
    const week = weekKey(new Date());
    state.history = Array.from({ length: 40 }, (_, index) => ({
      id: `rivals-${index}`,
      mode: 'rivals',
      at: index,
      opponent: 'League',
      goalsFor: 0,
      goalsAgainst: 0,
      coins: 250,
    }));
    expect(startDraft(state, week).ok).toBe(true);
    const draft = state.draft!;
    for (const pick of draft.picks)
      expect(pick.options.some((card) => draftPick(state, pick.slotIndex, card.id))).toBe(true);
    const id = draft.id + '-r1';
    expect(applyDraftResult(state, true, 1, 0, 'One', Date.now(), id)).toBe(true);
    expect(applyDraftResult(state, true, 1, 0, 'One', Date.now(), id)).toBe(false);
    expect(applyDraftResult(state, false, 0, 1, 'Two', Date.now(), draft.id + '-r2')).toBe(true);
    const loaded = JSON.parse(JSON.stringify(state)) as LegendsState;
    expect(loaded.history).toHaveLength(40);
    expect(draftRounds(loaded, loaded.draft!).map((entry) => entry.won)).toEqual([true, false]);
    expect(state.cardXp).toBeUndefined();
    expect(claimDraftReward(state)?.coins).toBe(800);
    expect(claimDraftReward(state)).toBeNull();
    expect(startDraft(state, week).ok).toBe(true);
    expect(state.draft!.id).not.toBe(draft.id);
  });

  it('registers the Draft trophy once and grants the run reward without touching card XP', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: INDEXED_DB, useValue: null }],
    });
    const store = TestBed.inject(PersistentStore);
    await store.ready();
    const state = createLegendsState('Draft XI', 3108);
    startDraft(state, weekKey(new Date()));
    for (const pick of state.draft!.picks)
      expect(pick.options.some((card) => draftPick(state, pick.slotIndex, card.id))).toBe(true);
    for (let round = 1; round <= 3; round++)
      expect(applyDraftResult(state, true, 1, 0, 'League')).toBe(true);
    await store.set(LEGENDS_STORAGE_KEY, JSON.stringify(state));
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const service = TestBed.inject(LegendsService);
    service.playDraft();
    const request = TestBed.inject(ExhibitionService).current()!;
    const result = fixture(request);
    request.onResult!(result);
    request.onResult!(result);
    expect(service.state()?.draft?.wins).toBe(4);
    expect(TestBed.inject(MetaService).state().unlocked['draftcup-1']).toBeGreaterThan(0);
    expect(TestBed.inject(MetaService).state().counters['draftWins']).toBe(1);
    expect(service.state()?.cardXp).toBeUndefined();
    expect(service.claimDraft()?.pack).toBe('premium');
    expect(service.claimDraft()).toBeNull();
  });

  it('settles Rivals, profile and card XP once, including a retry after a failed write', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: INDEXED_DB, useValue: null }],
    });
    const store = TestBed.inject(PersistentStore);
    await store.ready();
    const save = createLegendsState('Progress XI', 3106);
    save.tokenMatches = 2;
    const starter = save.cards.find((card) => save.squad.slots.includes(card.id))!;
    const reserve = save.cards.find((card) => save.squad.bench.includes(card.id))!;
    save.cardXp = { [starter.baseId]: 158 };
    await store.batch([
      { key: LEGENDS_STORAGE_KEY, value: JSON.stringify(save) },
      { key: META_STORAGE_KEY, value: JSON.stringify(emptyMeta()) },
    ]);
    const service = TestBed.inject(LegendsService);
    const meta = TestBed.inject(MetaService);
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    service.playRivals();
    const request = TestBed.inject(ExhibitionService).current()!;
    const match = fixture(request);
    match.participation = {
      [starter.player.id]: {
        started: true,
        minutes: 90,
        position: starter.player.position,
        interceptions: 0,
      },
      [reserve.player.id]: {
        started: false,
        minutes: 25,
        position: reserve.player.position,
        interceptions: 0,
      },
    };
    const write = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === META_STORAGE_KEY) throw new DOMException('Disk full', 'QuotaExceededError');
      return write.call(this, key, value);
    });
    request.onResult!(match);
    request.onResult!(match);
    expect(service.state()?.rivals.matchSerial).toBe(1);
    expect(service.state()?.tokens).toBe(1);
    expect(meta.state().counters['matches']).toBe(1);
    expect(service.state()?.cardXp?.[reserve.baseId]).toBeGreaterThan(0);
    expect(JSON.parse(localStorage.getItem(LEGENDS_STORAGE_KEY)!).rivals.matchSerial).toBe(0);
    expect(JSON.parse(localStorage.getItem(META_STORAGE_KEY)!).counters.matches).toBeUndefined();

    vi.restoreAllMocks();
    service.retrySave();
    await store.flush();
    expect(JSON.parse(localStorage.getItem(LEGENDS_STORAGE_KEY)!).rivals.matchSerial).toBe(1);
    expect(JSON.parse(localStorage.getItem(META_STORAGE_KEY)!).counters.matches).toBe(1);
    expect(meta.state().unlocked['cardlevel-1']).toBeGreaterThan(0);
    expect(service.lastReport()?.development).toHaveLength(2);
  });
});
