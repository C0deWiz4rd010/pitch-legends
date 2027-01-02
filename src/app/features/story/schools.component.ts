import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import type { StoryState } from '../../models/story-mode.model';
import { Tier, School, TIERS, neighbours } from '../../core/schoolworld/world';
import { strengthOf } from '../../core/story/year';
import { harder } from '../../core/story/engine';
import { StoryService } from '../../core/services/story.service';
import { ClubCrestComponent } from '../../shared/components/club-crest.component';
import { KIT } from '../../shared/kit/kit';
import { StoryView } from './story-view';

/** All schools of the world, step by step up the ladder. Everything a map shows is here in words. */
@Component({
  selector: 'app-story-schools',
  imports: [KIT, ClubCrestComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="schools-title">
      <h2 id="schools-title" class="kit-sign">{{ view.text('Die Schulen', 'The schools') }}</h2>
      <div class="kit-picks" role="group" [attr.aria-label]="view.text('Stufe', 'Step')">@for (one of tiers; track one) { <button type="button" appPick [chosen]="tier() === one" (click)="chosen.set(one)"><span>{{ view.tier(one) }}</span></button> }</div>
      <p class="dim">{{ where() }}</p>
      <ul>
        @for (row of rows(); track row.school.id) {
          <li>
            <app-club-crest [team]="view.side(row.school)" [size]="62" />
            <div>
              <h3>{{ view.both(row.school.name) }}</h3>
              <p class="line">{{ row.facts }}</p>
              <p><b>{{ row.school.captain.firstName }} {{ row.school.captain.lastName }}</b> {{ view.both(row.school.captain.line) }}.</p>
              <p>{{ view.both(row.school.said[0]) }} {{ view.both(row.school.said[2]) }}@if (row.known) { {{ ' ' + view.both(row.school.said[1]) }} }</p>
              @if (row.games) { <p class="games">{{ row.games }}</p> }
            </div>
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    :host { display: block; container: schools / inline-size; font: 400 16px/1.45 var(--font-read); }
    h2 { font-size: 30px; }
    .kit-picks { margin: 10px 0 4px; }
    .dim { margin: 4px 0 0; color: var(--on-wall-dim); line-height: inherit; }
    ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr)); gap: 16px 20px; margin: 16px 0 0; padding: 0; list-style: none; }
    li { display: flex; align-items: flex-start; gap: 16px; padding: 16px 18px; color: var(--paper-ink); background: linear-gradient(112deg, #fbf4e2, #e9dcbc); border-radius: 4px; box-shadow: 1px 4px 7px rgb(2 9 13 / 34%); }
    li > div { min-width: 0; }
    h3 { margin: 0; font: 400 23px/1.06 var(--font-sign); overflow-wrap: break-word; }
    p { margin: 5px 0 0; line-height: inherit; text-wrap: pretty; }
    .line, .games { font-weight: 600; }
    @container schools (max-width: 420px) { li { display: block; padding: 13px; } li app-club-crest { float: left; margin: 0 12px 4px 0; } }
    :host-context(body.high-contrast) li { color: #000508; background: #fff; border: 2px solid #000508; }
  `,
})
export class StorySchoolsComponent {
  protected readonly view = inject(StoryView);
  private readonly service = inject(StoryService);
  readonly story = input.required<StoryState>();
  protected readonly tiers = TIERS;
  protected readonly chosen = signal<Tier | null>(null);
  protected readonly tier = computed(() => this.chosen() ?? this.story().tier);
  protected readonly where = computed(() => {
    const world = this.service.world()!, t = this.view.text.bind(this.view);
    return { 1: t(`${world.district.de}, ${world.city}. Mit dem Rad.`, `${world.district.en}, ${world.city}. By bike.`), 2: t(`${world.city}. Mit der Straßenbahn.`, `${world.city}. By tram.`), 3: t(`${world.region}. Mit dem Bus, mit Gesang.`, `${world.region}. By coach, with singing.`), 4: t(`${world.country}. Mit dem Nachtzug und belegten Broten.`, `${world.country}. By night train, with sandwiches.`) }[this.tier()];
  });
  protected readonly rows = computed(() => this.service.world()!.schools.filter((s) => s.tier === this.tier()).sort((a, b) => a.km - b.km).map((school) => this.row(this.story(), school)));

  private row(s: StoryState, school: School) {
    const t = this.view.text.bind(this.view), known = s.known.includes(school.id), games = s.records.filter((r) => r.schoolId === school.id), won = games.filter((g) => g.won).length, drawn = games.filter((g) => g.drawn).length;
    const km = this.view.text(String(school.km).replace('.', ','), String(school.km)), part = s.part;
    return {
      school, known,
      facts: [`${km} km`, neighbours(school) ? t('Nachbarn', 'neighbours') : '', t(`Stärke ${strengthOf(school, s.tier, part, harder(s, school.id))}`, `rating ${strengthOf(school, s.tier, part, harder(s, school.id))}`), known ? this.view.style(school.style).name : t('Spielweise unbekannt', 'style unknown')].filter((x) => x).join(' · '),
      games: games.length ? `${t('Bisher', 'So far')}: ${[[won, t('gewonnen', 'won')], [drawn, t('unentschieden', 'drawn')], [games.length - won - drawn, t('verloren', 'lost')]].filter(([n]) => n).map(([n, word]) => `${n} ${word}`).join(', ')}` : '',
    };
  }
}
