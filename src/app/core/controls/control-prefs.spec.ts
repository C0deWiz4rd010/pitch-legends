import { DEFAULT_TOUCH_LAYOUT, normaliseControlPrefs } from './control-prefs';

describe('touch layout preferences', () => {
  it('gives layouts stored before the swipes the gesture layout and keeps the rest', () => {
    const { touch } = normaliseControlPrefs({ touch: { scale: 1.3, opacity: 0.7, lift: 24, leftHanded: true } });
    expect(touch).toEqual({ scale: 1.3, opacity: 0.7, lift: 24, leftHanded: true, gestures: true });
  });

  it('remembers the full grid and ignores anything that is no choice', () => {
    expect(normaliseControlPrefs({ touch: { gestures: false } }).touch.gestures).toBe(false);
    expect(normaliseControlPrefs({ touch: { gestures: 'no' } }).touch.gestures).toBe(true);
    expect(normaliseControlPrefs(null).touch).toEqual(DEFAULT_TOUCH_LAYOUT);
  });
});
