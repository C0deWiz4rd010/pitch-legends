import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import type { Change } from '../../models/story-mode.model';
import { strengthNow, moodNow } from '../../core/story/cast';
import { Action, NewStory } from '../../core/story/engine';
import { StoryService } from '../../core/services/story.service';
import { KIT, KIT_FORMS } from '../../shared/kit/kit';
import { PageSignComponent } from '../../shared/kit/page-sign';
import { StrokeComponent } from '../../shared/kit/progress';
import { RoomComponent } from '../../shared/kit/room';
import { HOME_SCHOOL } from '../../data/story-mode/written-schools';
import { StoryBeginComponent } from './begin.component';
import { StoryCardsComponent } from './cards.component';
import { StoryChronicleComponent } from './chronicle.component';
import { StoryCupComponent } from './cup.component';
import { StoryEndingComponent } from './ending.component';
import { StoryMatchComponent } from './match.component';
import { StoryReportComponent } from './report.component';
import { StorySceneComponent } from './scene.component';
import { StorySchoolsComponent } from './schools.component';
import { StoryTeamComponent } from './team.component';
import { StoryView } from './story-view';
import { StoryWaysComponent } from './ways.component';

type Tab = 'now' | 'team' | 'cup' | 'schools' | 'book';

/**
 * The story mode. This page only decides what is shown; every part below is on its own and can be laid out anew as soon as the look of
 * the home screen is chosen.
 */
@Component({
  selector: 'app-story-page',
  imports: [KIT, KIT_FORMS, PageSignComponent, RoomComponent, StrokeComponent, StoryBeginComponent, StoryCardsComponent, StoryChronicleComponent, StoryCupComponent, StoryEndingComponent, StoryMatchComponent, StoryReportComponent, StorySceneComponent, StorySchoolsComponent, StoryTeamComponent, StoryWaysComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story.page.html',
  styleUrl: './story.page.scss',
})
export class StoryPage {
  protected readonly service = inject(StoryService);
  protected readonly view = inject(StoryView);
  protected readonly story = this.service.story;
  protected readonly first = this.service.first;
  protected readonly tab = signal<Tab>('now');
  protected readonly leaving = signal(false);
  protected readonly title = computed(() => this.view.both(HOME_SCHOOL.name));
  /** What the last move changed without a word about it: shown beside the gauges. */
  protected readonly latest = signal<readonly string[]>([]);
  protected readonly tabs = computed<{ id: Tab; name: string }[]>(() => [
    { id: 'now', name: this.view.text('Jetzt', 'Now') }, { id: 'team', name: this.view.text('Mannschaft', 'Team') }, { id: 'cup', name: this.view.text('Turnier', 'Tournament') },
    { id: 'schools', name: this.view.text('Schulen', 'Schools') }, { id: 'book', name: this.view.text('Klassenbuch', 'Register') },
  ]);
  protected readonly gauges = computed(() => {
    const s = this.story(), t = this.view.text.bind(this.view);
    return s ? [{ name: t('Kraft', 'Strength'), value: strengthNow(s), line: 0 }, { name: t('Stimmung', 'Mood'), value: moodNow(s), line: 0 }, { name: t('Noten', 'Marks'), value: s.marks, line: 40 }] : [];
  });
  protected readonly when = computed(() => { const s = this.story(); return s ? `${this.view.text('Jahr', 'Year')} ${s.year} · ${this.view.part(s.part)} · ${this.view.tier(s.tier)}` : ''; });
  /** Changes whenever something else has to be dealt with, so that the page starts at its top and the focus with it. */
  private readonly stage = computed(() => { const s = this.story(), first = s?.waiting[0]; return s ? `${this.tab()}|${first ? `${first.is}|${first.is === 'scene' ? first.scene : first.is === 'match' ? first.match.id : ''}` : `ways|${s.term?.at}`}` : 'begin'; });
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  constructor() {
    let before = '';
    effect(() => {
      const now = this.stage();
      untracked(() => {
        // What a match changed stands in the paper.
        if (this.first()?.is === 'report') this.latest.set([]);
        if (before && before !== now) queueMicrotask(() => requestAnimationFrame(() => {
          const element = this.panel()?.nativeElement;
          if (!element) return;
          element.focus({ preventScroll: true });
          element.scrollIntoView({ block: 'start', behavior: 'instant' });
        }));
        before = now;
      });
    });
  }

  protected act(action: Action): void {
    const before = this.story();
    if (!this.service.do(action)) return;
    const after = this.story();
    if (!before || !after || action.do === 'next' || action.do === 'lineup' || action.do === 'style') return;
    const quiet: Change[] = [{ what: 'strength', by: strengthNow(after) - strengthNow(before) }, { what: 'mood', by: moodNow(after) - moodNow(before) }, { what: 'marks', by: after.marks - before.marks }, { what: 'bricks', by: after.bricks - before.bricks }];
    // A scene tells its changes itself.
    this.latest.set(action.do === 'choose' ? [] : quiet.filter((change) => change.by).map((change) => this.view.change(after, change)));
  }

  protected begin(wish: Omit<NewStory, 'run' | 'now'>): void { this.service.begin(wish); this.tab.set('now'); this.latest.set([]); }
  protected giveUp(): void { this.service.giveUp(); this.leaving.set(false); this.tab.set('now'); }
}
