import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { scoutRangeCentre, scoutRangeLabel } from '../../core/career/scouting-view';
import { playerName } from '../../core/ratings';
import { GameStateService } from '../../core/services/game-state.service';
import { I18nService } from '../../core/services/i18n.service';
import { MAX_SQUAD_SIZE, TransferService, TransferTargetView } from '../../core/services/transfer.service';
import { hash32 } from '../../core/visual-identity';
import { ATTRIBUTE_KEYS, PositionGroup } from '../../models/enums';
import { Player } from '../../models/player.model';
import { ContractProposal, SquadRole, TransferKind, TransferNegotiation } from '../../models/transfer.model';
import { attributeName } from '../../shared/attribute-name';
import { IconComponent } from '../../shared/components/icon.component';
import { RadarChartComponent } from '../../shared/components/radar-chart.component';
import { RarityGemComponent } from '../../shared/components/rarity-gem.component';
import { I18nPipe } from '../../shared/i18n.pipe';
import { KIT, KIT_FORMS } from '../../shared/kit/kit';
import { RoomComponent } from '../../shared/kit/room';
import { KitDialog, SheetComponent } from '../../shared/kit/sheet';
import { StrokeComponent } from '../../shared/kit/progress';
import { CareComponent, EmptyComponent, MoneyComponent, RateComponent } from '../../shared/kit/small';
import { ModalDirective } from '../../shared/modal.directive';
import { countryName, footName, groupName, positionName, squadRoleName } from '../../shared/player-words';
import { formatCoins } from '../../shared/rating-color';
import { localizeTransferText } from '../../shared/transfer-text';
import { Line, remark } from '../dashboard/remarks';
import { ContractsComponent } from './contracts.component';
import { MatComponent } from './mat.component';
import { OffersComponent } from './offers.component';
import { LANDLADY } from './remarks';

type TransferTab = 'market' | 'shortlist' | 'offers' | 'squad';
type TransferModal = 'offer' | 'contract' | 'listing' | 'renewal' | null;

/** So many lines go on the board at once; every line has a face that has to be drawn first. */
const LINES = 40;
const TABS = [['market', 'transfer.tab.market'], ['shortlist', 'transfer.tab.shortlist'], ['offers', 'transfer.tab.offers'], ['squad', 'transfer.tab.squad']] as const;

const UI_MEMORY = {
  tab: 'market' as TransferTab,
  search: '',
  position: 'ALL',
  sort: 'relevance',
  priceCap: 0,
  affordable: false,
  improves: false,
  u23: false,
  loan: false,
  listed: false,
  scrollTop: 0,
  lines: LINES,
};

@Component({
  selector: 'app-transfer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KIT, KIT_FORMS, NgTemplateOutlet, RoomComponent, SheetComponent, KitDialog, StrokeComponent, CareComponent, EmptyComponent, MoneyComponent, RateComponent, IconComponent, ModalDirective, I18nPipe, RadarChartComponent, RarityGemComponent, MatComponent, OffersComponent, ContractsComponent],
  templateUrl: './transfer.page.html',
  styleUrl: './transfer.page.scss',
})
export class TransferPage {
  protected attributeName(key: string): string { return attributeName(key, this.i18n.locale()); }

  protected readonly i18n = inject(I18nService);
  protected localize(text: string | null | undefined): string { return localizeTransferText(text, this.i18n.locale()); }
  protected readonly gs = inject(GameStateService);
  protected readonly transfers = inject(TransferService);
  protected readonly playerName = playerName;
  protected readonly rangeLabel = scoutRangeLabel;
  protected readonly rangeCentre = scoutRangeCentre;
  protected readonly attributeKeys = ATTRIBUTE_KEYS;
  protected readonly maxSquad = MAX_SQUAD_SIZE;
  protected readonly tabs = TABS;
  private readonly list = viewChild<ElementRef<HTMLElement>>('marketList');
  private readonly table = viewChild<ElementRef<HTMLElement>>('table');
  /** Room for the board and the papers of one player side by side; otherwise the papers are a dialog. The sheet decides, here it is only read. */
  protected readonly wide = signal(true);

  protected readonly tab = signal<TransferTab>(inject(ActivatedRoute).snapshot.queryParamMap.get('tab') === 'squad' ? 'squad' : UI_MEMORY.tab);
  protected readonly search = signal(UI_MEMORY.search);
  protected readonly positionFilter = signal(UI_MEMORY.position);
  protected readonly sort = signal(UI_MEMORY.sort);
  protected readonly priceCap = signal(UI_MEMORY.priceCap);
  protected readonly affordableOnly = signal(UI_MEMORY.affordable);
  protected readonly improvesOnly = signal(UI_MEMORY.improves);
  protected readonly u23Only = signal(UI_MEMORY.u23);
  protected readonly loanOnly = signal(UI_MEMORY.loan);
  protected readonly listedOnly = signal(UI_MEMORY.listed);
  protected readonly positions = ['ALL', 'GK', 'DEF', 'MID', 'ATT'] as const;
  protected readonly caps = [100_000, 250_000, 500_000, 1_000_000];
  protected readonly orders = ['relevance', 'price', 'overall', 'potential', 'age'] as const;
  protected readonly shares = [50, 100] as const;
  protected readonly durations = [52, 104, 156, 208] as const;
  protected readonly coins = formatCoins;
  protected readonly roles: readonly SquadRole[] = ['prospect', 'rotation', 'starter', 'star'];
  protected readonly lines = signal(UI_MEMORY.lines);
  protected readonly selectedId = signal<string | null>(null);
  protected readonly dossierOpen = signal(false);
  protected readonly filtersOpen = signal(false);
  protected readonly compareIds = signal<string[]>([]);
  protected readonly message = signal('');

  protected readonly modal = signal<TransferModal>(null);
  protected readonly modalPlayerId = signal<string | null>(null);
  protected readonly offerKind = signal<TransferKind>('permanent');
  protected readonly offerFee = signal(0);
  protected readonly wageShare = signal<50 | 100>(100);
  protected readonly buyOption = signal<number | null>(null);
  protected readonly activeNegotiationId = signal<string | null>(null);
  protected readonly contractWeeks = signal<ContractProposal['weeks']>(104);
  protected readonly contractSalary = signal(1_000);
  protected readonly contractRole = signal<ContractProposal['squadRole']>('rotation');
  protected readonly sheetId = signal<string | null>(null);
  protected readonly scoutedSheet = computed(() => {
    const id = this.sheetId();
    return id ? this.transfers.targetFor(id) : null;
  });
  protected readonly signingBonus = signal(4_000);
  protected readonly listingPrice = signal(0);
  protected readonly listingLoan = signal(false);

  protected readonly finances = this.transfers.finances;
  protected readonly displayedTargets = computed(() => {
    let targets = this.tab() === 'shortlist' ? this.transfers.shortlist() : this.transfers.targets();
    const query = this.search().trim().toLocaleLowerCase();
    const group = this.positionFilter();
    const cap = this.priceCap();
    const budget = this.finances().budget;
    targets = targets.filter((target) =>
      (group === 'ALL' || target.player.positionGroup === group) &&
      (!query || playerName(target.player).toLocaleLowerCase().includes(query) || target.team?.name.toLocaleLowerCase().includes(query) || target.player.position.toLocaleLowerCase().includes(query)) &&
      (!cap || target.askingPrice <= cap) &&
      (!this.affordableOnly() || target.askingPrice + this.transfers.recommendedContract(target.player).signingBonus <= budget) &&
      (!this.improvesOnly() || target.improvesStartingXi) &&
      (!this.u23Only() || target.player.age < 23) &&
      (!this.loanOnly() || target.loanAvailable) &&
      (!this.listedOnly() || target.freeAgent || this.gs.game()?.transfers.listings.some((listing) => listing.playerId === target.player.id)),
    );
    return [...targets].sort((a, b) => {
      switch (this.sort()) {
        case 'price': return a.askingPrice - b.askingPrice;
        case 'overall': return scoutRangeCentre(b.scouting.overall) - scoutRangeCentre(a.scouting.overall);
        case 'potential': return this.scoutedPotential(b) - this.scoutedPotential(a);
        case 'age': return a.player.age - b.player.age;
        default:
          return Number(b.improvesStartingXi) - Number(a.improvesStartingXi) || Number(b.shortlisted) - Number(a.shortlisted) || a.askingPrice - b.askingPrice;
      }
    });
  });
  protected readonly shownTargets = computed(() => this.displayedTargets().slice(0, this.lines()));
  /** Offers that wait for a word of the manager; what is settled does not count. */
  protected readonly waiting = computed(() => this.transfers.incomingOffers().filter((offer) => offer.status === 'submitted').length);
  protected readonly openDeals = computed(() => this.transfers.negotiations().filter((offer) => !['accepted', 'rejected', 'expired'].includes(offer.status)).length);
  protected readonly landlady = computed(() => {
    const { budget, wageRoom } = this.finances(), lines: readonly Line[] = this.tab() === 'squad' ? (this.gs.squad().some((player) => player.contractWeeks <= 12) ? LANDLADY.expiring : LANDLADY.contracts)
      : this.waiting() ? LANDLADY.waiting : this.tab() === 'offers' ? LANDLADY.quiet : this.tab() === 'shortlist' ? LANDLADY.wishes
        : budget < 20_000 || wageRoom < 1_000 ? LANDLADY.poor : budget > 1_500_000 ? LANDLADY.rich : LANDLADY.market;
    const line = remark(lines, hash32(`${this.gs.game()?.clubId}|${this.gs.season()}`) % 9973, this.gs.currentWeek());
    return this.i18n.pick(line[0], line[1]);
  });
  protected readonly selectedTarget = computed(() => {
    const displayed = this.displayedTargets();
    return displayed.find((target) => target.player.id === this.selectedId()) ?? displayed[0] ?? null;
  });
  protected readonly compareTargets = computed(() => this.compareIds().map((id) => this.transfers.targetFor(id)).filter((target): target is TransferTargetView => !!target));
  protected readonly currentNegotiation = computed(() => {
    const id = this.activeNegotiationId();
    return id ? this.transfers.negotiationById(id) : null;
  });
  protected readonly modalPlayer = computed(() => {
    const id = this.modalPlayerId();
    return id ? this.findPlayer(id) : null;
  });
  protected readonly bestPeer = computed(() => {
    const target = this.selectedTarget();
    if (!target) return null;
    return this.gs.squad().filter((player) => player.positionGroup === target.player.positionGroup).sort((a, b) => b.overall - a.overall)[0] ?? null;
  });

  constructor() {
    this.transfers.ensureMarket();
    effect(() => {
      UI_MEMORY.tab = this.tab();
      UI_MEMORY.search = this.search();
      UI_MEMORY.position = this.positionFilter();
      UI_MEMORY.sort = this.sort();
      UI_MEMORY.priceCap = this.priceCap();
      UI_MEMORY.affordable = this.affordableOnly();
      UI_MEMORY.improves = this.improvesOnly();
      UI_MEMORY.u23 = this.u23Only();
      UI_MEMORY.loan = this.loanOnly();
      UI_MEMORY.listed = this.listedOnly();
      UI_MEMORY.lines = this.lines();
    });
    let first = true;
    effect(() => {
      // Another choice starts at the top of the board again.
      [this.tab, this.search, this.positionFilter, this.sort, this.priceCap, this.affordableOnly, this.improvesOnly, this.u23Only, this.loanOnly, this.listedOnly].forEach((choice) => choice());
      if (first) { first = false; return; }
      untracked(() => { this.lines.set(LINES); this.list()?.nativeElement.scrollTo?.(0, 0); });
    });
    const destroyed = inject(DestroyRef);
    afterNextRender(() => {
      const list = this.list()?.nativeElement, table = this.table()?.nativeElement;
      if (list) list.scrollTop = UI_MEMORY.scrollTop;
      if (!table || typeof ResizeObserver === 'undefined') return;
      const resized = new ResizeObserver(() => this.wide.set(getComputedStyle(table).getPropertyValue('--wide').trim() === '1'));
      resized.observe(table);
      destroyed.onDestroy(() => resized.disconnect());
    });
  }

  /** A message belongs to what lies on top; behind an open paper nobody would read it. */
  protected readonly noticeAt = computed(() => !this.message() ? '' : this.scoutedSheet() ? 'sheet' : this.modal() ? 'deal' : !this.wide() && this.dossierOpen() && this.selectedTarget() && ['market', 'shortlist'].includes(this.tab()) ? 'papers' : 'page');
  protected readonly filterCount = computed(() => [!!this.search().trim(), this.positionFilter() !== 'ALL', this.priceCap() > 0, this.affordableOnly(), this.improvesOnly(), this.u23Only(), this.loanOnly(), this.listedOnly()].filter(Boolean).length);
  protected readonly emptyText = computed(() => `${this.i18n.t('transfer.empty')}. ${this.i18n.t('transfer.emptyHint')}`);
  protected readonly reserveText = computed(() => this.text(
    `Vier Wochen Gehälter kosten ${formatCoins(this.finances().fourWeekReserve)}. So viel bleibt, wenn du sie zurücklegst. Du darfst mehr ausgeben, es ist nur ein Warnwert.`,
    `Four weeks of wages cost ${formatCoins(this.finances().fourWeekReserve)}. This is what is left if you put them aside. You may spend more, it is only a warning.`));

  protected selectTab(tab: TransferTab): void {
    this.tab.set(tab);
    this.dossierOpen.set(false);
    this.message.set('');
  }

  protected rememberScroll(event: Event): void {
    const list = event.currentTarget as HTMLElement;
    UI_MEMORY.scrollTop = list.scrollTop;
    if (list.scrollTop + list.clientHeight > list.scrollHeight - 600) this.more();
  }

  protected more(): void { if (this.lines() < this.displayedTargets().length) this.lines.update((count) => count + LINES); }

  protected choose(target: TransferTargetView): void {
    this.selectedId.set(target.player.id);
    this.dossierOpen.set(true);
  }

  protected closeDossier(): void { this.dossierOpen.set(false); }

  protected toggleCompare(playerId: string): void {
    this.compareIds.update((ids) => ids.includes(playerId) ? ids.filter((id) => id !== playerId) : [...ids.slice(-2), playerId]);
  }

  protected isCompared(playerId: string): boolean {
    return this.compareIds().includes(playerId);
  }

  protected scout(target: TransferTargetView): void {
    const result = this.transfers.scout(target.player.id);
    this.message.set(result.ok ? 'Scoutbericht abgeschlossen: Werte und Potenzial sind jetzt verlässlicher.' : result.reason ?? 'Scouting fehlgeschlagen.');
  }

  protected openOffer(target: TransferTargetView, kind: TransferKind): void {
    this.modalPlayerId.set(target.player.id);
    this.offerKind.set(kind);
    this.offerFee.set(kind === 'loan' ? Math.max(2_000, Math.round(target.player.marketValue * 0.035 / 1_000) * 1_000) : target.askingPrice);
    this.wageShare.set(100);
    this.buyOption.set(kind === 'loan' ? Math.round(target.player.marketValue / 1_000) * 1_000 : null);
    this.activeNegotiationId.set(null);
    this.modal.set('offer');
  }

  protected submitOffer(): void {
    const player = this.modalPlayer();
    if (!player) return;
    const result = this.transfers.submitOffer(player.id, this.offerKind(), this.offerFee(), this.wageShare(), this.buyOption());
    this.activeNegotiationId.set(result.negotiation?.id ?? null);
    if (!result.ok || result.negotiation?.status === 'rejected') {
      this.message.set(result.reason ?? result.negotiation?.message ?? 'Angebot abgelehnt.');
      this.closeModal();
      return;
    }
    if (result.negotiation?.status === 'countered') {
      this.message.set(result.negotiation.message);
      this.closeModal(false);
      this.selectTab('offers');
      return;
    }
    this.prepareContract(player, result.negotiation!);
  }

  /** The selling club has named a sum and the manager takes it. */
  protected acceptClubCounter(negotiation: TransferNegotiation): void {
    const result = this.transfers.acceptClubCounter(negotiation.id);
    const player = this.findPlayer(negotiation.playerId);
    if (!result.ok || !player) this.message.set(result.reason ?? 'Gegenangebot konnte nicht angenommen werden.');
    else this.prepareContract(player, result.negotiation!);
  }

  protected openContractFromOffer(negotiation: TransferNegotiation): void {
    const player = this.findPlayer(negotiation.playerId);
    if (player) this.prepareContract(player, negotiation);
  }

  protected submitContract(): void {
    const negotiation = this.currentNegotiation();
    if (!negotiation) return;
    const result = this.transfers.submitContract(negotiation.id, this.contractProposal());
    if (result.ok && result.negotiation?.status === 'accepted') {
      this.message.set(result.negotiation.message);
      this.closeModal();
      this.dossierOpen.set(false);
    } else if (result.negotiation?.agentCounterUsed && result.negotiation.status === 'contract') {
      this.message.set(result.negotiation.message);
      this.closeModal(false);
      this.selectTab('offers');
    } else {
      this.message.set(result.reason ?? result.negotiation?.message ?? 'Vertrag gescheitert.');
      this.closeModal();
    }
  }

  protected openListing(player: Player): void {
    this.modalPlayerId.set(player.id);
    this.listingPrice.set(this.transfers.listingPrice(player.id) || Math.round(player.marketValue * 1.05 / 1_000) * 1_000);
    this.listingLoan.set(player.age <= 24);
    this.modal.set('listing');
  }

  protected saveListing(): void {
    const player = this.modalPlayer();
    if (!player) return;
    const result = this.transfers.listPlayer(player.id, this.listingPrice(), this.listingLoan());
    this.message.set(result.ok ? `${playerName(player)} steht jetzt auf der Transferliste.` : result.reason ?? 'Listung fehlgeschlagen.');
    this.closeModal();
  }

  protected openRenewal(player: Player): void {
    this.modalPlayerId.set(player.id);
    this.activeNegotiationId.set(null);
    const proposal = this.transfers.recommendedContract(player);
    this.applyContractProposal(proposal);
    this.modal.set('renewal');
  }

  protected submitRenewal(): void {
    const player = this.modalPlayer();
    if (!player) return;
    const result = this.transfers.renewWith(player.id, this.contractProposal());
    this.message.set(result.ok ? `Vertrag mit ${playerName(player)} verlängert.` : result.reason ?? 'Verlängerung fehlgeschlagen.');
    if (result.ok) this.closeModal();
  }

  protected closeModal(clearNegotiation = true): void {
    this.modal.set(null);
    this.modalPlayerId.set(null);
    if (clearNegotiation) this.activeNegotiationId.set(null);
  }

  protected setPriceCap(raw: string): void { this.priceCap.set(Number(raw) || 0); }
  protected setOfferFee(raw: string): void { this.offerFee.set(Math.max(0, Number(raw) || 0)); }
  protected setBuyOption(raw: string): void { this.buyOption.set(raw ? Math.max(0, Number(raw)) : null); }
  protected setSalary(raw: string): void { this.contractSalary.set(Math.max(0, Number(raw) || 0)); }
  protected setBonus(raw: string): void { this.signingBonus.set(Math.max(0, Number(raw) || 0)); }
  protected setListingPrice(raw: string): void { this.listingPrice.set(Math.max(0, Number(raw) || 0)); }

  protected overallLabel(target: TransferTargetView): string { return this.transfers.scoutingLabel(target); }
  private scoutedPotential(target: TransferTargetView): number {
    return target.scouting.potential ? scoutRangeCentre(target.scouting.potential) : -1;
  }

  protected potentialLabel(target: TransferTargetView): string {
    return target.scouting.potential ? scoutRangeLabel(target.scouting.potential) : '?';
  }

  protected otherAttributes(target: TransferTargetView) { return ATTRIBUTE_KEYS.filter((key) => !target.scouting.keyAttributes.some((stat) => stat.key === key)); }
  protected text(de: string, en: string): string { return this.i18n.pick(de, en); }
  protected roleLabel(role: SquadRole): string { return squadRoleName(role, this.i18n.locale()); }
  protected position(player: Player): string { return positionName(player.position, this.i18n.locale()); }
  protected group(group: string): string { return group === 'ALL' ? this.text('Alle Positionen', 'All positions') : groupName(group as PositionGroup, this.i18n.locale()); }
  /** Where he is from, how old he is and which foot he kicks with. */
  protected about(player: Player): string {
    const locale = this.i18n.locale();
    return `${countryName(player.nationality, locale)} · ${player.age} ${this.i18n.t('transfer.years')} · ${footName(player.foot, locale)}`;
  }

  protected negotiationOverall(player: Player): string {
    const target = this.transfers.targetFor(player.id);
    return target ? this.overallLabel(target) : String(player.overall);
  }

  protected negotiatingLoan(): boolean { return this.currentNegotiation()?.kind === 'loan'; }

  protected wageLabel(target: TransferTargetView): string {
    const { low, high } = target.scouting.wage;
    const full = (wage: number) => wage.toLocaleString(this.i18n.locale() === 'de' ? 'de-DE' : 'en-GB');
    return low === high ? full(low) : `${full(low)}–${full(high)}`;
  }
  /** What is left after fee and signing bonus. Below zero it does not work out, and it says so. */
  protected costAfter(target: TransferTargetView): number {
    return this.finances().budget - target.askingPrice - this.transfers.recommendedContract(target.player).signingBonus;
  }
  /** A new contract of an own player only adds the difference; of a player on loan elsewhere only the share the club pays. */
  protected wageRoomAfter(player: Player): number {
    const { wageBudget, weeklyWages } = this.finances(), renewal = this.modal() === 'renewal', loan = this.transfers.clubLoans().find((deal) => deal.active && deal.playerId === player.id);
    const share = renewal && loan && loan.parentTeamId === this.gs.playerTeam()?.id ? 1 - loan.wageShare / 100 : 1;
    return wageBudget - weeklyWages - Math.round((this.contractSalary() - (renewal ? player.salary : 0)) * share);
  }
  /** The fee that falls due together with the signature. */
  protected feeDue(): number { const deal = this.currentNegotiation(); return this.modal() === 'contract' && deal?.kind === 'permanent' ? deal.fee : 0; }

  private findPlayer(id: string): Player | null {
    return this.gs.game()?.teams.flatMap((team) => team.players).find((player) => player.id === id)
      ?? this.gs.game()?.transfers.freeAgents.find((player) => player.id === id)
      ?? null;
  }

  private prepareContract(player: Player, negotiation: TransferNegotiation): void {
    this.activeNegotiationId.set(negotiation.id);
    this.modalPlayerId.set(player.id);
    this.applyContractProposal(this.transfers.recommendedContract(player));
    this.modal.set('contract');
  }

  private applyContractProposal(proposal: ContractProposal): void {
    this.contractWeeks.set(proposal.weeks);
    this.contractSalary.set(proposal.salary);
    this.contractRole.set(proposal.squadRole);
    this.signingBonus.set(proposal.signingBonus);
  }

  private contractProposal(): ContractProposal {
    return { weeks: this.contractWeeks(), salary: this.contractSalary(), squadRole: this.contractRole(), signingBonus: this.signingBonus() };
  }
}
