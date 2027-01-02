import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { PRIZE_WORDS, RULE_WORDS } from '../../data/story-mode/year-words';
import type { Change, StoryState } from '../../models/story-mode.model';
import { Fixture, POINTS_TO_RISE, US, YEAR_POINTS, table } from '../../core/story/year';
import { KIT } from '../../shared/kit/kit';
import { SheetComponent } from '../../shared/kit/sheet';
import { StoryView } from './story-view';

interface Row { a: string; b: string; score: string; own: boolean; note: string }

/** The tournament of this part of the year: who plays whom, by which rule, and how it stands. */
@Component({
  selector: 'app-story-cup',
  imports: [KIT, SheetComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (story().tournament; as cup) {
      <section class="cup" aria-labelledby="cup-title">
        <p class="eyebrow">{{ view.tier(cup.tier) }} · {{ view.part(cup.part) }}</p>
        <h2 id="cup-title" class="kit-sign">{{ view.both(cup.name) }}</h2>
        @if (mode() === 'prize') {
          <p class="place"><b class="kit-num">{{ place() }}.</b> {{ view.text('Platz', 'place') }} · +{{ points() }} {{ view.text('Punkte, macht ' + story().points + ' in diesem Jahr', 'points, ' + story().points + ' this year') }}</p>
          @if (changes().length) { <ul class="changes">@for (text of changes(); track $index) { <li>{{ text }}</li> }</ul> }
        }
        <app-sheet kind="slate" class="board">
          @if (rows().length) {
            <h3>{{ view.text('Tabelle', 'Table') }}</h3>
            <table>
              <thead><tr><th scope="col"></th><th scope="col">{{ view.text('Schule', 'School') }}</th><th scope="col" class="kit-right">{{ view.text('Sp.', 'P') }}</th><th scope="col" class="kit-right">{{ view.text('Tore', 'Goals') }}</th><th scope="col" class="kit-right">{{ view.text('Pkt.', 'Pts') }}</th></tr></thead>
              <tbody>@for (row of rows(); track row.id) { <tr [class.kit-own]="row.id === us"><td class="kit-num">{{ $index + 1 }}</td><td>{{ view.call(row.id) }}</td><td class="kit-num kit-right">{{ row.played }}</td><td class="kit-num kit-right">{{ row.goals }}:{{ row.against }}</td><td class="kit-num kit-right">{{ row.points }}</td></tr> }</tbody>
            </table>
          }
          @for (round of rounds(); track round.name) {
            <h3>{{ round.name }}</h3>
            <ul class="games">@for (game of round.games; track $index) { <li [class.own]="game.own"><span>{{ game.a }}</span><b class="kit-num">{{ game.score }}</b><span>{{ game.b }}</span>@if (game.note) { <small>{{ game.note }}</small> }</li> }</ul>
          }
        </app-sheet>
        <dl class="facts">
          <div><dt>{{ rule().name }}</dt><dd>{{ rule().text }}</dd></div>
          @if (stronger(); as stronger) { <div><dt>{{ view.text('Die anderen', 'The others') }}</dt><dd>{{ stronger }}</dd></div> }
          <div><dt>{{ view.text('Preis', 'Prize') }}</dt><dd>{{ prize() }}</dd></div>
          <div><dt>{{ view.text('Aufstieg', 'Going up') }}</dt><dd>{{ scale() }}</dd></div>
        </dl>
        @if (mode() !== 'page') { <p class="go"><button type="button" appBand data-testid="story-next" (click)="done.emit()"><span>{{ mode() === 'draw' ? view.text('Auf geht’s', 'Here we go') : view.text('Weiter', 'Go on') }}</span></button></p> }
      </section>
    }
  `,
  styles: `
    :host { display: block; container: cup / inline-size; }
    .cup { max-width: 820px; margin: 0 auto; font: 400 16px/1.45 var(--font-read); }
    .eyebrow { margin: 0 0 4px; font: 400 20px/1.1 var(--font-sign); color: var(--on-wall-dim); }
    h2 { font-size: 36px; }
    .board { margin-top: 18px; }
    .board h3 { margin: 20px 0 6px; font-size: 21px; }
    .board h3:first-child { margin-top: 0; }
    .board tr.kit-own td { background: #f3f6ec; }
    .board td { overflow-wrap: break-word; hyphens: auto; }
    .games { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
    .games li { display: grid; grid-template-columns: minmax(0, 1fr) 74px minmax(0, 1fr); align-items: center; gap: 8px; padding: 5px 8px; }
    .games li.own { color: #07141b; background: #f3f6ec; font-weight: 600; }
    .games span:first-child { text-align: right; }
    .games b { text-align: center; font-size: 22px; padding-top: 3px; }
    .games small { grid-column: 1 / -1; text-align: center; font-size: 14px; }
    .facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 14px 26px; margin: 20px 0 0; }
    dt { font: 400 21px/1.1 var(--font-sign); }
    dd { margin: 3px 0 0; }
    .place { margin: 12px 0 0; font-size: 18px; }
    .place b { font-size: 44px; line-height: 1; color: var(--chalk); }
    .changes { display: flex; flex-wrap: wrap; gap: 8px 10px; margin: 12px 0 0; padding: 0; list-style: none; }
    .changes li { padding: 5px 12px 4px; font: 400 18px/1.25 var(--font-sign); color: #12231a; background: #cfe6b0; }
    .go { margin: 30px 0 0; text-align: right; }
    @container cup (max-width: 520px) { h2 { font-size: 27px; } .games li { grid-template-columns: minmax(0, 1fr) 58px minmax(0, 1fr); padding-inline: 2px; } .go { text-align: center; } }
    @container cup (max-width: 380px) {
      .games li { grid-template-columns: minmax(0, 1fr) auto; column-gap: 12px; padding-inline: 8px; }
      .games span { grid-column: 1; text-align: left; }
      .games span:first-child { grid-row: 1; text-align: left; }
      .games b { grid-area: 1 / 2 / 3 / 3; }
      .games small { text-align: left; }
      .board tr :nth-child(3) { display: none; }
    }
    :host-context(body.high-contrast) .board tr.kit-own td { background: #fff; }
  `,
})
export class StoryCupComponent {
  protected readonly view = inject(StoryView);
  protected readonly us = US;
  readonly story = input.required<StoryState>();
  readonly mode = input<'draw' | 'standings' | 'prize' | 'page'>('page');
  readonly place = input(0);
  readonly points = input(0);
  readonly gained = input<readonly Change[]>([]);
  readonly done = output<void>();

  private readonly plan = computed(() => this.story().tournament!);
  protected readonly rows = computed(() => (this.plan().mode === 'group' ? table(this.plan()) : []));
  protected readonly rule = computed(() => { const words = RULE_WORDS[this.plan().rule]; return { name: this.view.pair(words.name), text: this.view.pair(words.text) }; });
  /** Why the opponents are stronger or weaker than their school. */
  protected readonly stronger = computed(() => {
    const s = this.story(), t = this.view.text.bind(this.view), out: string[] = [];
    if (s.part === 'autumn') out.push(s.tier === 1 ? t('Im Herbst kommen die Kleinsten. Bis letztes Jahr wart ihr das.', 'In autumn the smallest turn up. Until last year that was you.') : t('Im Herbst kommen Schulen, die ihr schon hinter euch habt.', 'In autumn the schools you have left behind turn up.'));
    if (s.part === 'summer') out.push(t(`Im Sommer bringt jeder sein Bestes: +${this.plan().edge}.`, `In summer everybody brings his best: +${this.plan().edge}.`));
    if (s.idle) out.push(t(`Sie haben trainiert, während ihr frei hattet: +${s.idle}.`, `They trained while you took it easy: +${s.idle}.`));
    return out.join(' ');
  });
  protected readonly prize = computed(() => { const size = this.plan().teams.length, what = this.view.pair(PRIZE_WORDS[this.plan().prize]); return size === 8 ? this.view.text(`Endspiel erreicht: ${what}`, `Reach the final: ${what}`) : this.view.text(`Erster Platz: ${what}`, `First place: ${what}`); });
  protected readonly scale = computed(() => { const list = YEAR_POINTS[this.plan().teams.length].join(', '); return this.story().tier === 4 ? this.view.text(`Ihr seid ganz oben. Punkte nach Platz: ${list}.`, `You are at the top. Points by place: ${list}.`) : this.view.text(`Ab ${POINTS_TO_RISE} Punkten im Jahr geht es eine Stufe höher. Punkte nach Platz: ${list}.`, `${POINTS_TO_RISE} points in a year take you one step up. Points by place: ${list}.`); });
  protected readonly changes = computed(() => this.gained().filter((c) => c.what !== 'points').map((c) => this.view.change(this.story(), c)).filter((text) => text));
  protected readonly rounds = computed(() => {
    const plan = this.plan(), count = Math.max(...plan.fixtures.map((f) => f.round)) + 1;
    return Array.from({ length: count }, (_, round) => ({ name: this.roundName(round), games: plan.fixtures.filter((f) => f.round === round).sort((x, y) => (x.for ?? 0) - (y.for ?? 0)).map((f) => this.game(f)) }));
  });

  private roundName(round: number): string {
    const { mode } = this.plan(), t = this.view.text.bind(this.view);
    if (mode === 'group') return t(`${round + 1}. Spieltag`, `Round ${round + 1}`);
    return (mode === 'semis' ? [t('Halbfinale', 'Semi-finals'), t('Um die Plätze', 'For the places')] : [t('Viertelfinale', 'Quarter-finals'), t('Halbfinale', 'Semi-finals'), t('Um die Plätze', 'For the places')])[round];
  }

  private game(f: Fixture): Row {
    const t = this.view.text.bind(this.view), notes: string[] = [];
    if (f.for && f.round > 0) notes.push(f.for === 1 ? t('Endspiel', 'Final') : t(`um Platz ${f.for}`, `for place ${f.for}`));
    if (f.pens) notes.push(t(`${this.view.call(f.pens === 'a' ? f.a : f.b)} nach Elfmetern`, `${this.view.call(f.pens === 'a' ? f.a : f.b)} on penalties`));
    return { a: this.view.call(f.a), b: this.view.call(f.b), score: f.score ? `${f.score[0]}${t(':', '–')}${f.score[1]}` : '–', own: f.a === US || f.b === US, note: notes.join(', ') };
  }
}
