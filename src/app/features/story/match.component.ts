import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { RULE_WORDS } from '../../data/story-mode/year-words';
import type { SchoolStyle } from '../../data/story-mode/school-words';
import type { MatchCheckpoint } from '../../models/match.model';
import type { StoryMatch, StoryState } from '../../models/story-mode.model';
import { Action, barred, lineupFor } from '../../core/story/engine';
import { STYLE_PLAN } from '../../core/story/match';
import { SMALL_SLOTS, fullSlots, storyId } from '../../core/story/squad';
import { ClubCrestComponent } from '../../shared/components/club-crest.component';
import { RateComponent } from '../../shared/kit/small';
import { KIT } from '../../shared/kit/kit';
import { StoryFaceComponent } from './face.component';
import { StoryView } from './story-view';

interface Man { id: string; name: string; rate: number; fit: number; place: string; note: string }

/** Before kick-off: who they are, what to expect, who plays and how. */
@Component({
  selector: 'app-story-match',
  imports: [KIT, ClubCrestComponent, RateComponent, StoryFaceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './match.component.html',
  styleUrl: './match.component.scss',
})
export class StoryMatchComponent {
  protected readonly view = inject(StoryView);
  readonly story = input.required<StoryState>();
  readonly match = input.required<StoryMatch>();
  readonly running = input(false);
  /** The match has begun and was left. */
  readonly kicked = input(false);
  readonly standing = input<MatchCheckpoint | null>(null);
  readonly again = input(false);
  readonly giveAway = output<void>();
  /** Minute and score of the broken-off match, home side first as everywhere. */
  protected readonly stands = computed(() => {
    const at = this.standing();
    if (!at) return '';
    const minute = Math.max(1, Math.min(120, Math.floor((at.elapsed / (at.config.halfMinutes * 120)) * 90)));
    return this.view.text(`${minute}. Minute, ${at.homeScore}:${at.awayScore}`, `Minute ${minute}, ${at.homeScore}–${at.awayScore}`);
  });
  readonly act = output<Action>();
  readonly play = output<void>();
  readonly watch = output<void>();

  protected readonly school = computed(() => this.view.school(this.match().schoolId)!);
  protected readonly side = computed(() => this.view.side(this.school()));
  protected readonly captain = computed(() => this.view.captain(this.school()));
  protected readonly us = computed(() => this.view.ourKit());
  /** Whether we know how they play: after the first match, or because everybody does. */
  protected readonly known = computed(() => this.story().known.includes(this.match().schoolId));
  protected readonly round = computed(() => {
    const t = this.view.text.bind(this.view), { kind, round } = this.match();
    if (kind === 'friendly') return t('Testspiel', 'Friendly');
    if (kind === 'cage') return t('Käfig, fünf gegen fünf', 'The cage, five a side');
    return { final: t('Endspiel', 'Final'), third: t('Spiel um Platz drei', 'Third-place match'), fifth: t('Spiel um Platz fünf', 'Match for fifth place'), seventh: t('Spiel um Platz sieben', 'Match for seventh place'), lower: t('Trostrunde', 'Consolation round'), semi: t('Halbfinale', 'Semi-final'), quarter: t('Viertelfinale', 'Quarter-final'), group1: t('Erstes Gruppenspiel', 'First group match'), group2: t('Zweites Gruppenspiel', 'Second group match'), group3: t('Letztes Gruppenspiel', 'Last group match') }[round ?? 'group1'] ?? '';
  });
  protected readonly rule = computed(() => { const { kind } = this.match(), cup = this.story().tournament; return cup && (kind === 'tournament' || kind === 'final') ? { name: this.view.pair(RULE_WORDS[cup.rule].name), text: this.view.pair(RULE_WORDS[cup.rule].text) } : null; });
  protected readonly weather = computed(() => {
    const t = this.view.text.bind(this.view), { weather, night, small } = this.match();
    return [small ? t('5 gegen 5', '5 a side') : t('11 gegen 11', '11 a side'), { clear: t('trocken', 'dry'), rain: t('Regen', 'rain'), storm: t('Sturm', 'gale'), snow: t('Schnee', 'snow') }[weather], night ? t('Flutlicht', 'floodlights') : t('Tageslicht', 'daylight')].join(' · ');
  });

  protected readonly eleven = computed(() => lineupFor(this.story(), this.match()));
  protected readonly slots = computed(() => (this.match().small ? SMALL_SLOTS : fullSlots(STYLE_PLAN[this.story().style].formation)));
  protected readonly starters = computed<Man[]>(() => this.eleven().map((id, i) => this.man(id, this.view.group(this.slots()[i].group))));
  protected readonly bench = computed<Man[]>(() => {
    const s = this.story(), away = barred(s, this.match());
    return s.players.map((p) => storyId(p)).filter((id) => !this.eleven().includes(id)).map((id) => { const man = this.man(id, this.view.group(this.view.man(s, id)!.positionGroup)); return { ...man, note: (s.out[id] ?? 0) > 0 ? this.view.text('fehlt', 'out') : away.has(id) ? this.view.text('Pause nach Regel', 'rested by rule') : '' }; }).sort((a, b) => Number(!!a.note) - Number(!!b.note) || b.rate - a.rate);
  });
  protected readonly strength = computed(() => Math.round(this.starters().reduce((sum, man) => sum + man.rate, 0) / Math.max(1, this.starters().length)));
  protected readonly styles = computed(() => this.story().styles.map((id) => ({ id, ...this.view.style(id) })));
  protected readonly picked = signal<string | null>(null);
  protected readonly changing = signal(false);

  /** First press takes a man, second press puts him where the other one is. */
  protected press(id: string): void {
    const first = this.picked();
    if (!first || first === id) { this.picked.set(first ? null : id); return; }
    const now: (string | null)[] = [...this.eleven()], a = now.indexOf(first), b = now.indexOf(id);
    this.picked.set(null);
    if (a < 0 && b < 0) { this.picked.set(id); return; }
    if (a >= 0) now[a] = id;
    if (b >= 0) now[b] = first;
    this.act.emit({ do: 'lineup', small: this.match().small, ids: now });
  }
  protected reset(): void { this.picked.set(null); this.act.emit({ do: 'lineup', small: this.match().small, ids: [] }); }
  protected setStyle(style: SchoolStyle): void { this.act.emit({ do: 'style', style }); }

  private man(id: string, place: string): Man { const p = this.view.man(this.story(), id)!; return { id, name: p.firstName, rate: p.overall, fit: Math.round(p.fitness), place, note: '' }; }
}
