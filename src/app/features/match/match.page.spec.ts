import { Location } from '@angular/common';
import { WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { bindButton, bindKey, defaultControlPrefs, freePickKeys, keysFor } from '../../core/controls/control-prefs';
import { CHALLENGES, ChallengeController, challengeRequest } from '../../core/football/challenges';
import { drillState } from '../../core/football/drill-link';
import { LESSONS, TutorialController, lessonRequest } from '../../core/football/tutorial';
import { DEFAULT_TRAINING, TrainingController, trainingRequest } from '../../core/football/training';
import { ArcadeMatch, MATCH_TICK } from '../../core/services/arcade-match';
import { ControlHelpService } from '../../core/services/control-help.service';
import { ControlPrefsService } from '../../core/services/control-prefs.service';
import { ExhibitionService } from '../../core/services/exhibition.service';
import { GameStateService } from '../../core/services/game-state.service';
import { I18nService } from '../../core/services/i18n.service';
import { LastDeviceService } from '../../core/services/last-device.service';
import { MatchCommand } from '../../models/match.model';
import { impactOf } from '../../core/football/impact';
import { fixtureWeather } from '../../core/football/weather';
import { ImpactWatch } from './impact-watch';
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
  readInput(): MatchCommand;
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

  it('names the half also in a pause, in a stoppage and in the replay of a goal', () => {
    TestBed.inject(I18nService).setLocale('de');
    const match = page.arcade, label = () => (page as unknown as { periodLabel(): string }).periodLabel();
    expect(label()).toBe('1. Hz.');
    (match as unknown as { enterHalftime(): void }).enterHalftime();
    page.enterHalftime();
    page.resumeSecondHalf();
    for (const phase of ['secondHalf', 'stoppage', 'paused', 'goalReplay'] as const) {
      match.phase = phase;
      page.syncMatch(0, true);
      expect(label(), phase).toBe('2. Hz.');
    }
  });

  it('cuts the replay of a goal short with a key and with the controller, but not right after the shot', () => {
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    page.graphicsLoading.set(false);
    page.graphicsError.set('');
    const match = page.arcade, buttons = Array.from({ length: 17 }, () => ({ pressed: false })), press = (code: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { getGamepads: () => [{ connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons }] }));
    let time = 1000;
    const frames = (count: number) => { for (let i = 0; i < count; i++) page.loop(time += 17); };
    frames(30);
    // A recorded picture, or the replay would end by itself.
    vi.spyOn(match, 'replaySnapshots').mockReturnValue([match.renderState() as never]);
    match.phase = 'goalReplay';
    frames(20);
    press('KeyJ');
    expect(match.phase).toBe('goalReplay');
    frames(50);
    expect(match.phase).toBe('goalReplay');
    press('Enter');
    expect(match.phase).not.toBe('goalReplay');
    // A button that is still down from the shot does not count, only a new press.
    match.phase = 'goalReplay';
    buttons[0].pressed = true;
    frames(70);
    expect(match.phase).toBe('goalReplay');
    buttons[0].pressed = false;
    frames(1);
    buttons[0].pressed = buttons[7].pressed = true;
    frames(1);
    expect(match.phase).not.toBe('goalReplay');
    // That press does not take the kick-off as well, but sprint held over from the replay goes on.
    const command = page.readInput();
    expect([command.pass, command.sprint]).toEqual([false, true]);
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

  it('puts the way on under the thumb at half-time and after the match, and says goals in a line that is always there', () => {
    const element = fixture.nativeElement as HTMLElement, internals = page as unknown as { flash: WritableSignal<string | null>; result: WritableSignal<unknown>; simulateRemainder(): void };
    document.body.append(element);
    page.phase.set('match');
    page.playing.set(true);
    fixture.detectChanges();
    const news = element.querySelector('[data-testid="match-news"]')!;
    expect(news.textContent).toBe('');
    internals.flash.set('Muster · 12');
    fixture.detectChanges();
    expect(element.querySelector('[data-testid="match-news"]')).toBe(news);
    expect(news.getAttribute('role')).toBe('status');
    expect(news.textContent).toBe('Tor! Muster · 12');
    expect(element.querySelector('.goal-flash')!.getAttribute('aria-hidden')).toBe('true');
    page.enterHalftime();
    fixture.detectChanges();
    TestBed.tick();
    expect(document.activeElement).toBe(element.querySelector('.half-next .btn--primary'));
    expect(element.querySelector('.halftime')!.hasAttribute('data-stay')).toBe(true);
    internals.simulateRemainder();
    fixture.detectChanges();
    TestBed.tick();
    expect(page.phase()).toBe('result');
    expect(document.activeElement).toBe(element.querySelector('.report-actions .btn--primary'));
  });

  describe('on a hard hit', () => {
    const FRAME = 1000 / 60;
    let time = 0;
    const frames = (count: number) => { const from = page.arcade.tick; for (let i = 0; i < count; i++) page.loop(time += FRAME); return page.arcade.tick - from; };
    const press = (type: 'keydown' | 'keyup', code: string) => document.body.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
    /** The next tick brings a slide with full force, `distance` metres from the ball; everything in it is made up, only the page is real. */
    const slideNext = (distance = 1) => {
      const { impactWatch } = page as unknown as { impactWatch: ImpactWatch }, after = impactWatch.after.bind(impactWatch);
      vi.spyOn(impactWatch, 'after').mockImplementationOnce((match) => {
        after(match);
        impactWatch.hits.push({ ...impactOf('slide', 20), kind: 'slide', actorId: null, victimId: null, x: 50, y: 30, dirX: 1, dirY: 0, landing: false, ballDistance: distance });
      });
    };
    const impacts: unknown[] = [];

    beforeEach(() => {
      vi.stubGlobal('requestAnimationFrame', () => 1);
      vi.stubGlobal('cancelAnimationFrame', () => undefined);
      impacts.length = 0;
      page.renderer = { render: () => undefined, impact: (impact: unknown) => impacts.push(impact), startSubstitution: () => false, setHud: () => undefined, stepDownQuality: () => undefined, destroy: () => undefined };
      page.phase.set('match');
      page.playing.set(true);
      // The clock of the page and that of the keys are one.
      time = 5000;
      vi.spyOn(performance, 'now').mockImplementation(() => time);
      page.lastTs = time;
      frames(10);
    });

    it('stands still for a moment, loses no tick and takes the button pressed meanwhile', () => {
      slideNext();
      expect(frames(1)).toBe(1);
      expect(impacts).toHaveLength(1);
      // 55 ms: three pictures without a tick, and the rest of the fourth.
      expect(frames(3)).toBe(0);
      const pass = keysFor(defaultControlPrefs(), 'pass')[0];
      for (const code of [pass, freePickKeys(defaultControlPrefs()).right!]) { press('keydown', code); press('keyup', code); }
      // A picture without a tick reads the keys as well and must not swallow them.
      page.loop(time + 0.01);
      const seen: boolean[] = [], picked: number[] = [];
      for (let i = 0; i < 4; i++) { frames(1); seen.push(page.arcade.previousInput.pass); picked.push(page.arcade.previousInput.pickX); }
      expect(picked.filter(Boolean)).toEqual([1]);
      expect(seen).toContain(true);
      expect(seen.at(-1)).toBe(false);
      expect(frames(30)).toBeGreaterThanOrEqual(29);
    });

    it('does not let a press grow old while the picture stands still', () => {
      const step = vi.spyOn(page.arcade, 'step'), pass = keysFor(defaultControlPrefs(), 'pass')[0];
      slideNext();
      frames(1);
      step.mockClear();
      for (const type of ['keydown', 'keyup'] as const) press(type, pass);
      // One slow picture: 160 ms, of which play stood still for 55. A press is kept for 120.
      page.loop(time += 160);
      expect(step.mock.calls.some(([, command]) => (command as MatchCommand).pass)).toBe(true);
    });

    it('does not stop again right away, nor for something far from the ball', () => {
      slideNext(30);
      expect(frames(6)).toBeGreaterThanOrEqual(5);
      slideNext();
      frames(8);
      slideNext();
      expect(frames(10)).toBeGreaterThanOrEqual(9);
      expect(impacts).toHaveLength(3);
    });

    it('never stops with reduced motion', () => {
      page.arcade.config.camera.reducedMotion = true;
      slideNext();
      expect(frames(10)).toBeGreaterThanOrEqual(9);
      expect(impacts).toHaveLength(1);
    });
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

  const input = () => page as unknown as { readInput(): MatchCommand; inputBuffer: { consume(base: MatchCommand, now: number): MatchCommand }; setTouchAction(action: string, active: boolean): void; moveTouch(at: [number, number]): void };
  const press = (type: 'keydown' | 'keyup', code: string, repeat = false) => document.body.dispatchEvent(new KeyboardEvent(type, { code, repeat, bubbles: true }));
  /** What a tick gets to see: for the buttons the buffer decides. */
  const command = () => input().inputBuffer.consume(input().readInput(), performance.now());
  const play = (ticks: number) => { page.lastTs ||= 1000; for (let tick = 0; tick < ticks; tick++) page.loop(page.lastTs + MATCH_TICK * 1000); };
  const live = () => { page.phase.set('match'); page.playing.set(true); };

  it('runs on with the keys that are still down when the try starts again, and kicks only with a new press', () => {
    live();
    for (const code of ['KeyD', 'ShiftLeft', 'KeyJ']) press('keydown', code);
    expect(command()).toMatchObject({ moveX: 1, sprint: true, pass: true });
    press('keydown', 'Backspace');
    expect(command()).toMatchObject({ moveX: 1, sprint: true, pass: false });
    // The keyboard goes on repeating the key.
    press('keydown', 'KeyJ', true);
    expect(command().pass).toBe(false);
    press('keyup', 'KeyJ');
    command();
    press('keydown', 'KeyJ');
    expect(command().pass).toBe(true);
    for (const code of ['KeyD', 'ShiftLeft', 'KeyJ']) press('keyup', code);
    expect(command()).toMatchObject({ moveX: 0, sprint: false, pass: false });
  });

  it('runs on with the thumb and with the stick that are still pushed', () => {
    live();
    input().moveTouch([1, 0]);
    input().setTouchAction('sprint', true);
    input().setTouchAction('shoot', true);
    command();
    (page as unknown as { repeatDrill(): void }).repeatDrill();
    expect(command()).toMatchObject({ moveX: 1, sprint: true, shoot: false, device: 'touch' });
    input().moveTouch([0, 0]);
    for (const action of ['sprint', 'shoot']) input().setTouchAction(action, false);

    const buttons = Array.from({ length: 17 }, () => ({ pressed: false }));
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { getGamepads: () => [{ connected: true, mapping: 'standard', axes: [1, 0, 0, 0], buttons }] }));
    command();
    buttons[7].pressed = buttons[1].pressed = true;
    expect(command()).toMatchObject({ moveX: 1, sprint: true, shoot: true });
    const epoch = page.arcade.placedEpoch;
    buttons[12].pressed = true;
    expect(command()).toMatchObject({ moveX: 1, sprint: true, shoot: false });
    expect(page.arcade.placedEpoch).toBe(epoch + 1);
    buttons[1].pressed = false;
    command();
    buttons[1].pressed = true;
    expect(command().shoot).toBe(true);
  });

  it('a button held over every new try starts none of them', () => {
    TestBed.inject(ExhibitionService).start(lessonRequest(LESSONS.find((lesson) => lesson.id === 'dribble')!));
    (page as unknown as { exhibition: unknown }).exhibition = TestBed.inject(ExhibitionService).current();
    (page as unknown as { kickOff(): void }).kickOff();
    live();
    play(2);
    const drill = page.drill as unknown as { step: number; place(): void }, { arcade } = page;
    drill.step = 1;
    drill.place();
    play(2);
    const epoch = arcade.placedEpoch;
    press('keydown', keysFor(defaultControlPrefs(), 'skill')[0]);
    play(40);
    // Too early, once: the try after that waits for a new press.
    expect(arcade.placedEpoch - epoch).toBe(1);
    press('keyup', keysFor(defaultControlPrefs(), 'skill')[0]);
  });

  it('a pause costs a lesson no time and no key, and its message waits as well', () => {
    live();
    press('keydown', 'KeyD');
    play(30);
    const drill = page.drill as unknown as { hud(): { seconds: number; flash: unknown; lesson: { step: number } }; say(text: unknown): void };
    drill.say({ de: 'Warte', en: 'Wait' });
    const before = drill.hud(), { tick } = page.arcade;
    press('keydown', 'Escape');
    expect(page.playing()).toBe(false);
    play(300);
    expect(page.arcade.tick).toBe(tick);
    expect(drill.hud()).toEqual(before);
    press('keydown', 'Escape');
    expect(page.playing()).toBe(true);
    expect(command().moveX).toBe(1);
    // Let go during the pause, the key is up afterwards.
    press('keydown', 'Escape');
    press('keyup', 'KeyD');
    press('keydown', 'Escape');
    expect(command().moveX).toBe(0);
  });

  it('follows the keys the player has chosen, and no key does two things', () => {
    live();
    const bound = bindKey(defaultControlPrefs(), 'pass', 'KeyV');
    if (bound.ok) TestBed.inject(ControlPrefsService).prefs.set(bound.prefs);
    press('keydown', 'KeyV');
    expect(input().readInput()).toMatchObject({ pass: true, pickX: 0 });
    press('keyup', 'KeyV');
    press('keydown', 'KeyB');
    expect(input().readInput()).toMatchObject({ pass: false, pickX: 1 });
    press('keyup', 'KeyB');
  });

  it('starts with the names of the device that was used in the menu', () => {
    const device = TestBed.inject(LastDeviceService), names = page as unknown as { lessonDevice(): string };
    expect(names.lessonDevice()).toBe('keyboard');
    device.note('gamepad');
    fixture.destroy();
    TestBed.inject(ExhibitionService).start(lessonRequest(LESSONS[1]));
    fixture = TestBed.createComponent(MatchPage);
    page = fixture.componentInstance as unknown as LessonPage;
    page.startAnimation = () => Promise.resolve();
    expect((page as unknown as typeof names).lessonDevice()).toBe('gamepad');
    live();
    press('keydown', 'KeyD');
    input().readInput();
    expect((page as unknown as typeof names).lessonDevice()).toBe('keyboard');
    press('keyup', 'KeyD');
  });

  it('never plays a lesson without help in aiming, whatever is set for matches', () => {
    expect(page.arcade.config.assist).toBe('balanced');
    (page as unknown as { assist: WritableSignal<string> }).assist.set('manual');
    (page as unknown as { kickOff(): void }).kickOff();
    expect(page.arcade.config.assist).toBe('balanced');
  });

  it('writes down a lesson that is done and shows the way on instead of a result', async () => {
    page.phase.set('match');
    page.playing.set(true);
    page.drill!.done = true;
    page.lastTs = 1000;
    page.loop(1000 + MATCH_TICK * 1500);
    expect(page.phase()).toBe('result');
    expect(page.lessonResult()?.progress).toEqual({ move: true });
    expect(page.drill).toBeNull();
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
    const result = (fixture.nativeElement as HTMLElement).querySelector('app-lesson-result')!;
    expect(result.textContent).toContain('1 von 6');
    expect(document.activeElement).toBe(result.querySelector('.btn--primary'));
    expect(document.activeElement?.textContent).toContain('Weiter');
    (fixture.nativeElement as HTMLElement).remove();
  });
});

describe('Match page opened from the browser history', () => {
  let fixture: ComponentFixture<MatchPage>;
  const open = async (state: unknown) => {
    vi.spyOn(TestBed.inject(Location), 'getState').mockReturnValue(state);
    fixture = TestBed.createComponent(MatchPage);
    const page = fixture.componentInstance as unknown as PageInternals & { drill: unknown; leaveUrl: string; drillHud(): { lesson?: unknown } | null };
    page.startAnimation = () => Promise.resolve();
    await Promise.resolve();
    return page;
  };

  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { routeConfig: { path: 'play' }, queryParamMap: convertToParamMap({}) } } }],
    });
  });

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('brings the lesson, the training or the challenge back instead of eleven against eleven', async () => {
    const lesson = await open(drillState(lessonRequest(LESSONS[3], { returnUrl: '/match', returnLabel: { de: 'Zum ersten Spiel', en: 'To the first match' } })));
    expect(lesson.drill).toBeInstanceOf(TutorialController);
    expect(lesson.arcade.config.difficulty).toBe('easy');
    expect(lesson.leaveUrl).toBe('/match');
    fixture.destroy();
    expect((await open(drillState(trainingRequest(DEFAULT_TRAINING, 3)))).drill).toBeInstanceOf(TrainingController);
    fixture.destroy();
    expect((await open(drillState(challengeRequest(CHALLENGES[1])))).drill).toBeInstanceOf(ChallengeController);
    fixture.destroy();
    expect((await open({ navigationId: 4 })).drill).toBeNull();
  });

  it('waits while the notice to turn the phone covers the pitch', async () => {
    const turn = { matches: true };
    vi.stubGlobal('matchMedia', (query: string) => ({ get matches() { return query.includes('portrait') && turn.matches; }, addEventListener: () => undefined, removeEventListener: () => undefined }));
    const page = await open(drillState(challengeRequest(CHALLENGES[1])));
    page.phase.set('match');
    page.playing.set(true);
    page.lastTs = 1000;
    const second = () => { for (let tick = 0; tick < 60; tick++) page.loop(page.lastTs + 1000 / 60); };
    second();
    expect(page.arcade.tick).toBe(0);
    turn.matches = false;
    second();
    expect(page.arcade.tick).toBeGreaterThan(50);
    expect(page.arcade.tick).toBeLessThan(62);
  });

  it('says what came of an attempt, not the clock', async () => {
    const page = await open(drillState(challengeRequest(CHALLENGES[1]))), element = fixture.nativeElement as HTMLElement;
    page.phase.set('match');
    page.playing.set(true);
    fixture.detectChanges();
    const region = () => element.querySelector('.challenge-hud [role=status]')!, known = region(), clock = () => element.querySelector('.challenge-hud b')!.textContent, before = clock();
    page.lastTs = 1000;
    for (let tick = 0; tick < 40; tick++) page.loop(page.lastTs + 1000 / 60);
    fixture.detectChanges();
    expect(clock()).not.toBe(before);
    expect(region()).toBe(known);
    expect(known.textContent).toBe('');
    expect(element.querySelector('.challenge-hud')!.getAttribute('role')).toBeNull();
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
    const element = document.body.appendChild(open());
    expect(element.querySelector(OFFER)).not.toBeNull();
    [...element.querySelectorAll<HTMLButtonElement>(`${OFFER} button`)].find((button) => button.textContent?.includes('Nicht nötig'))!.click();
    fixture.detectChanges();
    expect(element.querySelector(OFFER)).toBeNull();
    // The button that was pressed is gone; the next step has the focus.
    expect(document.activeElement?.textContent).toContain('Anpfiff');
    fixture.destroy();
    expect(open().querySelector(OFFER)).toBeNull();
  });

  it('says in the language of the player what is wrong with the line-up', () => {
    const gs = TestBed.inject(GameStateService), i18n = TestBed.inject(I18nService);
    gs.mutate((draft) => {
      const team = draft.teams.find((candidate) => candidate.id === draft.clubId)!;
      team.players.find((player) => player.id === team.formation.slots[3].playerId)!.injuryWeeks = 2;
    });
    i18n.setLocale('en');
    const message = () => open().querySelector('.validation')?.textContent;
    expect(message()).toContain('Injured players have to leave the starting line-up.');
    fixture.destroy();
    i18n.setLocale('de');
    expect(message()).toContain('Verletzte Spieler müssen');
  });

  it('plays in the weather the ticket in the office has promised', () => {
    const state = TestBed.inject(GameStateService), game = state.game()!, seen = new Set<string>();
    for (const fixture of game.league.fixtures.slice(0, 40)) {
      vi.spyOn(state, 'nextFixture').mockReturnValue(fixture);
      const other = TestBed.createComponent(MatchPage).componentInstance as unknown as { expectedWeather(): string };
      const promised = fixtureWeather(fixture, game.league.totalWeeks);
      expect(other.expectedWeather()).toBe(promised);
      seen.add(promised);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('tells the career what it is played with, also when that is clear from the start', () => {
    TestBed.inject(LastDeviceService).note('gamepad');
    open();
    (fixture.componentInstance as unknown as { updateInputDevice(device: string): void }).updateInputDevice('gamepad');
    TestBed.inject(ControlHelpService).flushProgress();
    expect(TestBed.inject(GameStateService).game()!.settings.controlLearning.preferredDevice).toBe('gamepad');
  });

  it('does not offer it to somebody who has played a lesson', () => {
    localStorage.setItem('pitch-legends:tutorial:v1', JSON.stringify({ move: true }));
    expect(open().querySelector(OFFER)).toBeNull();
  });
});
