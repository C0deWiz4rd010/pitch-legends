import { ChangeDetectionStrategy, Component, DOCUMENT, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { loadChallengeRecords } from '../../core/football/challenges';
import { loadTutorialProgress } from '../../core/football/tutorial';
import { GameStateService } from '../../core/services/game-state.service';
import { I18nService } from '../../core/services/i18n.service';
import { LegendsService } from '../../core/services/legends.service';
import { StoryService } from '../../core/services/story.service';
import { PersistentStore } from '../../core/storage/persistent-store';
import { IconComponent } from '../../shared/components/icon.component';
import { PageSignComponent } from '../../shared/kit/page-sign';
import { RoomComponent } from '../../shared/kit/room';
import { KitThing } from '../../shared/kit/thing';
import { Words, doorsOf } from './doors';

/** The corridor of the game modes: every mode is a door, and light falls out from under those where something waits. */
@Component({
  selector: 'app-modes',
  imports: [RouterLink, RoomComponent, PageSignComponent, KitThing, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-room>
      <section class="corridor">
        @if (gs.hasGame()) { <h1 class="kit-sr">{{ title() }}</h1> } @else { <app-page-sign [title]="title()" back="/menu" [backLabel]="i18n.pick('Hauptmenü', 'Main menu')" /> }
        <p class="aside">{{ i18n.pick('Alles ohne Einfluss auf deine Karriere', 'None of this affects your career') }}</p>
        <div class="doors">
          @for (door of doors(); track door.id) {
            <a appThing class="tile" [routerLink]="door.path" [attr.data-door]="door.id" [attr.data-waits]="door.waits || null">
              <span class="bay" aria-hidden="true">
                <img [src]="url(door.id)" alt="" decoding="async" />
                @if (door.waits) { <img class="lit" [src]="url(door.id + '-lit')" alt="" decoding="async" /> }
                <i class="paint" [style.mask-image]="mask(door.id)"></i>
                <i class="pillar" [style.background-image]="mask('pillar', '')"><i [style.mask-image]="mask('pillar')"></i></i>
              </span>
              <span class="words">
                <b class="kit-sign">{{ say(door.name) }}</b>
                <span class="kit-read">{{ say(door.about) }}</span>
                <span class="state kit-read">
                  @if (door.medals; as medals) { <span class="medals" aria-hidden="true">@for (medal of medals; track $index) { <app-icon name="medal" [class]="medal ?? 'none'" /> }</span> }
                  <span>{{ say(door.state) }}</span><app-icon class="go" name="next" />
                </span>
              </span>
            </a>
          }
        </div>
      </section>
    </app-room>
  `,
  styleUrl: './modes.page.scss',
})
export class ModesPage {
  protected readonly gs = inject(GameStateService);
  protected readonly i18n = inject(I18nService);
  private readonly base = inject(DOCUMENT).baseURI;
  private readonly legends = inject(LegendsService);
  private readonly story = inject(StoryService);
  private readonly lessons = loadTutorialProgress(inject(PersistentStore));
  private readonly records = loadChallengeRecords(inject(PersistentStore));
  protected readonly title = computed(() => this.i18n.pick('Spielmodi', 'Game modes'));
  protected readonly doors = computed(() => doorsOf({ legends: this.legends.state(), story: this.story.story(), lessons: this.lessons, records: this.records }));

  protected say([de, en]: Words): string { return this.i18n.pick(de, en); }
  protected url(name: string): string { return new URL(`assets/menu/rooms/corridor/${name}.webp`, this.base).href; }
  protected mask(name: string, part = '-club'): string { return `url("${this.url(name + part)}")`; }
}
