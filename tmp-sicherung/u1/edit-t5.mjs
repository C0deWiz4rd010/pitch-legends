import { readFileSync, writeFileSync } from 'node:fs';
const f='src/app/features/match/match.page.spec.ts'; let s=readFileSync(f,'utf8'); const nl=s.includes('\r\n')?'\r\n':'\n'; s=s.replaceAll('\r\n','\n');
s=s.replace("import { ArcadeMatch, MATCH_TICK } from","import { DEFAULT_TRAINING, TrainingController, trainingRequest } from '../../core/football/training';\nimport { ArcadeMatch, MATCH_TICK } from").replace("import { MatchCommand } from '../../models/match.model';\n","import { GameStateService } from '../../core/services/game-state.service';\nimport { MatchCommand } from '../../models/match.model';\n");
s+=`
describe('Match page in free training', () => {
  type TrainingPage = PageInternals & {
    drill: { done: boolean } | null;
    drillHud(): { attempt: number; training?: unknown } | null;
    repeatable(): boolean;
    paused: WritableSignal<boolean>;
    togglePlay(): void;
  };
  let fixture: ComponentFixture<MatchPage>;
  let page: TrainingPage;

  beforeEach(async () => {
    localStorage.clear();
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { routeConfig: { path: 'play' }, queryParamMap: convertToParamMap({}) } } }],
    });
    TestBed.inject(ExhibitionService).start(trainingRequest({ ...DEFAULT_TRAINING, level: 'hard' }, 4));
    fixture = TestBed.createComponent(MatchPage);
    page = fixture.componentInstance as unknown as TrainingPage;
    page.startAnimation = () => Promise.resolve();
    await Promise.resolve();
    page.phase.set('match');
    page.playing.set(true);
  });

  afterEach(() => {
    fixture.destroy();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('runs on the chosen level, and the same match and picture stay for every repeat', () => {
    expect(page.drill).toBeInstanceOf(TrainingController);
    expect(page.arcade.config.difficulty).toBe('hard');
    expect(page.repeatable()).toBe(true);
    const { arcade } = page, start = vi.fn(() => Promise.resolve());
    page.startAnimation = start;
    for (let time = 0; time < 20; time++) {
      const epoch = arcade.teleportEpoch;
      document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Backspace', bubbles: true }));
      expect(arcade.teleportEpoch).toBeGreaterThan(epoch);
    }
    expect(page.arcade).toBe(arcade);
    expect(start).not.toHaveBeenCalled();
  });

  it('starts again from the pause menu and plays on at once', () => {
    fixture.detectChanges();
    page.togglePlay();
    fixture.detectChanges();
    const button = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('app-match-pause-menu button')].find((entry) => entry.textContent?.includes('Noch mal von vorn'));
    expect(page.playing()).toBe(false);
    const epoch = page.arcade.teleportEpoch;
    button!.click();
    expect(page.playing()).toBe(true);
    expect(page.arcade.teleportEpoch).toBeGreaterThan(epoch);
  });

  it('is over with the page: the next friendly is a match again', () => {
    fixture.destroy();
    expect(TestBed.inject(ExhibitionService).current()).toBeNull();
  });
});

describe('Match page before the first match of a career', () => {
  const OFFER = 'app-tutorial-offer';
  let fixture: ComponentFixture<MatchPage>;

  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { routeConfig: { path: 'match' }, queryParamMap: convertToParamMap({}) } } }],
    });
    const state = TestBed.inject(GameStateService);
    state.newGame(state.clubs[0].id, 'Offer');
  });

  afterEach(() => {
    fixture.destroy();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  const open = (): HTMLElement => {
    fixture = TestBed.createComponent(MatchPage);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('offers the tutorial once, and not again after a no', () => {
    const element = open();
    expect(element.querySelector(OFFER)).not.toBeNull();
    [...element.querySelectorAll<HTMLButtonElement>(\`\${OFFER} button\`)].find((button) => button.textContent?.includes('Nicht nötig'))!.click();
    fixture.detectChanges();
    expect(element.querySelector(OFFER)).toBeNull();
    fixture.destroy();
    expect(open().querySelector(OFFER)).toBeNull();
  });

  it('does not offer it to somebody who has played a lesson', () => {
    localStorage.setItem('pitch-legends:tutorial:v1', JSON.stringify({ move: true }));
    expect(open().querySelector(OFFER)).toBeNull();
  });
});
`;
writeFileSync(f,s.replaceAll('\n',nl));
