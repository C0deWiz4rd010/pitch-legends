import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, inject, input, linkedSignal, output, viewChild } from '@angular/core';
import type { StoryState, Waiting } from '../../models/story-mode.model';
import { sceneOfItem } from './scene-source';
import { KIT } from '../../shared/kit/kit';
import type { Line } from '../../core/story/scene';
import { holds } from '../../core/story/cast';
import { StoryFaceComponent } from './face.component';
import { Face, StoryView } from './story-view';

export type SceneItem = Extract<Waiting, { is: 'scene' }>;
interface Spoken { face: Face | null; text: string; ours: boolean; same: boolean }

/** People talking: one line after the other, everything said so far stays readable. */
@Component({
  selector: 'app-story-scene',
  imports: [KIT, StoryFaceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './scene.component.html',
  styleUrl: './scene.component.scss',
})
export class StorySceneComponent {
  protected readonly view = inject(StoryView);
  readonly story = input.required<StoryState>();
  readonly item = input.required<SceneItem>();
  /** From the chronicle: everything is there at once and nothing can be chosen. */
  readonly again = input(false);
  readonly picked = output<number>();
  readonly done = output<void>();

  protected readonly scene = computed(() => sceneOfItem(this.item().scene));
  protected readonly title = computed(() => this.view.fill(this.story(), this.view.pair(this.scene().title), this.item().cast, this.item().school));
  protected readonly all = computed<Spoken[]>(() => {
    const item = this.item(), scene = this.scene(), choice = item.picked === undefined ? undefined : scene.choices?.[item.picked];
    const lines: Line[] = [...scene.lines];
    if (choice) lines.push(['hero', choice.text[0], choice.text[1]], ...(choice.lines ?? []), ...(choice.risk ? (item.luck ? choice.risk.goodLines : choice.risk.badLines) : []));
    return lines.map(([who, de, en], i) => ({ face: who === 'tell' ? null : this.view.face(this.story(), who, item.cast, item.school), text: this.view.fill(this.story(), this.view.text(de, en), item.cast, item.school), ours: who === 'hero', same: i > 0 && lines[i - 1][0] === who }));
  });
  /** How many lines have been said. After a choice the answer starts right behind it. */
  protected readonly said = linkedSignal<{ id: string; picked?: number; again: boolean }, number>({
    source: () => ({ id: `${this.item().scene}`, picked: this.item().picked, again: this.again() }),
    computation: (now) => (now.again ? 999 : now.picked === undefined ? 1 : Math.min(this.all().length, this.scene().lines.length + 2)),
  });
  protected readonly lines = computed(() => this.all().slice(0, this.said()));
  protected readonly more = computed(() => this.said() < this.all().length);
  protected readonly asks = computed(() => !this.again() && !this.more() && this.item().picked === undefined && !!this.scene().choices);
  protected readonly choices = computed(() => (this.scene().choices ?? []).map((choice, index) => ({ index, text: this.view.fill(this.story(), this.view.pair(choice.text), this.item().cast, this.item().school), ...this.view.hints(this.story(), choice, this.item().cast), open: holds(this.story(), choice.when, { school: this.item().school }) })).filter((choice) => choice.open));
  protected readonly changes = computed(() => (this.more() ? [] : (this.item().changes ?? []).map((change) => ({ text: this.view.change(this.story(), change), bad: (change.by ?? 0) < 0 || change.what === 'injury' || change.what === 'leaves' || change.what === 'friction' })).filter((change) => change.text)));

  private readonly foot = viewChild<ElementRef<HTMLElement>>('foot');
  private readonly question = viewChild<ElementRef<HTMLElement>>('question');

  constructor() {
    // The newest line has to be in view, and a question takes the focus, because the button that led to it is gone.
    let before = '';
    afterRenderEffect(() => {
      const now = `${this.item().scene}|${this.item().picked}|${this.said()}|${this.asks()}`;
      if (this.again() || now === before) return;
      const first = before === '';
      before = now;
      if (this.asks()) this.question()?.nativeElement.focus({ preventScroll: true });
      if (!first) this.foot()?.nativeElement.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
  }

  protected next(): void { if (this.more()) this.said.update((n) => n + 1); else this.done.emit(); }
  protected skip(): void { this.said.set(this.all().length); }
}
