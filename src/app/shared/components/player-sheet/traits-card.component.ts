import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { respecCost, respecState, respecTalents } from '../../../core/career/respec';
import { GameStateService } from '../../../core/services/game-state.service';
import { I18nService } from '../../../core/services/i18n.service';
import { RpgService } from '../../../core/services/rpg.service';
import { TRAITS } from '../../../data/traits';
import { Player } from '../../../models/player.model';
import { KIT } from '../../kit/kit';
import { MoneyComponent } from '../../kit/small';
import { IconComponent } from '../icon.component';
import { changeOwn } from './file-tools';

/** What RpgService.unlockTrait takes for a trait. */
const PRICE = 4;

/** What sets him apart, what he could still learn for skill points, and the talk that gives the talent points back. */
@Component({
  selector: 'app-traits-card',
  imports: [KIT, MoneyComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h3>{{ text('Besonderheiten', 'Traits') }}</h3>
      @if (owned().length) {
        <ul class="own">
          @for (trait of owned(); track trait.id) {
            <li>
              <b><app-icon name="medal" /> {{ trait.name }}</b
              ><span>{{ trait.text }}</span>
            </li>
          }
        </ul>
      } @else {
        <p>{{ text('Noch keine. Das kann werden.', 'None yet. That can change.') }}</p>
      }
      @if (editable()) {
        <details>
          <summary appFold>
            <span>{{ text('Kann er noch lernen', 'What he could still learn') }}</span>
          </summary>
          <ul class="more">
            @for (trait of others(); track trait.id) {
              <li>
                <span
                  ><b>{{ trait.name }}</b
                  ><span>{{ trait.text }}</span></span
                >
                @if (trait.state === 'open') {
                  <button
                    type="button"
                    appTape="small"
                    [attr.aria-label]="text('Lernen', 'Learn') + ': ' + trait.name + ', ' + price()"
                    (click)="learn(trait.id)"
                  >
                    {{ price() }}
                  </button>
                } @else {
                  <span class="dim"
                    ><app-icon name="lock" />
                    {{
                      trait.state === 'level'
                        ? text('ab Level', 'from level') + ' ' + trait.level
                        : price()
                    }}</span
                  >
                }
              </li>
            }
          </ul>
        </details>
      }
    </section>
    @if (editable() && talk(); as talk) {
      <section>
        <h3>{{ text('Noch mal von vorn', 'Start over') }}</h3>
        <p>
          {{
            text(
              'Ein Gespräch unter vier Augen, und er gibt alle Bälle aus der Talentwand zurück. Einmal pro Saison.',
              'A quiet word, and he hands back every ball from the talent wall. Once a season.'
            )
          }}
        </p>
        @switch (talk.state) {
          @case ('done') {
            <p class="dim">
              {{
                text(
                  'Dieses Gespräch gab es in dieser Saison schon.',
                  'You have had that talk this season.'
                )
              }}
            </p>
          }
          @case ('nothing') {
            <p class="dim">
              {{ text('Noch steckt kein Ball in der Wand.', 'There is no ball in the wall yet.') }}
            </p>
          }
          @default {
            <div class="talk">
              <button type="button" appTape (click)="respec()">
                {{ text('Gespräch führen', 'Have the talk') }}</button
              ><app-money [value]="talk.cost" />
            </div>
          }
        }
        <p role="status">{{ answer() }}</p>
      </section>
    }
  `,
  styles: [
    `
      @use './file';
      :host {
        margin-top: 20px;
      }
      .own {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
        gap: 8px 18px;
      }
      .own li {
        display: grid;
        line-height: 1.35;
      }
      app-icon {
        vertical-align: -0.16em;
      }
      .own app-icon {
        color: #7a4f00;
      }
      details {
        margin-top: 12px;
      }
      .more li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px 16px;
        padding: 7px 0;
        line-height: 1.35;
      }
      .more li + li {
        background: linear-gradient(rgb(7 20 27 / 20%), rgb(7 20 27 / 20%)) 0 0 / 100% 1px no-repeat;
      }
      .more li > span:first-child {
        display: grid;
        min-width: 0;
      }
      .more li > :last-child {
        flex: none;
      }
      section > p {
        margin-top: 5px;
      }
      .talk {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 20px;
        margin-top: 10px;
        font-size: 20px;
      }
    `,
  ],
})
export class TraitsCardComponent {
  private readonly gs = inject(GameStateService);
  private readonly rpg = inject(RpgService);
  private readonly i18n = inject(I18nService);
  readonly player = input.required<Player>();
  readonly editable = input(false);
  protected readonly answer = signal('');
  protected text(de: string, en: string): string {
    return this.i18n.pick(de, en);
  }
  protected price(): string {
    return this.text(`${PRICE} Bälle`, `${PRICE} balls`);
  }

  private readonly all = computed(() => {
    const player = this.player();
    return TRAITS.map((trait) => ({
      id: trait.id,
      level: trait.unlockLevel,
      owned: player.traitIds.includes(trait.id),
      name: this.text(trait.nameDe ?? trait.name, trait.name),
      text: this.text(trait.descriptionDe ?? trait.description, trait.description),
      state:
        player.level < trait.unlockLevel ? 'level' : player.skillPoints < PRICE ? 'points' : 'open',
    }));
  });
  protected readonly owned = computed(() => this.all().filter((trait) => trait.owned));
  /** What he can have now first, then by level. */
  protected readonly others = computed(() =>
    this.all()
      .filter((trait) => !trait.owned)
      .sort((a, b) => +(b.state === 'open') - +(a.state === 'open') || a.level - b.level),
  );
  protected learn(id: string): void {
    changeOwn(this.gs, this.player().id, (player) => {
      this.rpg.unlockTrait(player, id);
    });
  }

  protected readonly talk = computed(() => {
    const game = this.gs.game();
    return game
      ? {
          state: respecState(this.player(), game.league.season),
          cost: respecCost(game, this.player()),
        }
      : null;
  });
  protected respec(): void {
    this.gs.mutate((draft) => {
      const result = respecTalents(draft, this.player().id);
      this.answer.set(
        result.ok
          ? this.text(
              `${result.refunded} Bälle zurück${result.mood === 'grumbles' ? '. Er murrt ein bisschen.' : '. Er sieht es ein.'}`,
              `${result.refunded} balls back${result.mood === 'grumbles' ? '. He grumbles a little.' : '. He sees the point.'}`,
            )
          : result.error === 'budget'
            ? this.text('Dafür fehlt das Geld.', 'You cannot afford that.')
            : result.error === 'done'
              ? this.text(
                  'Dieses Gespräch gab es in dieser Saison schon.',
                  'You have had that talk this season.',
                )
              : this.text('Es gibt nichts zurückzunehmen.', 'There is nothing to take back.'),
      );
    });
  }
}
