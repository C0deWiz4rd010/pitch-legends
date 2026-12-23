import { WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ArcadeMatch, MATCH_TICK } from '../../core/services/arcade-match';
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
