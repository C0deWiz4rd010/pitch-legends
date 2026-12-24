import { TestBed } from '@angular/core/testing';
import { createNewGame } from '../data/generators';
import { DEFAULT_HUD_PREFS, HUD_PREFS_KEY, sanitizeHudPrefs } from './hud-prefs';
import { HudPrefsService } from './services/hud-prefs.service';
import { GameStateService } from './services/game-state.service';
import { HudSettingsComponent } from '../shared/components/hud-settings.component';

describe('sanitizeHudPrefs', () => {
  it('falls back field by field', () => {
    expect(sanitizeHudPrefs(null)).toEqual(DEFAULT_HUD_PREFS);
    expect(sanitizeHudPrefs({ scale: 9, minimap: 'middle', textScale: 2, hints: 'yes', safeColors: true }))
      .toEqual({ ...DEFAULT_HUD_PREFS, scale: 1.4, safeColors: true });
    expect(sanitizeHudPrefs({ scale: Number.NaN }).scale).toBe(1);
    expect(sanitizeHudPrefs({ scale: 0.1 }).scale).toBe(0.8);
  });
});

describe('display settings', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  function setup() {
    const gs = TestBed.inject(GameStateService);
    const hud = TestBed.inject(HudPrefsService);
    const fixture = TestBed.createComponent(HudSettingsComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const button = (text: string) => [...root.querySelectorAll('button')].find((item) => (item.getAttribute('aria-label') ?? item.textContent)!.includes(text))!;
    const click = (text: string) => { button(text).click(); fixture.detectChanges(); };
    return { gs, hud, fixture, root, button, click };
  }

  it('stores what is chosen and marks it', () => {
    const { hud, button, click } = setup();
    click('Oben links');
    click('130 %');
    click('Blau und Orange');
    click('Anzeige größer');
    expect(hud.prefs()).toMatchObject({ minimap: 'top-left', textScale: 1.3, safeColors: true, scale: 1.05 });
    expect(button('Oben links').getAttribute('aria-pressed')).toBe('true');
    expect(button('Automatisch').getAttribute('aria-pressed')).toBe('false');
    expect(JSON.parse(localStorage.getItem(HUD_PREFS_KEY)!)).toEqual(hud.prefs());
    click('Anzeige zurücksetzen');
    expect(hud.prefs()).toEqual(DEFAULT_HUD_PREFS);
  });

  it('switches the reading aids for passes and shots off and on', () => {
    const { hud, click } = setup();
    expect(hud.prefs()).toMatchObject({ passTarget: true, shotCone: true });
    click('Passempfänger anzeigen');
    click('Schussstreuung anzeigen');
    expect(hud.prefs()).toMatchObject({ passTarget: false, shotCone: false });
    click('Passempfänger anzeigen');
    expect(hud.prefs()).toMatchObject({ passTarget: true, shotCone: false });
    click('Wechselziele anzeigen');
    expect(hud.prefs().switchMarks).toBe(false);
    expect(sanitizeHudPrefs({}).switchMarks).toBe(true);
    // Settings stored before these switches existed show the aids.
    expect(sanitizeHudPrefs({ scale: 1.1 })).toMatchObject({ passTarget: true, shotCone: true });
  });

  it('moves inside a group with left and right, and leaves up and down alone', () => {
    const { fixture, button } = setup();
    document.body.append(fixture.nativeElement);
    button('100 %').focus();
    button('100 %').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(button('115 %'));
    const down = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
    button('115 %').dispatchEvent(down);
    expect(down.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(button('115 %'));
  });

  it('shows a calm career as switched on and clears it only when switched off', () => {
    const { gs, hud, fixture, button, click } = setup();
    gs.importState(createNewGame({ managerName: 'P', clubName: 'P FC', seed: 9 }));
    gs.patchSettings((settings) => (settings.reducedMotion = true));
    fixture.detectChanges();
    expect(button('Weniger Bewegung').getAttribute('aria-pressed')).toBe('true');
    click('Weniger Bewegung');
    expect(gs.game()!.settings.reducedMotion).toBe(false);
    expect(hud.prefs().reducedMotion).toBe(false);
    click('Weniger Bewegung');
    expect(hud.prefs().reducedMotion).toBe(true);
    expect(gs.game()!.settings.reducedMotion).toBe(false);
  });
});
