import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Team } from '../../models/team.model';
import { I18nService } from '../../core/services/i18n.service';
import { ClubCrestComponent } from '../../shared/components/club-crest.component';
import { KIT } from '../../shared/kit/kit';
import { Line } from '../dashboard/remarks';
import { Slot } from './week';

/** One thing on the line. `facts` stand below each other on the cloth and are all that has to be known to compare two days. */
export interface Hung {
  short: Line;
  long: Line;
  slot?: Slot;
  state: 'open' | 'planned' | 'done' | 'match' | 'rest';
  title: string;
  facts: readonly { text: string; tone?: 'high' | 'over' | 'missing' }[];
  other?: Team;
}

/** The week is a washing line: seven days, and on three of them hangs a bib for a session. */
@Component({
  selector: 'app-week-line',
  imports: [...KIT, ClubCrestComponent, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg class="rope" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path d="M0 1Q50 13 100 1" /></svg>
    <ol>
      @for (day of days(); track day.long[0]) {
        <li [class]="day.state" [style.--i]="$index">
          @if (day.slot !== undefined && day.state !== 'done') {
            <button type="button" appThing class="session-card" [class.empty]="day.state === 'open'" [chosen]="selected() === day.slot" (click)="chosen.emit(day.slot)" (dragover)="hold($event)" (drop)="release($event, day.slot)">
              <span class="cloth" [class.drop]="dragging()"></span><ng-container [ngTemplateOutlet]="writing" [ngTemplateOutletContext]="{ $implicit: day }" />
            </button>
          } @else {
            <div [class]="day.state === 'done' ? 'session-card completed' : 'hung'"><span class="cloth"></span><ng-container [ngTemplateOutlet]="writing" [ngTemplateOutletContext]="{ $implicit: day }" /></div>
          }
        </li>
      }
    </ol>
    <ng-template #writing let-day>
      <span class="day"><span aria-hidden="true">{{ pick(day.short) }}</span><span class="kit-sr">{{ pick(day.long) }}: </span></span>
      @if (day.other) { <app-club-crest [team]="day.other" [size]="38" aria-hidden="true" /> }
      <b>{{ day.title }}</b>
      @for (fact of day.facts; track $index) { <small [attr.data-tone]="fact.tone">{{ fact.text }}</small> }
    </ng-template>
  `,
  styleUrl: './week-line.component.scss',
})
export class WeekLineComponent {
  private readonly i18n = inject(I18nService);
  readonly days = input.required<readonly Hung[]>();
  readonly selected = input.required<Slot>();
  /** A drill is in the air and may be let go over a bib. */
  readonly dragging = input(false);
  readonly chosen = output<Slot>();
  readonly dropped = output<{ slot: Slot; event: DragEvent }>();
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    // Where the line is longer than the window, the day somebody works on hangs in the middle.
    effect(() => {
      const index = this.days().findIndex((day) => day.slot === this.selected()), line = this.element.querySelector<HTMLElement>('ol');
      const day = line?.children[index] as HTMLElement | undefined;
      if (line && day) line.scrollLeft = day.offsetLeft - (line.clientWidth - day.offsetWidth) / 2;
    });
  }

  protected pick(line: Line): string { return this.i18n.pick(line[0], line[1]); }
  protected hold(event: DragEvent): void { if (this.dragging()) event.preventDefault(); }
  protected release(event: DragEvent, slot: Slot): void { event.preventDefault(); this.dropped.emit({ slot, event }); }
}
