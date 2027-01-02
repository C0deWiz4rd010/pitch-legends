import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { BUILDINGS, findOf } from '../../data/story-mode/finds';
import { personSpec } from '../../data/story-mode/people';
import { promiseOf } from '../../data/story-mode/promises';
import { getQuirk } from '../../data/quirks';
import type { StoryState } from '../../models/story-mode.model';
import type { Player } from '../../models/player.model';
import { findsMax } from '../../core/story/rules';
import { storyId } from '../../core/story/squad';
import { attributeName } from '../../shared/attribute-name';
import { I18nService } from '../../core/services/i18n.service';
import { KIT } from '../../shared/kit/kit';
import { StrokeComponent } from '../../shared/kit/progress';
import { RateComponent } from '../../shared/kit/small';
import { StoryFaceComponent } from './face.component';
import { StoryView } from './story-view';

const KEYS = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'stamina', 'goalkeeping'] as const;

/** Who belongs to us, what they want, what we promised, and what hangs in the lockers. */
@Component({
  selector: 'app-story-team',
  imports: [KIT, StrokeComponent, RateComponent, StoryFaceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './team.component.html',
  styleUrl: './team.component.scss',
})
export class StoryTeamComponent {
  protected readonly view = inject(StoryView);
  private readonly i18n = inject(I18nService);
  readonly story = input.required<StoryState>();
  protected readonly open = signal<string | null>(null);

  protected readonly men = computed(() => {
    const s = this.story(), order = { GK: 0, DEF: 1, MID: 2, ATT: 3 };
    return [...s.players].sort((a, b) => order[a.positionGroup] - order[b.positionGroup] || b.overall - a.overall).map((player) => this.row(s, player));
  });
  protected readonly promises = computed(() => this.story().promises.filter((p) => p.state === 'open').map((p) => { const spec = promiseOf(p.id)!; return { id: p.id, who: this.view.first(this.story(), p.to), text: this.view.pair(spec.text), have: p.have, need: p.need, until: `${this.view.part(p.until.part)}` }; }));
  protected readonly finds = computed(() => this.story().finds.map((id) => findOf(id)!).filter((f) => f).map((f) => ({ id: f.id, name: this.view.pair(f.name), does: this.view.pair(f.does), pair: f.pair && f.with && this.story().finds.includes(f.with) ? this.view.pair(f.pair.does) : '' })));
  protected readonly max = computed(() => findsMax(this.story()));
  protected readonly built = computed(() => BUILDINGS.filter((b) => this.story().built.includes(b.id)).map((b) => { const now = this.story().built.includes(`${b.id}+`) ? b.more : b; return { id: b.id, name: this.view.pair(now.name), does: this.view.pair(now.does) }; }));

  protected toggle(id: string): void { this.open.update((now) => (now === id ? null : id)); }

  private row(s: StoryState, p: Player) {
    const id = storyId(p), spec = personSpec(id), t = this.view.text.bind(this.view), out = s.out[id] ?? 0, trust = s.trust[id];
    const friends = Object.entries(s.links).filter(([key, value]) => value >= 0.25 && key.split('|').includes(id)).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([key]) => key.split('|').find((x) => x !== id)!).filter((other) => this.view.man(s, other)).map((other) => this.view.first(s, other));
    return {
      id, player: p, face: this.view.face(s, id as never, []), name: this.view.nameOf(p), rate: p.overall, fit: Math.round(p.fitness), mood: Math.round(p.morale), trust, out, why: out ? this.view.absence(s, id) : '', place: this.view.group(p.positionGroup), age: p.age,
      job: this.view.job(s, id), about: spec ? this.view.pair(spec.about) : s.about[id] ? this.view.sentence(s.about[id].reason) : '', wants: spec ? this.view.pair(spec.wants) : '',
      // Traits and habits with what they do, so that nobody has to guess.
      can: [...p.traitIds.map((trait) => this.view.trait(trait)), ...(p.dna?.quirks ?? []).map((q) => { const quirk = getQuirk(q.id); return quirk ? `${this.view.pair(quirk.name)}${q.tamed ? t(' (im Griff)', ' (under control)') : ''}` : ''; }).filter((text) => text)],
      friends: friends.join(', '), values: KEYS.filter((key) => (key === 'goalkeeping') === (p.positionGroup === 'GK') || key !== 'goalkeeping').map((key) => ({ key, name: attributeName(key, this.i18n.locale()), value: Math.round(p.attributes[key]) })),
    };
  }
}
