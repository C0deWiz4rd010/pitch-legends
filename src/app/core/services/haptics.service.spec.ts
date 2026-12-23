import { TestBed } from '@angular/core/testing';
import { HapticsService } from './haptics.service';
import { HudPrefsService } from './hud-prefs.service';

describe('haptics', () => {
  let now = 0;
  const define = (name: string, value: unknown) => Object.defineProperty(navigator, name, { value, configurable: true, writable: true });
  beforeEach(() => { now = 1000; vi.spyOn(performance, 'now').mockImplementation(() => now); });
  afterEach(() => {
    vi.restoreAllMocks();
    delete (navigator as any).vibrate;
    delete (navigator as any).getGamepads;
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('vibrates the phone for touch, the gamepad for gamepads and nothing for the keyboard', () => {
    const vibrate = vi.fn(() => true), playEffect = vi.fn(() => Promise.resolve('complete'));
    define('vibrate', vibrate);
    define('getGamepads', () => [null, { vibrationActuator: { playEffect } }]);
    const haptics = TestBed.inject(HapticsService);
    haptics.pulse('goal', 'keyboard');
    expect(vibrate).not.toHaveBeenCalled();
    haptics.pulse('kick');
    expect(vibrate).toHaveBeenCalledWith([18]);
    now += 500;
    haptics.pulse('tackle', 'gamepad');
    expect(playEffect).toHaveBeenCalledWith('dual-rumble', expect.objectContaining({ strongMagnitude: 0.5 }));
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('stays still when the player switched vibration off', () => {
    const vibrate = vi.fn(() => true);
    define('vibrate', vibrate);
    TestBed.inject(HudPrefsService).update({ vibration: false });
    TestBed.inject(HapticsService).pulse('goal');
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('throttles, but lets a goal interrupt a tap', () => {
    const vibrate = vi.fn(() => true);
    define('vibrate', vibrate);
    const haptics = TestBed.inject(HapticsService);
    haptics.pulse('tap');
    now += 20;
    haptics.pulse('tap');
    expect(vibrate).toHaveBeenCalledTimes(1);
    haptics.pulse('goal');
    now += 100;
    haptics.pulse('tap');
    expect(vibrate).toHaveBeenCalledTimes(2);
    now += 400;
    haptics.pulse('tap');
    expect(vibrate).toHaveBeenCalledTimes(3);
  });

  it('survives missing, throwing and rejecting browsers', async () => {
    const haptics = TestBed.inject(HapticsService);
    const later = (kind: 'goal', device: 'touch' | 'gamepad') => { now += 1000; expect(() => haptics.pulse(kind, device)).not.toThrow(); };
    later('goal', 'touch');
    later('goal', 'gamepad');
    define('vibrate', () => { throw new Error('blocked'); });
    later('goal', 'touch');
    const playEffect = vi.fn(() => Promise.reject(new Error('busy')));
    define('getGamepads', () => [{ vibrationActuator: { playEffect } }]);
    later('goal', 'gamepad');
    await Promise.resolve();
    expect(playEffect).toHaveBeenCalled();
    define('getGamepads', () => { throw new Error('policy'); });
    later('goal', 'gamepad');
  });
});
