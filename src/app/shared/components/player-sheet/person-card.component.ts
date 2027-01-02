import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { resolvePlayerLook } from '../../../core/player-appearance';
import { playerName } from '../../../core/ratings';
import { dnaOf } from '../../../core/rpg/player-dna';
import { REVEAL_EVERY, careerTotal, quirkQuest, tameState } from '../../../core/rpg/quirks';
import { SOCIAL_LABEL, socialRole } from '../../../core/rpg/social';
import { buildBio, chronicleLine } from '../../../core/rpg/story';
import { GameStateService } from '../../../core/services/game-state.service';
import { I18nService } from '../../../core/services/i18n.service';
import { getQuirk } from '../../../data/quirks';
import { Player } from '../../../models/player.model';
import { Team } from '../../../models/team.model';
import { attributeName } from '../../attribute-name';
import { StrokeComponent } from '../../kit/progress';
import { AppearancePickerComponent } from '../appearance-picker.component';
import { IconComponent } from '../icon.component';
import { PlayerLookSummaryComponent } from '../player-look-summary.component';

/** The man himself: where he comes from, his quirks, his place among the others, what he has been through, how he looks. */
@Component({
  selector: 'app-person-card',
  imports: [IconComponent, StrokeComponent, PlayerLookSummaryComponent, AppearancePickerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h3>{{ text('Seine Geschichte', 'His story') }}</h3>
      <p>{{ bio() }}</p>
      @if (social(); as role) {
        <p class="note">
          <b>{{ text(role.name[0], role.name[1]) }}.</b> {{ text(role.text[0], role.text[1]) }}
        </p>
      }
      @if (partner(); as duo) {
        <p class="note">
          <b>{{ text('Bester Kumpel', 'Best mate') }}:</b> {{ duo.name }}.
          {{
            text('So gut verstehen sie sich auf dem Platz:', 'How well they get on on the pitch:')
          }}
          {{ duo.strength }} %
        </p>
      }
    </section>

    <section>
      <h3>{{ text('Macken', 'Quirks') }}</h3>
      <ul class="quirks">
        @for (quirk of quirks(); track $index) {
          <li [class.hidden]="!quirk.revealed">
            <h4>{{ quirk.name }}</h4>
            @if (quirk.revealed) {
              <p><app-icon name="plus" [label]="text('Gut:', 'Good:')" /> {{ quirk.plus }}</p>
              @if (quirk.tamed) {
                <p>
                  <app-icon name="check" />
                  {{ text('Schwäche im Griff', 'Drawback under control') }}
                </p>
              } @else {
                <p>
                  <app-icon name="minus" [label]="text('Schlecht:', 'Bad:')" /> {{ quirk.minus }}
                </p>
              }
              @if (quirk.tame; as tame) {
                <p class="way">
                  {{ text('Schwäche abtrainieren', 'Train the drawback away') }}: {{ tame.label }}
                  {{ tame.mastery }} / {{ tame.target }}
                </p>
                <app-stroke
                  [value]="tame.mastery"
                  [max]="tame.target"
                  [label]="text('Schwäche abtrainieren', 'Train the drawback away')"
                />
              }
              @if (quirk.quest; as quest) {
                <p class="way">
                  {{ text('Wird zu „' + quest.to + '“', 'Grows into “' + quest.to + '”') }}:
                  {{ quest.progress }} / {{ quest.target }}
                </p>
                <app-stroke
                  [value]="quest.progress"
                  [max]="quest.target"
                  [label]="text('Wird zu', 'Grows into') + ' ' + quest.to"
                />
              }
            } @else {
              <p>{{ quirk.hint }}</p>
            }
          </li>
        }
      </ul>
    </section>

    @if (chronicle().length) {
      <section>
        <h3>{{ text('Was er erlebt hat', 'What he has been through') }}</h3>
        <ol class="stations">
          @for (entry of chronicle(); track $index) {
            <li>
              <span class="dim">{{ entry.when }}</span
              ><span>{{ entry.text }}</span>
            </li>
          }
        </ol>
      </section>
    }

    <section class="profile-look">
      <h3>
        {{ text('Aussehen', 'Appearance') }}
        <small>{{
          player().appearanceOverride
            ? text('Eigene Vorlage', 'Custom preset')
            : text('So kam er zu uns', 'As he came to us')
        }}</small>
      </h3>
      <app-player-look-summary [look]="look()" />
      @if (editable()) {
        <app-appearance-picker
          [player]="player()"
          [team]="team()"
          (lookChange)="gs.setAppearance(player().id, $event)"
        />
      }
    </section>
  `,
  styles: [
    `
      @use './file';
      .note {
        margin-top: 8px;
      }
      .quirks {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr));
        gap: 10px;
      }
      .quirks li {
        padding: 11px 14px 13px;
        background: linear-gradient(115deg, #fffaec, #f4e8ca);
        box-shadow: 1px 2px 4px rgb(60 30 5 / 30%);
      }
      .quirks .hidden {
        background: none;
        box-shadow: none;
        outline: 2px dashed #8b7f66;
        outline-offset: -3px;
      }
      .quirks p {
        margin-top: 4px;
        line-height: 1.35;
      }
      .quirks app-icon {
        --icon-size: 0.95em;
        vertical-align: -0.12em;
      }
      .way {
        color: var(--on-wall-dim);
      }
      .stations li {
        display: grid;
        grid-template-columns: 138px minmax(0, 1fr);
        gap: 2px 12px;
        padding: 5px 0;
      }
      small {
        font: 400 15px/1.2 var(--font-read);
        color: var(--on-wall-dim);
        letter-spacing: 0;
      }
      app-appearance-picker {
        display: block;
        margin-top: 12px;
      }
      @media (max-width: 480px) {
        .stations li {
          grid-template-columns: minmax(0, 1fr);
        }
      }
    `,
  ],
})
export class PersonCardComponent {
  protected readonly gs = inject(GameStateService);
  protected readonly i18n = inject(I18nService);
  readonly player = input.required<Player>();
  readonly team = input<Team>();
  readonly editable = input(false);
  protected text(de: string, en: string): string {
    return this.i18n.pick(de, en);
  }

  protected readonly bio = computed(() => {
    const game = this.gs.game();
    return game ? buildBio(this.player(), game, this.i18n.locale()) : '';
  });
  protected readonly look = computed(() => {
    const player = this.player();
    return resolvePlayerLook(player.visuals, player.appearanceOverride, player.equipment?.look);
  });
  protected readonly social = computed(() => {
    const role = socialRole(this.player());
    return role ? SOCIAL_LABEL[role] : null;
  });
  /** The pairs belong to the own squad; a card from elsewhere has nobody here. */
  protected readonly partner = computed(() => {
    const club = this.editable() ? this.gs.playerTeam() : null,
      link = club?.partners?.[this.player().id],
      partner = link && club?.players.find((candidate) => candidate.id === link.partnerId);
    return partner && link
      ? { name: playerName(partner), strength: Math.round(link.strength * 100) }
      : null;
  });

  /** Newest first. */
  protected readonly chronicle = computed(() =>
    [...(dnaOf(this.player()).chronicle ?? [])].reverse().map((entry) => ({
      when: this.text(
        `Saison ${entry.season}, Woche ${entry.week}`,
        `Season ${entry.season}, week ${entry.week}`,
      ),
      text: chronicleLine(entry, this.i18n.locale()),
    })),
  );

  /** Hidden ones already act, but show only a question mark until somebody notices. */
  protected readonly quirks = computed(() => {
    const player = this.player(),
      quirks = dnaOf(player).quirks ?? [],
      revealed = quirks.filter((quirk) => quirk.revealed).length,
      wait = Math.max(1, REVEAL_EVERY * (revealed + 1) - careerTotal(player, 'appearances'));
    return quirks.map((quirk) => {
      const definition = quirk.revealed ? getQuirk(quirk.id) : undefined,
        tame = quirk.revealed && !quirk.tamed ? tameState(player, quirk) : null,
        quest = definition?.evolve ? quirkQuest(player, quirk) : null,
        grown = quest && getQuirk(quest.to);
      return {
        revealed: quirk.revealed,
        tamed: !!quirk.tamed,
        name: definition ? this.text(definition.name[0], definition.name[1]) : '???',
        plus: definition ? this.text(definition.plus[0], definition.plus[1]) : '',
        minus: definition ? this.text(definition.minus[0], definition.minus[1]) : '',
        hint: this.text(
          `Irgendwas ist da. Nach etwa ${wait} ${wait === 1 ? 'Einsatz' : 'Einsätzen'} weißt du mehr.`,
          `There is something about him. You will know after about ${wait} ${wait === 1 ? 'appearance' : 'appearances'}.`,
        ),
        // The drawback can be trained away through mastery of one attribute; the quirk may also grow into a better one.
        tame: tame?.open
          ? {
              label: attributeName(tame.attribute, this.i18n.locale()),
              mastery: Math.min(tame.mastery, tame.target),
              target: tame.target,
            }
          : null,
        quest: quest
          ? {
              target: quest.target,
              progress: quest.progress,
              to: grown ? this.text(grown.name[0], grown.name[1]) : quest.to,
            }
          : null,
      };
    });
  });
}
