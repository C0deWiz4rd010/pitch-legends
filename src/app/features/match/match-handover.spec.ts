import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { createNewGame } from '../../data/generators';
import type { MatchCheckpoint, MatchResult } from '../../models/match.model';
import { ExhibitionRequest, ExhibitionService } from '../../core/services/exhibition.service';
import { MATCH_CHECKPOINT_KEY, MatchCheckpointService } from '../../core/services/match-checkpoint.service';
import { MatchPage } from './match.page';

interface Inside { phase(): string; arcade: { tick: number; homeScore: number; checkpoint(): MatchCheckpoint; simulateToEnd(): void } | null; startAnimation: () => Promise<void>; finish?: unknown; expectedWeather(): string; simulateRemainder(): void }

/** What a mode outside the career may ask of the match page: keep its own checkpoint, go on from it, report at the whistle, keep quiet about strangers. */
describe('A match handed to the match page', () => {
  let fixture: ComponentFixture<MatchPage>, seen: MatchCheckpoint[], results: MatchResult[];
  const [home, away] = createNewGame({ managerName: 'T', clubName: 'T', seed: 77 }).teams;
  const open = async (over: Partial<ExhibitionRequest>): Promise<Inside> => {
    TestBed.inject(ExhibitionService).start({
      id: 'story-x', home, away, controlledTeamId: home.id, seed: 5, title: { de: 'A gegen B', en: 'A v B' }, returnUrl: '/modes/story', returnLabel: { de: 'Zurück', en: 'Back' },
      onCheckpoint: (at) => seen.push(structuredClone(at)), onResult: (result) => results.push(result), ...over,
    });
    fixture = TestBed.createComponent(MatchPage);
    const page = fixture.componentInstance as unknown as Inside;
    page.startAnimation = () => Promise.resolve();
    await Promise.resolve();
    return page;
  };

  beforeEach(() => {
    localStorage.clear();
    seen = []; results = [];
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { routeConfig: { path: 'play' }, queryParamMap: convertToParamMap({}) } } }] });
  });
  afterEach(() => { fixture.destroy(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('shows its own weather in the preview, and no report on a team nobody has seen', async () => {
    const page = await open({ weather: 'snow', strangers: true });
    fixture.detectChanges();
    const text = (): string => (fixture.nativeElement as HTMLElement).textContent!;
    expect(page.phase()).toBe('preview');
    expect(page.expectedWeather()).toBe('snow');
    expect(text()).toContain('Wie sie spielen, weiß hier noch keiner.');
    expect(text()).not.toContain('Vermutete Schwäche');
    expect(text()).not.toContain('Schlüsselspieler');
    fixture.destroy();
    await open({ weather: 'rain' });
    fixture.detectChanges();
    expect(text()).toContain('Vermutete Schwäche');
    expect(text()).not.toContain('weiß hier noch keiner');
  });

  it('hands over its checkpoints, goes on from one and never touches that of the career', async () => {
    const service = TestBed.inject(MatchCheckpointService);
    localStorage.setItem(MATCH_CHECKPOINT_KEY, '"of the career"');
    const clear = vi.spyOn(service, 'clear'), save = vi.spyOn(service, 'saveWhenIdle'), first = await open({ autoStart: true, walkOn: true });
    expect(first.phase()).toBe('intro');
    expect(seen).toHaveLength(1);
    expect(seen[0].fixtureId).toBe('story-x');
    const at: MatchCheckpoint = { ...seen[0], homeScore: 2, tick: 900 };
    fixture.destroy();
    const second = await open({ autoStart: true, walkOn: true, resume: at });
    expect(second.phase()).toBe('match');
    expect(second.arcade).toMatchObject({ homeScore: 2, tick: 900 });
    fixture.destroy();
    // One that cannot be restored stays as it is until the player himself kicks off anew.
    const kept = seen.length, third = await open({ autoStart: true, walkOn: true, resume: { ...at, matchId: 'another' } });
    fixture.detectChanges();
    expect(third.phase()).toBe('preview');
    const notice = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="resume-failed"]')!;
    expect(notice.getAttribute('role')).toBe('alert');
    expect(notice.textContent).toContain('lässt sich nicht fortsetzen');
    fixture.destroy();
    expect(seen).toHaveLength(kept);
    const fourth = await open({ autoStart: true, walkOn: true, resume: { ...at, matchId: 'another' } });
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.pv-actions .btn--primary')!.click();
    expect(fourth.phase()).toBe('intro');
    expect(seen).toHaveLength(kept + 1);
    expect(clear).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it('reports at the whistle, once', async () => {
    const page = await open({ autoStart: true, reportAtWhistle: true });
    page.simulateRemainder();
    expect(page.phase()).toBe('result');
    expect(results).toHaveLength(1);
    TestBed.inject(ExhibitionService).report(results[0]);
    expect(results).toHaveLength(1);
  });
});
