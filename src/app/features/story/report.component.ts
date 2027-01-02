import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import type { StoryState, Waiting } from '../../models/story-mode.model';
import { KIT } from '../../shared/kit/kit';
import { StoryFaceComponent } from './face.component';
import { StoryView } from './story-view';

/** The front page of the college paper. Everything on it really happened in the match. */
@Component({
  selector: 'app-story-report',
  imports: [KIT, StoryFaceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="paper" aria-labelledby="report-title">
      <p class="head"><b>{{ view.text('Der Anschluss', 'The Connection') }}</b><span>{{ view.text('Schülerzeitung, erscheint bei Bedarf', 'College paper, appears when needed') }}</span></p>
      <h2 id="report-title">{{ view.pair(item().text) }}</h2>
      <p class="score"><span>{{ names()[0] }}</span><b class="kit-num">{{ score() }}</b><span>{{ names()[1] }}</span></p>
      @if (facts().shootout; as pens) { <p class="pens">{{ pens === 'won' ? view.text('Im Elfmeterschießen gewonnen', 'Won on penalties') : view.text('Im Elfmeterschießen verloren', 'Lost on penalties') }}</p> }
      <div class="columns">
        @if (best(); as best) { <figure><app-story-face [face]="best" [size]="150" /><figcaption>{{ view.text('Mann des Spiels', 'Man of the match') }}: {{ best.name }}</figcaption></figure> }
        <div class="text">
          @if (goals().length) { <p><b>{{ view.text('Tore', 'Goals') }}</b> {{ goals().join(', ') }}</p> }
          @if (before(); as before) { <p><b>{{ before }}</b></p> }
          @if (extras().length) { <p>{{ extras().join(' ') }}</p> }
          <h3>{{ view.text('Was bleibt', 'What remains') }}</h3>
          <ul>@for (change of changes(); track $index) { <li>{{ change }}</li> } @empty { <li>{{ view.text('Müde Beine.', 'Tired legs.') }}</li> }</ul>
        </div>
      </div>
    </article>
    <p class="go"><button type="button" appBand data-testid="story-next" (click)="done.emit()"><span>{{ view.text('Weiter', 'Go on') }}</span></button></p>
  `,
  styles: `
    :host { display: block; container: report / inline-size; }
    .paper { max-width: 760px; margin: 0 auto; padding: 22px 30px 28px; color: #1a2326; background: linear-gradient(112deg, #f4eee0, #ddd3bc); box-shadow: 2px 6px 14px rgb(2 9 13 / 45%); transform: rotate(calc(-.5deg * var(--tilt))); font: 400 16px/1.5 var(--font-read); }
    .head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0 18px; margin: 0; padding-bottom: 6px; border-bottom: 4px double #1a2326; font-size: 14px; }
    .head b { font: 400 30px/1.1 var(--font-sign); }
    h2 { margin: 18px 0 8px; font: 400 clamp(26px, 6.4cqw, 44px) / 1.04 var(--font-sign); letter-spacing: .005em; text-wrap: balance; overflow-wrap: break-word; hyphens: auto; }
    .score { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 16px; margin: 14px 0 0; padding: 6px 0; border-block: 1.5px solid #1a2326; font-weight: 600; font-size: 17px; }
    .score span:last-child { text-align: right; }
    .score b { font-size: 46px; line-height: 1; padding-top: 5px; }
    .pens { margin: 6px 0 0; text-align: center; font-weight: 600; }
    .columns { display: flex; gap: 26px; margin-top: 18px; }
    figure { flex: none; width: 170px; margin: 0; app-story-face { --wide: 150px; filter: grayscale(1) contrast(1.05); } figcaption { margin-top: 10px; font-size: 14px; line-height: 1.35; } }
    .text { min-width: 0; p { margin: 0 0 8px; line-height: inherit; } b { font-weight: 600; } }
    h3 { margin: 12px 0 4px; font: 400 21px/1.1 var(--font-sign); }
    ul { margin: 0; padding-left: 1.1em; }
    .go { max-width: 760px; margin: 30px auto 0; text-align: right; }
    @container report (max-width: 520px) { .paper { padding: 16px 16px 20px; } .columns { display: grid; gap: 16px; } figure { width: auto; app-story-face { --wide: 104px; } } .score b { font-size: 36px; } .go { text-align: center; } }
    @container report (max-width: 380px) { .score { grid-template-columns: minmax(0, 1fr); gap: 0; text-align: center; } .score span:last-child { text-align: center; } }
    :host-context(body.high-contrast) .paper { color: #000508; background: #fff; border: 2px solid #000508; }
  `,
})
export class StoryReportComponent {
  protected readonly view = inject(StoryView);
  readonly story = input.required<StoryState>();
  readonly item = input.required<Extract<Waiting, { is: 'report' }>>();
  readonly done = output<void>();
  protected readonly facts = computed(() => this.item().facts);
  protected readonly names = computed(() => { const sides = [this.view.call('home'), this.view.call(this.item().match.schoolId)]; return this.item().match.home ? sides : sides.reverse(); });
  protected readonly score = computed(() => { const { goals, against } = this.facts(), dash = this.view.text(':', '–'); return this.item().match.home ? `${goals}${dash}${against}` : `${against}${dash}${goals}`; });
  protected readonly best = computed(() => (this.facts().best && this.view.man(this.story(), this.facts().best!) ? this.view.face(this.story(), this.facts().best as never, []) : null));
  /** What the others put into their own goal. */
  private readonly gifts = computed(() => {
    const count = this.facts().forfeit ? 0 : this.facts().goals - this.facts().scorers.length;
    return count < 1 ? [] : [count === 1 ? this.view.text('ein Eigentor von drüben', 'one own goal from the other side') : this.view.text(`${count} Eigentore von drüben`, `${count} own goals from the other side`)];
  });
  protected readonly goals = computed(() => this.facts().scorers.map((goal) => `${this.view.first(this.story(), goal.id)} ${goal.minute}’`).concat(this.gifts()));
  protected readonly before = computed(() => this.view.meeting(this.story(), this.item().match.schoolId));
  protected readonly extras = computed(() => {
    const f = this.facts(), v = this.view, s = this.story(), out: string[] = [];
    if (f.ownGoals) out.push(f.ownGoals === 1 ? v.text('Ein Gegentor haben wir selbst gemacht.', 'One of theirs we scored ourselves.') : v.text(`${f.ownGoals} Gegentore haben wir selbst gemacht.`, `${f.ownGoals} of theirs we scored ourselves.`));
    if (f.cleanSheet) out.push(v.text('Hinten stand die Null.', 'A clean sheet.'));
    for (const id of f.reds) out.push(v.text(`Rot für ${v.first(s, id)}.`, `Red card for ${v.first(s, id)}.`));
    if (f.missedPenalties) out.push(v.text('Ein Elfmeter ging daneben.', 'A penalty was missed.'));
    if (f.forfeit) out.push(v.text('Abgebrochen und am grünen Tisch gewertet.', 'Broken off and awarded.'));
    if (f.simulated) out.push(v.text('Ohne dich am Ball entschieden.', 'Decided without you on the ball.'));
    return out;
  });
  protected readonly changes = computed(() => this.item().changes.map((change) => this.view.change(this.story(), change)).filter((text) => text));
}
