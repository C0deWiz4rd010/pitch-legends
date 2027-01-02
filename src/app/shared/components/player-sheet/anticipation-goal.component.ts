import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ANTICIPATION_TARGET,
  CENTRE_BACK_PATHS,
  anticipationUnlocked,
  chooseCentreBackPath,
  isCentreBackPosition,
} from '../../../core/rpg/centre-back-development';
import { matchRoleRating } from '../../../core/rpg/stat-block';
import { GameStateService } from '../../../core/services/game-state.service';
import { I18nService } from '../../../core/services/i18n.service';
import { getRole } from '../../../data/roles';
import { CentreBackPath, Player } from '../../../models/player.model';
import { KIT } from '../../kit/kit';
import { TallyComponent } from '../../kit/progress';
import { IconComponent } from '../icon.component';
import { changeOwn } from './file-tools';

/** What a centre-back of the own squad works towards: one of two ways to read the game. */
@Component({
  selector: 'app-anticipation-goal',
  imports: [KIT, RouterLink, TallyComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section role="region" aria-labelledby="anticipation-title" data-testid="anticipation-sheet">
      <h3 id="anticipation-title">
        {{ text('Lernziel: Antizipation', 'To learn: anticipation') }}
      </h3>
      <p>
        {{
          text(
            'Eine Einheit Stellungsspiel und fünf abgefangene Pässe als Innenverteidiger, dann kann er es.',
            'One positioning session and five interceptions at centre-back, then he has it.'
          )
        }}
      </p>
      <div class="ways" role="group" aria-labelledby="anticipation-title">
        @for (way of ways(); track way.id) {
          <button
            type="button"
            appThing
            [chosen]="way.chosen"
            [attr.aria-disabled]="done() && !way.chosen ? 'true' : null"
            (click)="choose(way.id)"
          >
            <span class="way" [class.on]="way.chosen"
              ><b>{{ text(way.name[0], way.name[1]) }}</b
              ><span>{{ text(way.description[0], way.description[1]) }}</span
              ><span>{{ text(way.effectLabel[0], way.effectLabel[1]) }}</span
              ><span class="dim"
                >{{ text('So gut passt es zu ihm:', 'How well it suits him:') }}
                {{ way.fit }} / 99</span
              ></span
            >
          </button>
        }
      </div>
      @if (player().centreBackDevelopment; as goal) {
        <div class="status" role="status">
          <span
            ><app-icon [name]="goal.trained ? 'check' : 'calendar'" />
            {{
              goal.trained
                ? text('Training absolviert', 'Training complete')
                : text('Stellungsspiel steht noch aus', 'Positioning session due')
            }}</span
          >
          <span
            >{{ goal.interceptions }}/{{ target }} {{ text('abgefangene Pässe', 'interceptions') }}
            <app-tally
              [value]="goal.interceptions"
              [of]="target"
              [label]="text('Abgefangene Pässe', 'Interceptions')"
          /></span>
          @if (done()) {
            <b><app-icon name="trophy" /> {{ text('Er kann es.', 'He has it.') }}</b>
          }
        </div>
        <div class="steps">
          <a appTape="small" routerLink="/training" [queryParams]="{ player: player().id }">{{
            text('Training planen', 'Plan training')
          }}</a>
          <a appTape="small" routerLink="/tactics">{{
            text('Aufstellung öffnen', 'Open line-up')
          }}</a>
        </div>
      }
    </section>
  `,
  styles: [
    `
      @use './file';
      .ways {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
        gap: 10px;
        margin-top: 10px;
      }
      .ways > * {
        align-items: stretch;
      }
      .way {
        display: grid;
        align-content: start;
        gap: 3px;
        width: 100%;
        box-sizing: border-box;
        padding: 10px 13px;
        text-align: left;
        color: #16262b;
        background: #d9c89d;
        box-shadow: 1px 2px 4px rgb(60 30 5 / 35%);
        font: 400 15px/1.3 var(--font-read);
        letter-spacing: 0;
      }
      .way b {
        font: 400 19px/1.1 var(--font-sign);
      }
      .way .dim {
        color: #4b4a36;
      }
      .on {
        background: #f9fbf3;
        outline: 3px solid #16303a;
        outline-offset: -3px;
      }
      .status {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 22px;
        margin-top: 12px;
      }
      .status span {
        display: inline-flex;
        align-items: center;
        gap: 7px;
      }
      .status app-icon {
        vertical-align: -0.16em;
      }
      .steps {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 20px;
        margin-top: 10px;
      }
      :host-context(body.high-contrast) .way {
        background: #fff;
        outline: 2px solid #000508;
        outline-offset: -2px;
      }
      :host-context(body.high-contrast) .on {
        outline-width: 6px;
        outline-offset: -6px;
      }
    `,
  ],
})
export class AnticipationGoalComponent {
  private readonly gs = inject(GameStateService);
  private readonly i18n = inject(I18nService);
  readonly player = input.required<Player>();
  protected readonly target = ANTICIPATION_TARGET;
  protected text(de: string, en: string): string {
    return this.i18n.pick(de, en);
  }
  protected readonly done = computed(() =>
    anticipationUnlocked(this.player().centreBackDevelopment),
  );
  protected readonly ways = computed(() => {
    const player = this.player(),
      position = this.gs
        .playerTeam()
        ?.formation.slots.find((slot) => slot.playerId === player.id)?.position,
      at = position && isCentreBackPosition(position) ? position : 'CB';
    return CENTRE_BACK_PATHS.map((path) => ({
      ...path,
      chosen: player.centreBackDevelopment?.path === path.id,
      fit: Math.round(matchRoleRating(player, getRole(path.id), at)),
    }));
  });
  protected choose(path: CentreBackPath): void {
    if (!this.done())
      changeOwn(this.gs, this.player().id, (player) => chooseCentreBackPath(player, path));
  }
}
