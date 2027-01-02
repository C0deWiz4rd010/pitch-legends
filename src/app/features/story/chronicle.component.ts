import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import type { ChronicleEntry, StoryState } from '../../models/story-mode.model';
import type { Tier } from '../../core/schoolworld/world';
import { PARTS } from '../../core/story/year';
import { KIT } from '../../shared/kit/kit';
import { StorySceneComponent, SceneItem } from './scene.component';
import { sceneOfItem } from './scene-source';
import { StoryView } from './story-view';

interface Entry { key: number; text: string; scene?: SceneItem }

/** Everything that has happened. Each scene can be read again, word for word, with the answer that was given. */
@Component({
  selector: 'app-story-chronicle',
  imports: [KIT, StorySceneComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="chronicle-title">
      <h2 id="chronicle-title" class="kit-sign">{{ view.text('Das Klassenbuch', 'The class register') }}</h2>
      @if (cups().length) { <ul class="cups">@for (cup of cups(); track $index) { <li [class.first]="cup.place === 1"><b class="kit-num">{{ cup.place }}.</b><span>{{ cup.name }}</span><small>{{ cup.when }}</small></li> }</ul> }
      @if (years().length > 1) { <div class="kit-picks" role="group" [attr.aria-label]="view.text('Schuljahr', 'School year')">@for (one of years(); track one) { <button type="button" appPick [chosen]="year() === one" (click)="chosen.set(one)"><span>{{ view.text('Jahr', 'Year') }} {{ one }}</span></button> }</div> }
      @for (part of parts(); track part.name) {
        <h3>{{ part.name }}</h3>
        <ol>
          @for (entry of part.entries; track entry.key) {
            <li>
              @if (entry.scene; as scene) {
                <button type="button" appChalk [attr.aria-expanded]="open() === entry.key" (click)="open.set(open() === entry.key ? -1 : entry.key)"><span>{{ entry.text }}</span></button>
                @if (open() === entry.key) { <div class="again"><app-story-scene [story]="story()" [item]="scene" [again]="true" /></div> }
              } @else { <span>{{ entry.text }}</span> }
            </li>
          }
        </ol>
      }
    </section>
  `,
  styles: `
    :host { display: block; font: 400 16px/1.45 var(--font-read); }
    h2 { font-size: 30px; }
    h3 { margin: 22px 0 6px; font: 400 24px/1.1 var(--font-sign); }
    ol { display: grid; gap: 2px; margin: 0; padding: 0; list-style: none; }
    li > span { display: block; padding: 7px 6px; }
    ol button { text-align: left; }
    .again { margin: 8px 0 24px; padding: 18px 0 10px; border-block: 2px dashed var(--chalk-faint); }
    .cups { display: flex; flex-wrap: wrap; gap: 10px 14px; margin: 14px 0; padding: 0; list-style: none; }
    .cups li { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 10px; align-items: baseline; padding: 8px 14px 9px; color: #16262b; background: #d9cfb4; }
    .cups li.first { background: #ffd06b; }
    .cups li > span { padding: 0; font-weight: 600; }
    .cups small { grid-column: 2; font-size: 14px; }
    .cups b { font-size: 26px; line-height: 1; }
  `,
})
export class StoryChronicleComponent {
  protected readonly view = inject(StoryView);
  readonly story = input.required<StoryState>();
  protected readonly chosen = signal<number | null>(null);
  protected readonly open = signal(-1);
  protected readonly years = computed(() => [...new Set(this.story().chronicle.map((entry) => entry.year))]);
  protected readonly year = computed(() => this.chosen() ?? this.story().year);
  protected readonly cups = computed(() => this.story().trophies.map((t) => ({ place: t.place, name: this.view.pair(t.cup), when: `${this.view.text('Jahr', 'Year')} ${t.year}, ${this.view.part(t.part)}, ${this.view.tier(t.tier as Tier)}` })).reverse());
  protected readonly parts = computed(() => PARTS.map((part) => ({ name: this.view.part(part), entries: this.story().chronicle.map((entry, key) => ({ entry, key })).filter(({ entry }) => entry.year === this.year() && entry.part === part).map(({ entry, key }) => this.entry(entry, key)) })).filter((part) => part.entries.length));

  private entry(entry: ChronicleEntry, key: number): Entry {
    if (!entry.scene) return { key, text: entry.text ? this.view.pair(entry.text) : '' };
    const cast = entry.cast ?? [], scene = sceneOfItem(entry.scene);
    return { key, text: this.view.fill(this.story(), this.view.pair(scene.title), cast, entry.school), scene: { is: 'scene', scene: entry.scene, cast, school: entry.school, picked: entry.picked, luck: entry.luck } };
  }
}
