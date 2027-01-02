import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { timeShare } from '../../core/career/playing-time';
import { playerName } from '../../core/ratings';
import { GameStateService } from '../../core/services/game-state.service';
import { I18nService } from '../../core/services/i18n.service';
import { TransferService } from '../../core/services/transfer.service';
import { Player } from '../../models/player.model';
import { LoanDeal, PlayingTimePromise, SquadRole } from '../../models/transfer.model';
import { ClubCrestComponent } from '../../shared/components/club-crest.component';
import { IconComponent } from '../../shared/components/icon.component';
import { I18nPipe } from '../../shared/i18n.pipe';
import { KitTape } from '../../shared/kit/band';
import { SheetComponent } from '../../shared/kit/sheet';
import { EmptyComponent, MoneyComponent, RateComponent } from '../../shared/kit/small';
import { KitChalk } from '../../shared/kit/thing';
import { positionName, squadRoleName } from '../../shared/player-words';
import { MatComponent } from './mat.component';

/** So many weeks before the end a contract begins to worry. */
const SOON = 12;

/** Who belongs to whom and for how long: the contracts of the squad and the postcards of the players on loan. */
@Component({
  selector: 'app-transfer-contracts',
  imports: [KitTape, KitChalk, SheetComponent, EmptyComponent, MoneyComponent, RateComponent, IconComponent, I18nPipe, ClubCrestComponent, MatComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contracts.component.html',
  styleUrl: './contracts.component.scss',
})
export class ContractsComponent {
  protected readonly transfers = inject(TransferService);
  protected readonly gs = inject(GameStateService);
  private readonly i18n = inject(I18nService);
  readonly said = output<string>();
  readonly renew = output<Player>();
  readonly list = output<Player>();
  protected readonly playerName = playerName;
  protected readonly soon = SOON;

  /** The own squad and, because their contracts run on as well, the players who are away on loan. Who runs out first stands on top. */
  protected readonly contracts = computed(() => {
    const own = this.gs.playerTeam()?.id, loans = this.transfers.clubLoans().filter((loan) => loan.active);
    const away = loans.filter((loan) => loan.parentTeamId === own).flatMap((loan) => this.find(loan.playerId) ?? []);
    const at = (id: string, side: 'parentTeamId' | 'borrowerTeamId') => loans.some((loan) => loan.playerId === id && loan[side] === own);
    return [...this.gs.squad(), ...away].sort((a, b) => a.contractWeeks - b.contractWeeks).map((player) => {
      const loanedOut = at(player.id, 'parentTeamId'), borrowed = at(player.id, 'borrowerTeamId'), listed = this.transfers.isListed(player.id);
      return { player, loanedOut, borrowed, listed, promise: this.transfers.promiseFor(player), price: listed ? this.transfers.listingPrice(player.id) : 0,
        status: loanedOut ? this.text('Verliehen', 'Loaned out') : borrowed ? this.text('Geliehen', 'On loan') : this.i18n.t(listed ? 'transfer.listed' : 'transfer.squad') };
    });
  });

  protected text(de: string, en: string): string { return this.i18n.pick(de, en); }
  protected position(player: Player): string { return positionName(player.position, this.i18n.locale()); }
  protected role(role: SquadRole): string { return squadRoleName(role, this.i18n.locale()); }
  protected percent(promise: PlayingTimePromise): number { return Math.round(timeShare(promise) * 100); }
  protected team(id: string) { return this.gs.teamById(id) ?? null; }
  protected loanName(loan: LoanDeal): string {
    const player = this.find(loan.playerId);
    return player ? playerName(player) : this.gs.game()?.transfers.history.find((record) => record.playerId === loan.playerId)?.playerName ?? '–';
  }

  protected unlist(player: Player): void {
    this.transfers.unlistPlayer(player.id);
    this.said.emit(`${playerName(player)} wurde von der Transferliste genommen.`);
  }

  private find(id: string): Player | undefined { return this.gs.game()?.teams.flatMap((team) => team.players).find((player) => player.id === id); }
}
