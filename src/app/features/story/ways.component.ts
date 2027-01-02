import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { HOUSE_RULES, STOP_WORDS, StopKind } from '../../data/story-mode/year-words';
import type { StoryState } from '../../models/story-mode.model';
import { Stop } from '../../core/schoolworld/term-path';
import { testStrength, waysOf } from '../../core/story/engine';
import { MARKS_LINE, ruleOf } from '../../core/story/rules';
import { KIT } from '../../shared/kit/kit';
import { StoryView } from './story-view';

interface Way { stop: Stop; kind: StopKind; name: string; place: string; gain: string; cost: string; leads: string }
interface Dot { stop: Stop; x: number; y: number; name: string; state: 'done' | 'here' | 'next' | 'far' | 'lost' }

/** The branching way through the term: the two or three next stops as tickets, and the whole line drawn beside them. */
@Component({
  selector: 'app-story-ways',
  imports: [KIT],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ways.component.html',
  styleUrl: './ways.component.scss',
})
export class StoryWaysComponent {
  protected readonly view = inject(StoryView);
  readonly story = input.required<StoryState>();
  readonly go = output<string>();
  protected readonly line = MARKS_LINE;
  protected readonly dieter = computed(() => ruleOf(this.story(), 'dieter') > 0);
  protected readonly house = computed(() => HOUSE_RULES.filter((rule) => this.story().rules.includes(rule.id)).map((rule) => this.view.pair(rule.text)));

  protected readonly ways = computed<Way[]>(() => {
    const s = this.story(), term = s.term;
    return term ? waysOf(s).map((stop) => {
      const words = STOP_WORDS[stop.kind], school = stop.school ? this.view.school(stop.school) : null, after = stop.to.map((id) => term.stops.find((x) => x.id === id)!).map((x) => this.view.pair(STOP_WORDS[x.kind].name));
      return {
        stop, kind: stop.kind, name: this.view.pair(words.name), gain: this.view.pair(words.gain), cost: stop.kind === 'rest' && ruleOf(s, 'rest') ? this.view.text('nichts, es merkt keiner', 'nothing, nobody finds out') : this.view.pair(words.cost),
        place: school ? this.view.text(`gegen ${this.view.both(school.call)}, Stärke ${testStrength(s, school, stop.kind === 'cage')}`, `v ${this.view.both(school.call)}, rating ${testStrength(s, school, stop.kind === 'cage')}`) : this.view.place(s, stop),
        leads: after.length ? this.view.text(`Danach: ${[...new Set(after)].join(' oder ')}`, `Then: ${[...new Set(after)].join(' or ')}`) : this.view.text('Danach: das Turnier', 'Then: the tournament'),
      };
    }) : [];
  });

  protected readonly plan = computed(() => {
    const s = this.story(), term = s.term;
    if (!term) return { dots: [] as Dot[], lines: [] as { a: Dot; b: Dot; done: boolean }[] };
    const layers = Math.max(...term.stops.map((stop) => stop.layer)) + 1, next = new Set(waysOf(s).map((stop) => stop.id)), open = new Set<string>();
    const reach = (id: string): void => { if (open.has(id)) return; open.add(id); term.stops.find((x) => x.id === id)!.to.forEach(reach); };
    next.forEach(reach);
    const dots = term.stops.map((stop): Dot => {
      const row = term.stops.filter((x) => x.layer === stop.layer), i = row.indexOf(stop);
      return { stop, x: ((i + 0.5) / row.length) * 300, y: 24 + stop.layer * (312 / layers), name: this.view.pair(STOP_WORDS[stop.kind].name), state: stop.id === term.at ? 'here' : term.done.includes(stop.id) ? 'done' : next.has(stop.id) ? 'next' : open.has(stop.id) ? 'far' : 'lost' };
    });
    const at = (id: string): Dot => dots.find((dot) => dot.stop.id === id)!, walked = (dot: Dot): boolean => dot.state === 'done' || dot.state === 'here';
    return { dots, lines: dots.flatMap((a) => a.stop.to.map((id) => ({ a, b: at(id), done: walked(a) && walked(at(id)) }))) };
  });
}
