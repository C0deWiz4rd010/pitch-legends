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

  it('grows with the strength of the hit and stays one soft pulse with less motion', () => {
    const vibrate = vi.fn((_pattern: number[]) => true), playEffect = vi.fn((_type: string, _effect: { duration: number; strongMagnitude: number }) => Promise.resolve('complete'));
    define('vibrate', vibrate);
    define('getGamepads', () => [{ vibrationActuator: { playEffect } }]);
    const haptics = TestBed.inject(HapticsService);
    for (const strength of [1 / 3, 2 / 3, 1]) { now += 2000; haptics.pulse('shot', 'gamepad', strength); }
    const [soft, firm, full] = playEffect.mock.calls.map(([, effect]) => effect);
    expect(soft.strongMagnitude).toBeLessThan(firm.strongMagnitude);
    expect(firm.strongMagnitude).toBeLessThan(full.strongMagnitude);
    expect(soft.duration).toBeLessThan(full.duration);
    now += 2000;
    haptics.pulse('goal', 'gamepad', 1);
    now += 2000;
    haptics.pulse('goal', 'gamepad', 1, true);
    const [loud, calm] = playEffect.mock.calls.slice(-2).map(([, effect]) => effect);
    expect(loud.strongMagnitude).toBeLessThanOrEqual(1);
    expect(calm.strongMagnitude).toBeLessThan(loud.strongMagnitude * 0.7);
    now += 2000;
    haptics.pulse('goal', 'touch', 1, true);
    expect(vibrate.mock.calls.at(-1)![0]).toHaveLength(1);
  });

  it('uses the single motor where the browser knows no other', () => {
    const pulse = vi.fn(() => Promise.resolve(true));
    define('getGamepads', () => [{ hapticActuators: [{ pulse }] }]);
    TestBed.inject(HapticsService).pulse('post', 'gamepad');
    expect(pulse).toHaveBeenCalledWith(0.6, 160);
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
