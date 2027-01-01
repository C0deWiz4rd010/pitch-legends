import { WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { bindButton, defaultControlPrefs, keysFor } from '../../core/controls/control-prefs';
import { LESSONS, TutorialController, lessonRequest } from '../../core/football/tutorial';
import { DEFAULT_TRAINING, TrainingController, trainingRequest } from '../../core/football/training';
import { ArcadeMatch, MATCH_TICK } from '../../core/services/arcade-match';
import { ControlPrefsService } from '../../core/services/control-prefs.service';
import { ExhibitionService } from '../../core/services/exhibition.service';
import { GameStateService } from '../../core/services/game-state.service';
import { MatchCommand } from '../../models/match.model';
import { MatchPage } from './match.page';

interface PageInternals {
  arcade: ArcadeMatch;
  phase: WritableSignal<string>;
  playing: WritableSignal<boolean>;
  graphicsError: WritableSignal<string>;
  graphicsLoading: WritableSignal<boolean>;
  showTactics: WritableSignal<boolean>;
  performanceMessage: WritableSignal<string>;
  onBall(): boolean;
  enterHalftime(): void;
  resumeSecondHalf(): void;
  startAnimation(): Promise<void>;
  syncMatch(timestamp: number, forceView?: boolean): void;
  substitutionShown: WritableSignal<boolean>;
  renderer: unknown;
  raf: number;
  lastTs: number;
  loop(timestamp: number): void;
}

describe('Match page', () => {
  let fixture: ComponentFixture<MatchPage>;
  let page: PageInternals;

  beforeEach(async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { routeConfig: { path: 'play' }, queryParamMap: convertToParamMap({}) } } }],
    });
    fixture = TestBed.createComponent(MatchPage);
    page = fixture.componentInstance as unknown as PageInternals;
    // There is no WebGL here: the match runs without a picture.
    page.startAnimation = () => Promise.resolve();
    // Quick play starts by itself right after the page is there.
    await Promise.resolve();
  });

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const hideTab = () => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
  };

  it('draws a match that took the place of another one while the graphics were loading', async () => {
    const internals = page as unknown as { portraits: { releaseGraphics(): Promise<void> }; canvasRef(): unknown; startingRenderer: boolean };
    const start = (MatchPage.prototype as unknown as PageInternals).startAnimation as (canvas: HTMLCanvasElement) => Promise<void>;
    const [first, second] = [document.createElement('canvas'), document.createElement('canvas')], started: HTMLCanvasElement[] = [];
    (page as unknown as { startAnimation: typeof start }).startAnimation = (canvas) => { started.push(canvas); return started.length < 3 ? start.call(page, canvas) : Promise.resolve(); };
    let loaded = () => undefined as void;
    vi.spyOn(internals.portraits, 'releaseGraphics').mockReturnValue(new Promise<void>((resolve) => { loaded = resolve; }));
    page.phase.set('match');
    const loading = (page as unknown as { startAnimation: typeof start }).startAnimation(first);
    const { home, away, config } = page.arcade;
    page.arcade = new ArcadeMatch(home, away, config);
    internals.canvasRef = () => ({ nativeElement: second });
    // Turned away: the graphics of the first match are still loading.
    await (page as unknown as { startAnimation: typeof start }).startAnimation(second);
    expect(page.graphicsLoading()).toBe(true);
    loaded();
    await loading;
    expect(started).toEqual([first, second, second]);
    expect(internals.startingRenderer).toBe(false);
    expect(page.graphicsLoading()).toBe(false);
    expect(page.graphicsError()).toBe('');
  });

  it('reads the controller in the second place of the list', () => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false }));
    const read = () => (page as unknown as { readInput(): MatchCommand }).readInput();
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { getGamepads: () => [null, { connected: true, mapping: 'standard', axes: [1, 0, 0, 0], buttons }] }));
    // Buttons held while play starts do not count, so it is pressed afterwards.
    read();
    buttons[7].pressed = true;
    expect(read()).toMatchObject({ moveX: 1, moveY: 0, sprint: true, device: 'gamepad' });
  });

  it('starts the second half after the tab was hidden at half-time', () => {
    const match = page.arcade;
    (match as unknown as { enterHalftime(): void }).enterHalftime();
    page.enterHalftime();
    hideTab();
    expect(page.phase()).toBe('halftime');
    page.resumeSecondHalf();
    expect(page.phase()).toBe('match');
    expect(page.performanceMessage()).toBe('');
    expect(match.rule.phase).toBe('kickoff');
    const before = match.tick;
    match.step(MATCH_TICK);
    expect(match.tick).toBe(before + 1);
  });

  it('still pauses the running match when the tab is hidden', () => {
    hideTab();
    expect(page.playing()).toBe(false);
    expect(page.arcade.paused).toBe(true);
    expect(page.performanceMessage()).not.toBe('');
  });

  it('keeps the buttons of the taker at an own corner and throw-in after a touch of the opponent', () => {
    const match = page.arcade, own = match.controlledSide, other = own === 'home' ? 'away' : 'home';
    for (const phase of ['corner', 'throwIn'] as const) {
      match.setRestart(phase, own, phase === 'corner' ? 105 : 60, 0);
      match.ball.lastTouch = other;
      page.syncMatch(0);
      expect(page.onBall(), phase).toBe(true);
    }
    match.setRestart('corner', other, 0, 0);
    match.ball.lastTouch = own;
    page.syncMatch(0);
    expect(page.onBall()).toBe(false);
  });

  it('opens quick tactics only over the live picture', () => {
    page.graphicsLoading.set(false);
    page.graphicsError.set('');
    const press = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', bubbles: true }));
    page.arcade.scoreGoal(page.arcade.controlledSide);
    page.syncMatch(0, true);
    press();
    expect(page.showTactics()).toBe(false);
    page.arcade.endReplay();
    page.syncMatch(0, true);
    press();
    expect(page.showTactics()).toBe(true);
  });

  it('waits for a substitution shown at the touchline and goes on after a key, a pause or its end', () => {
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    page.graphicsLoading.set(false);
    page.graphicsError.set('');
    let offered = false, showing = false, drawn = 0;
    page.renderer = {
      startSubstitution: () => { const starts = offered; offered = false; showing ||= starts; return starts; }, skipSubstitution: () => { showing = false; },
      get showsSubstitution() { return showing; }, render: () => { drawn++; }, setHud: () => undefined, stepDownQuality: () => undefined, destroy: () => undefined,
    };
    let time = 1000;
    const frames = (count: number) => { for (let i = 0; i < count; i++) page.loop(time += 17); };
    frames(4);
    const match = page.arcade, press = (code: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
    const show = () => { offered = true; frames(3); expect(page.substitutionShown()).toBe(true); };
    show();
    const held = match.tick, pictures = drawn;
    frames(20);
    expect(match.tick).toBe(held);
    expect(drawn).toBe(pictures + 20);
    press('Enter');
    expect(page.substitutionShown()).toBe(false);
    frames(4);
    expect(match.tick).toBeGreaterThan(held);
    // It ends by itself.
    show();
    showing = false;
    frames(1);
    expect(page.substitutionShown()).toBe(false);
    // The pause menu does not wait behind it.
    show();
    press('Escape');
    expect(page.playing()).toBe(false);
    frames(1);
    expect(page.substitutionShown()).toBe(false);
    expect(showing).toBe(false);
    // Who wants less movement is not shown any of it.
    press('Escape');
    match.config.camera.reducedMotion = true;
    offered = true;
    frames(4);
    expect(page.substitutionShown()).toBe(false);
  });
});

describe('Match page with a lesson of the tutorial', () => {
  type LessonPage = PageInternals & {
    drill: { done: boolean; repeat(): void } | null;
    drillHud(): { lesson?: { step: number } } | null;
    lessonResult(): { lesson: { id: string }; progress: Record<string, boolean> } | null;
    repeatButton(): number | null;
    keyDown(event: KeyboardEvent): void;
  };
  let fixture: ComponentFixture<MatchPage>;
  let page: LessonPage;

  beforeEach(async () => {
    localStorage.clear();
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { routeConfig: { path: 'play' }, queryParamMap: convertToParamMap({}) } } }],
    });
    TestBed.inject(ExhibitionService).start(lessonRequest(LESSONS[0]));
    fixture = TestBed.createComponent(MatchPage);
    page = fixture.componentInstance as unknown as LessonPage;
    page.startAnimation = () => Promise.resolve();
    await Promise.resolve();
  });

  afterEach(() => {
    fixture.destroy();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('shows the lesson from the first picture on, on the easy level', () => {
    expect(page.drill).toBeInstanceOf(TutorialController);
    expect(page.drillHud()?.lesson?.step).toBe(1);
    expect(page.arcade.config.difficulty).toBe('easy');
  });

  it('places the try again by key and keeps the controller button free for it', () => {
    page.phase.set('match');
    page.playing.set(true);
    const epoch = page.arcade.teleportEpoch;
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Backspace', bubbles: true }));
    expect(page.arcade.teleportEpoch).toBeGreaterThan(epoch);
    expect(page.repeatButton()).toBe(12);
    const { prefs } = bindButton(defaultControlPrefs(), 'request', 12);
    TestBed.inject(ControlPrefsService).prefs.set(prefs);
    expect(page.repeatButton()).toBeNull();
  });

  it('does not take a button that is still down from the last try for a new press', () => {
    page.phase.set('match');
    page.playing.set(true);
    page.lastTs = performance.now();
    const play = (ticks: number) => { for (let tick = 0; tick < ticks; tick++) page.loop(page.lastTs + MATCH_TICK * 1000); };
    const key = (type: 'keydown' | 'keyup') => document.body.dispatchEvent(new KeyboardEvent(type, { code: keysFor(defaultControlPrefs(), 'shoot')[0], bubbles: true }));
    play(2);
    key('keydown');
    play(3);
    const down = () => page.arcade.previousInput.shoot;
    expect(down()).toBe(true);
    page.drill!.repeat();
    play(3);
    expect(down()).toBe(false);
    key('keyup');
    play(2);
    key('keydown');
    play(3);
    expect(down()).toBe(true);
    key('keyup');
  });

  it('kicks where the keys pointed when keys and button are let go together', () => {
    const input = page as unknown as { readInput(): MatchCommand }, key = (type: string, code: string) => document.body.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
    page.phase.set('match');
    page.playing.set(true);
    const codes = (['shoot', 'move-up', 'move-right'] as const).map((action) => keysFor(defaultControlPrefs(), action)[0]);
    for (const code of codes) key('keydown', code);
    const held = input.readInput();
    expect([held.shoot, held.aimX, held.aimY]).toEqual([true, expect.closeTo(Math.SQRT1_2), expect.closeTo(-Math.SQRT1_2)]);
    page.arcade.previousInput = { ...page.arcade.previousInput, shoot: true };
    for (const code of codes) key('keyup', code);
    const released = input.readInput();
    expect([released.shoot, released.moveX, released.aimX, released.aimY]).toEqual([false, 0, held.aimX, held.aimY]);
  });

  it('never plays a lesson without help in aiming, whatever is set for matches', () => {
    expect(page.arcade.config.assist).toBe('balanced');
    (page as unknown as { assist: WritableSignal<string> }).assist.set('manual');
    (page as unknown as { kickOff(): void }).kickOff();
    expect(page.arcade.config.assist).toBe('balanced');
  });

  it('writes down a lesson that is done and shows the way on instead of a result', () => {
    page.phase.set('match');
    page.playing.set(true);
    page.drill!.done = true;
    page.lastTs = 1000;
    page.loop(1000 + MATCH_TICK * 1500);
    expect(page.phase()).toBe('result');
    expect(page.lessonResult()?.progress).toEqual({ move: true });
    expect(page.drill).toBeNull();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-lesson-result')?.textContent).toContain('1 von 6');
  });
});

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

  it('leaves alone what was started in the meantime, even the same once more', () => {
    const next = trainingRequest(DEFAULT_TRAINING, 5), exhibitions = TestBed.inject(ExhibitionService);
    exhibitions.start(next);
    fixture.destroy();
    expect(exhibitions.current()).toBe(next);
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
    TestBed.inject(GameStateService).newGame({ managerName: 'Offer', clubName: 'Offer FC', seed: 31 });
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
    [...element.querySelectorAll<HTMLButtonElement>(`${OFFER} button`)].find((button) => button.textContent?.includes('Nicht nötig'))!.click();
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
