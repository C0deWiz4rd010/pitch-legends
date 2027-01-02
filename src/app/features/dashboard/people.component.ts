import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { answerPeople, rivalOf } from '../../core/career/people';
import type { Pair } from '../../core/career/people-log';
import { ARC_MORALE, arcQuestion, openArc } from '../../core/career/story-arcs';
import { GameStateService } from '../../core/services/game-state.service';
import { I18nService } from '../../core/services/i18n.service';
import { IconComponent } from '../../shared/components/icon.component';
import { KIT } from '../../shared/kit/kit';
import { KitDialog } from '../../shared/kit/sheet';
import { ModalDirective } from '../../shared/modal.directive';

/** On the slip before kick-off: whoever wants an answer, what was promised, and the man on the other side everybody is talking about. */
@Component({
  selector: 'app-people',
  imports: [KIT, KitDialog, ModalDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (asked(); as q) {
      <button appThing="row" type="button" class="ask" data-testid="people-question" aria-haspopup="dialog" (click)="open.set(true)"><app-icon name="mail" /><span>{{ text(q.who + ' will etwas von dir', q.who + ' wants something') }}</span><app-icon name="next" /></button>
      <dialog appSheet="note" appModal [appModalOpen]="open()" (dismiss)="open.set(false)" (cancel)="$event.preventDefault(); open.set(false)" aria-labelledby="people-title">
        <h2 id="people-title">{{ pick(q.title) }}</h2>
        <p>{{ pick(q.ask) }}</p>
        <p class="deal">{{ text('Es geht um', 'The deal') }}: {{ pick(q.deal) }}.</p>
        <div class="answers">
          <button appTape type="button" data-testid="people-yes" (click)="answer(true)"><span>{{ pick(q.yes) }}</span></button>
          <p>{{ text('Moral jetzt +' + morale.yes + ', gehalten noch +' + morale.kept + ', gebrochen ' + minus(morale.broken), 'Morale +' + morale.yes + ' now, +' + morale.kept + ' more if kept, ' + minus(morale.broken) + ' if broken') }}</p>
          <button appTape type="button" data-testid="people-no" (click)="answer(false)"><span>{{ pick(q.no) }}</span></button>
          <p>{{ text('Moral ' + minus(morale.no) + ', und damit ist es erledigt', 'Morale ' + minus(morale.no) + ', and that is that') }}</p>
        </div>
        <div class="kit-actions"><button appChalk type="button" (click)="open.set(false)"><span>{{ text('Später', 'Later') }}</span></button></div>
      </dialog>
    }
    @if (promise(); as p) { <p class="line" tabindex="-1" data-testid="people-promise"><b>{{ text('Versprochen', 'Promised') }}:</b> {{ p }}</p> }
    @if (rival(); as r) { <p class="line" tabindex="-1" data-testid="people-rival"><b>{{ r.rival.name }}:</b> {{ pick(r.text) }}</p> }
  `,
  styles: `
    :host { display: block; }
    :host:empty { display: none; }
    /* A row of the kit, written on paper instead of on the wall. */
    .ask { --on-wall: currentcolor; --chalk-faint: #16303a55; --ring-gap: -3px; width: 100%; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 11px; min-height: 46px; padding: 4px 6px; }
    .ask span { font-size: 1.07em; font-weight: 600; line-height: 1.2; }
    .ask app-icon { width: 22px; height: 22px; }
    .ask app-icon:first-child { color: #a3253a; }
    .ask app-icon:last-child { width: 15px; height: 15px; }
    .line { margin: 0; padding: 7px 2px; border-bottom: 1.5px solid #16303a55; line-height: 1.25; overflow-wrap: break-word; }
    .deal { font-weight: 600; }
    /* The chalk ring of the focus reaches 9px beyond its tape and must not cross the line below. */
    .answers { display: grid; justify-items: start; gap: 10px; margin-top: 20px; }
    .answers button { max-width: 100%; height: auto; white-space: normal; text-align: left; }
    .answers p { margin: 0 0 10px; padding-left: 4px; }
    /* A phone lying down: the two answers side by side, each with what it costs, so that none is below the fold. */
    @media (min-width: 640px) and (max-height: 500px) {
      dialog { max-width: min(94vw, 760px); }
      .answers { grid-template: auto auto / 1fr 1fr; grid-auto-flow: column; column-gap: 26px; margin-top: 14px; }
      .answers p { margin-bottom: 0; }
    }
  `,
})
export class PeopleComponent {
  private readonly gs = inject(GameStateService);
  private readonly i18n = inject(I18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly morale = ARC_MORALE;
  protected readonly open = signal(false);
  protected pick(pair: Pair): string { return this.i18n.pick(pair[0], pair[1]); }
  protected text(de: string, en: string): string { return this.i18n.pick(de, en); }
  protected minus(value: number): string { return `\u2212${Math.abs(value)}`; }

  private readonly arc = computed(() => openArc(this.gs.game()?.arcs ?? []));
  protected readonly asked = computed(() => {
    const arc = this.arc();
    return arc?.stage === 'asked' ? { who: arc.name, ...arcQuestion(arc) } : null;
  });
  protected readonly promise = computed(() => {
    const arc = this.arc();
    if (arc?.stage !== 'promised') return null;
    const left = arc.within - arc.played, who = arc.other ? this.text(`${arc.name} und ${arc.other} zusammen`, `${arc.name} and ${arc.other} together`) : arc.name;
    return this.text(`${who}, ${arc.have} von ${arc.need} Startelfeinsätzen, noch ${left} ${left === 1 ? 'Spiel' : 'Spiele'} Zeit`, `${who}, ${arc.have} of ${arc.need} starts, ${left} ${left === 1 ? 'match' : 'matches'} to go`);
  });
  protected readonly rival = computed(() => {
    const game = this.gs.game(), next = this.gs.nextFixture();
    return game && next ? rivalOf(game, next.homeTeamId === game.clubId ? next.awayTeamId : next.homeTeamId) : null;
  });
  protected answer(yes: boolean): void {
    this.open.set(false);
    this.gs.mutate((draft) => answerPeople(draft, yes));
    // The question and the dialog are gone now; without this the focus would fall back to the top of the page.
    afterNextRender(() => this.focusAfterAnswer(), { injector: this.injector });
  }
  /** The promise, if one was given; otherwise the next thing below these lines that can be worked. */
  private focusAfterAnswer(): void {
    const host = this.host.nativeElement;
    const next = (): HTMLElement | undefined => [...host.ownerDocument.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')]
      .find((one) => !host.contains(one) && host.compareDocumentPosition(one) & Node.DOCUMENT_POSITION_FOLLOWING && one.getClientRects().length > 0);
    (host.querySelector<HTMLElement>('[data-testid="people-promise"]') ?? next() ?? host.querySelector<HTMLElement>('[tabindex]'))?.focus();
  }
}
