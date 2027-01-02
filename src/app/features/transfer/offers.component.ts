import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { playerName } from '../../core/ratings';
import { GameStateService } from '../../core/services/game-state.service';
import { I18nService } from '../../core/services/i18n.service';
import { TransferService } from '../../core/services/transfer.service';
import { Player } from '../../models/player.model';
import { NegotiationStatus, TransferNegotiation } from '../../models/transfer.model';
import { IconComponent } from '../../shared/components/icon.component';
import { I18nPipe } from '../../shared/i18n.pipe';
import { KitBand, KitTape } from '../../shared/kit/band';
import { SheetComponent } from '../../shared/kit/sheet';
import { EmptyComponent, MoneyComponent } from '../../shared/kit/small';
import { squadRoleName } from '../../shared/player-words';
import { formatCoins } from '../../shared/rating-color';
import { localizeTransferText, readMove } from '../../shared/transfer-text';
import { MatComponent } from './mat.component';

const STATUS: Record<NegotiationStatus, readonly [string, string]> = {
  draft: ['Entwurf', 'Draft'], submitted: ['Wartet auf dich', 'Waiting for you'], countered: ['Gegenangebot', 'Counter-offer'], 'fee-agreed': ['Leihe vereinbart', 'Loan agreed'],
  contract: ['Vertrag offen', 'Contract open'], accepted: ['Abgemacht', 'Agreed'], rejected: ['Abgelehnt', 'Rejected'], expired: ['Abgelaufen', 'Expired'],
};
const OPEN: readonly NegotiationStatus[] = ['countered', 'contract', 'fee-agreed'];

/** The back table: what others want from us, what we want from others, and what is said at the next table. */
@Component({
  selector: 'app-transfer-offers',
  imports: [KitBand, KitTape, SheetComponent, EmptyComponent, MoneyComponent, IconComponent, I18nPipe, MatComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './offers.component.html',
  styleUrl: './offers.component.scss',
})
export class OffersComponent {
  protected readonly transfers = inject(TransferService);
  private readonly gs = inject(GameStateService);
  private readonly i18n = inject(I18nService);
  /** What came of an answer, in the words of the engine. */
  readonly said = output<string>();
  readonly counterTaken = output<TransferNegotiation>();
  readonly negotiate = output<TransferNegotiation>();
  protected readonly playerName = playerName;

  private readonly players = computed(() => new Map([...(this.gs.game()?.teams.flatMap((team) => team.players) ?? []), ...(this.gs.game()?.transfers.freeAgents ?? [])].map((player) => [player.id, player])));
  /** The next step of this table: the first own deal that waits for a word. */
  protected readonly next = computed(() => this.transfers.outgoingOffers().find((offer) => OPEN.includes(offer.status) && this.player(offer))?.id);
  protected readonly heard = computed(() => this.transfers.activity().map((activity) => ({ ...activity, move: readMove(activity.text) })));

  protected text(de: string, en: string): string { return this.i18n.pick(de, en); }
  protected localize(text: string): string { return localizeTransferText(text, this.i18n.locale()); }
  protected player(offer: TransferNegotiation): Player | undefined { return this.players().get(offer.playerId); }
  protected team(id: string | null) { return id ? this.gs.teamById(id) ?? null : null; }
  protected clubName(id: string | null): string { return this.team(id)?.name ?? this.i18n.t('transfer.freeAgent'); }
  protected status(offer: TransferNegotiation): string { const [de, en] = STATUS[offer.status]; return this.text(de, en); }
  protected closed(offer: TransferNegotiation): boolean { return ['accepted', 'rejected', 'expired'].includes(offer.status); }
  protected role(offer: TransferNegotiation): string { return offer.contract ? squadRoleName(offer.contract.squadRole, this.i18n.locale()) : ''; }

  protected answer(offer: TransferNegotiation, action: 'accept' | 'counter' | 'reject'): void {
    const result = this.transfers.resolveIncoming(offer.id, action, action === 'counter' ? offer.requestedFee : undefined);
    // A refusal has its own reason; the message of the offer would still be the old one.
    this.said.emit((result.ok ? result.negotiation?.message : result.reason) ?? 'Angebot aktualisiert.');
  }

  /** What the manager can say to an own deal; nothing where nobody waits for him. */
  protected answerFor(offer: TransferNegotiation): string {
    if (offer.status === 'countered') return `${this.i18n.t('transfer.acceptCounter')} · ${formatCoins(offer.requestedFee)}`;
    if (offer.status === 'fee-agreed') return this.i18n.t('transfer.completeLoan');
    return offer.status === 'contract' ? this.i18n.t(offer.agentCounterUsed ? 'transfer.acceptAgent' : 'transfer.negotiateContract') : '';
  }

  protected goOn(offer: TransferNegotiation): void {
    if (offer.status === 'countered') this.counterTaken.emit(offer);
    else if (offer.status === 'contract' && offer.agentCounterUsed) this.takePackage(offer);
    else this.negotiate.emit(offer);
  }

  private takePackage(offer: TransferNegotiation): void {
    const result = this.transfers.acceptAgentCounter(offer.id);
    this.said.emit((result.ok ? result.negotiation?.message : result.reason) ?? 'Verhandlung aktualisiert.');
  }
}
