import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import type { PlayerArchetype } from '../../models/player.model';
import { HOME_SCHOOL, RIVAL_SCHOOL } from '../../data/story-mode/written-schools';
import { ENDINGS } from '../../data/story-mode/endings';
import { personSpec } from '../../data/story-mode/people';
import { attributeName } from '../../shared/attribute-name';
import { I18nService } from '../../core/services/i18n.service';
import { NewStory } from '../../core/story/engine';
import { playerOf } from '../../core/story/squad';
import { StoryService } from '../../core/services/story.service';
import { ClubCrestComponent } from '../../shared/components/club-crest.component';
import { KIT, KIT_FORMS } from '../../shared/kit/kit';
import { StoryFaceComponent } from './face.component';
import { StoryView } from './story-view';

const ROLES: readonly { id: PlayerArchetype; name: [string, string]; text: [string, string]; up: string; down: string }[] = [
  { id: 'finisher', name: ['Der Vollstrecker', 'The finisher'], text: ['Steht, wo der Ball hinkommt.', 'Stands where the ball will be.'], up: 'shooting', down: '' },
  { id: 'speedster', name: ['Der Sprinter', 'The sprinter'], text: ['Kommt zuerst an. Manchmal ohne Ball.', 'Gets there first. Sometimes without the ball.'], up: 'pace', down: 'shooting' },
  { id: 'creator', name: ['Der Trickser', 'The trickster'], text: ['Nimmt den langen Weg, mitten durch.', 'Takes the long way, straight through.'], up: 'dribbling', down: 'shooting' },
];

/** The stamp: who you are and at which last stop you wake up. */
@Component({
  selector: 'app-story-begin',
  imports: [KIT, KIT_FORMS, ClubCrestComponent, StoryFaceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './begin.component.html',
  styleUrl: './begin.component.scss',
})
export class StoryBeginComponent {
  protected readonly view = inject(StoryView);
  private readonly service = inject(StoryService);
  private readonly i18n = inject(I18nService);
  readonly start = output<Omit<NewStory, 'run' | 'now'>>();

  private readonly hero = personSpec('hero')!;
  protected readonly firstName = signal(this.hero.firstName);
  protected readonly lastName = signal(this.hero.lastName);
  protected readonly archetype = signal<PlayerArchetype>('finisher');
  protected readonly word = signal(this.service.freshWord());
  protected readonly onlyFootball = signal(false);
  protected readonly home = HOME_SCHOOL;
  protected readonly past = this.service.past;
  protected readonly roles = computed(() => ROLES.map((role) => ({ id: role.id, name: this.view.pair(role.name), text: this.view.pair(role.text), change: role.down ? `${attributeName(role.up, this.i18n.locale())} +8, ${attributeName(role.down, this.i18n.locale())} −5` : `${attributeName(role.up, this.i18n.locale())} ${Math.round(playerOf(this.hero, 1).attributes.shooting)}` })));
  protected readonly face = computed(() => ({ name: '', role: '', player: playerOf(this.hero, 1), team: this.view.ourKit() }));
  /** A look at the neighbourhood the word makes, before anything is decided. */
  protected readonly neighbours = computed(() => this.service.worldOf(this.word().trim() || 'ENDSTATION').schools.filter((s) => s.tier === 1).sort((a, b) => a.km - b.km).map((school) => ({ school, rival: school.id === RIVAL_SCHOOL })));
  protected readonly found = computed(() => { const seen = new Set(this.past().map((p) => p.ending)); return ENDINGS.map((e) => ({ id: e.id, title: seen.has(e.id) ? this.view.pair(e.title) : '', hint: this.view.pair(e.hint) })); });
  protected readonly ready = computed(() => this.firstName().trim().length > 0 && this.lastName().trim().length > 0 && this.word().trim().length > 0);

  protected shuffle(): void { this.word.set(this.service.freshWord()); }
  protected go(): void { if (this.ready()) this.start.emit({ word: this.word(), firstName: this.firstName(), lastName: this.lastName(), archetype: this.archetype(), onlyFootball: this.onlyFootball() }); }
  protected value(event: Event): string { return (event.target as HTMLInputElement).value; }
}
