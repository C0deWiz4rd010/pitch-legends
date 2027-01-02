import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { HOUSE_RULES } from '../../data/story-mode/year-words';
import type { StoryState, Waiting } from '../../models/story-mode.model';
import { POINTS_TO_RISE } from '../../core/story/year';
import { KIT } from '../../shared/kit/kit';
import { StoryFaceComponent } from './face.component';
import { endingOf } from './scene-source';
import { StoryView } from './story-view';

/** The last day of a school year, and the last page after five of them. */
@Component({
  selector: 'app-story-ending',
  imports: [KIT, StoryFaceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="end" aria-labelledby="end-title">
      @if (ending(); as end) {
        <p class="eyebrow">{{ view.text('Fünf Schuljahre', 'Five school years') }}</p>
        <h2 id="end-title" class="kit-sign">{{ view.pair(end.title) }}</h2>
        @for (line of end.lines; track $index) { <div class="line">@if (line[0] !== 'tell') { <app-story-face [face]="view.face(story(), line[0], [])" [size]="76" /> }<p>{{ view.fill(story(), view.text(line[1], line[2]), []) }}</p></div> }
        <h3>{{ view.text('Was aus ihnen wurde', 'What became of them') }}</h3>
        @for (line of end.after; track line.who) { <div class="line"><app-story-face [face]="view.face(story(), $any(line.who), [])" [size]="76" /><p>{{ view.fill(story(), view.pair(line.text), []) }}</p></div> }
        <p class="sum">{{ sum() }}</p>
        <div class="go"><button type="button" appBand data-testid="story-next" (click)="goOn.emit()"><span>{{ view.text('Weiterlernen', 'Stay another year') }}</span></button></div>
        <p class="dim">{{ view.text('Ab jetzt kommt jedes Jahr eine Hausregel dazu. Die erste: ', 'From now on every year adds a house rule. The first: ') }}{{ view.pair(rules[0].text) }}</p>
      } @else {
        <p class="eyebrow">{{ view.text('Zeugnistag', 'Report day') }}</p>
        <h2 id="end-title" class="kit-sign">{{ view.text('Jahr', 'Year') }} {{ story().year }}: {{ view.year(story()) }}</h2>
        <p class="sum">{{ sum() }}</p>
        <p>{{ verdict() }}</p>
        <p>{{ view.text('Über den Sommer bleiben: die Leute, was ihr gebaut habt, und alles, was einer gelernt hat. Die Fundsachen gehen zurück ins Fundbüro.', 'What stays over the summer: the people, what you built, and everything anybody has learnt. The finds go back to lost property.') }}</p>
        <div class="go"><button type="button" appBand data-testid="story-next" (click)="goOn.emit()"><span>{{ view.text('Nach den Ferien', 'After the holidays') }}</span></button></div>
      }
    </section>
  `,
  styles: `
    :host { display: block; container: end / inline-size; }
    .end { max-width: 760px; margin: 0 auto; font: 400 17px/1.55 var(--font-read); }
    .eyebrow { margin: 0 0 4px; font: 400 20px/1.1 var(--font-sign); color: var(--on-wall-dim); }
    h2 { margin-bottom: 18px; font-size: 40px; }
    h3 { margin: 34px 0 14px; font: 400 27px/1.1 var(--font-sign); }
    p { margin: 0 0 14px; line-height: inherit; text-wrap: pretty; }
    .line { display: flex; align-items: center; gap: 18px; margin-bottom: 16px; p { margin: 0; } app-story-face { --wide: 64px; } }
    .sum { font-weight: 600; }
    .dim { margin-top: 16px; color: var(--on-wall-dim); }
    .go { margin-top: 28px; text-align: right; }
    @container end (max-width: 520px) { .end { font-size: 16px; } h2 { font-size: 30px; } .go { text-align: center; } }
  `,
})
export class StoryEndingComponent {
  protected readonly view = inject(StoryView);
  readonly story = input.required<StoryState>();
  readonly item = input.required<Waiting>();
  readonly goOn = output<void>();
  protected readonly rules = HOUSE_RULES;
  protected readonly ending = computed(() => { const item = this.item(); return item.is === 'ending' ? endingOf(this.story(), item.ending) : null; });
  protected readonly sum = computed(() => {
    const s = this.story(), all = this.item().is === 'ending', games = s.records.filter((r) => all || r.year === s.year), won = games.filter((g) => g.won).length, cups = s.trophies.filter((t) => t.place === 1 && (all || t.year === s.year)).length;
    return this.view.text(`${games.length} Spiele, ${won} Siege, ${cups} ${cups === 1 ? 'Pokal' : 'Pokale'}${all ? '' : `, ${s.points} Punkte`}.`, `${games.length} matches, ${won} wins, ${cups} ${cups === 1 ? 'cup' : 'cups'}${all ? '' : `, ${s.points} points`}.`);
  });
  protected readonly verdict = computed(() => {
    const s = this.story(), item = this.item(), t = this.view.text.bind(this.view);
    if (item.is !== 'yearEnd') return '';
    if (item.up) { const next = this.view.tier((s.tier + 1) as never); return item.served ? t(`Keine ${POINTS_TO_RISE} Punkte, aber zwei Jahre Geduld. Das Schulamt will euch woanders sehen: nächstes Jahr ${next}.`, `Not ${POINTS_TO_RISE} points, but two years of patience. The education office wants you elsewhere: next year, ${next.toLowerCase()}.`) : t(`Das reicht. Nächstes Jahr geht es gegen die Schulen der Stufe ${next}.`, `That will do. Next year you face the schools of the ${next.toLowerCase()}.`); }
    return s.tier === 4 ? t('Höher geht es nicht. Nur noch besser.', 'There is nothing higher. Only better.') : t(`${POINTS_TO_RISE} Punkte hätten gereicht. Ihr bleibt, wo ihr seid. Das kann die Endstation.`, `${POINTS_TO_RISE} points would have done it. You stay where you are. The last stop knows how.`);
  });
}
