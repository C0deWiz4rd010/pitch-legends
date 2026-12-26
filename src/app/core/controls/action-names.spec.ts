import type { HumanInputDevice } from '../../data/control-bindings';
import { instructionParts } from './action-names';
import { ControlPrefs, bindButton, bindKey, defaultControlPrefs } from './control-prefs';

describe('Instructions in the names of the own device', () => {
  const read = (template: string, device: HumanInputDevice, prefs: ControlPrefs = defaultControlPrefs(), locale: 'de' | 'en' = 'de') =>
    instructionParts(template, { prefs, device, locale }).map((part) => part.key ? `[${part.text}]` : part.text).join('');

  it('names keys, and those the player has chosen himself', () => {
    expect(read('Laufe {move} und {hold:sprint}.', 'keyboard')).toBe('Laufe mit [W A S D] und halte [SHIFT].');
    expect(read('{Press:pass}.', 'keyboard', undefined, 'en')).toBe('Press [J].');
    const bound = bindKey(defaultControlPrefs(), 'pass', 'KeyZ');
    expect(bound.ok && read('{Press:pass}.', 'keyboard', bound.prefs)).toBe('Drücke [Z].');
  });

  it('names controller buttons, and those the player has chosen himself', () => {
    const plain = read('{Press:pass}.', 'gamepad'), { prefs } = bindButton(defaultControlPrefs(), 'pass', 1);
    expect(plain).toMatch(/^Drücke \[.+\]\.$/);
    expect(read('{Press:pass}.', 'gamepad', prefs)).toBe(read('{Press:shoot}.', 'gamepad'));
    expect(read('Run {move}.', 'gamepad', undefined, 'en')).toBe('Run with the left stick.');
  });

  it('says how to swipe where a button has none of its own, mirrored for the left hand', () => {
    const prefs = defaultControlPrefs(), left: ControlPrefs = { ...prefs, touch: { ...prefs.touch, leftHanded: true } }, all: ControlPrefs = { ...prefs, touch: { ...prefs.touch, gestures: false } };
    expect(read('{Press:pass}.', 'touch')).toBe('Tippe auf [Pass].');
    expect(read('{Press:through}.', 'touch')).toMatch(/^Wische auf \[Pass\] nach (oben|links|rechts)\.$/);
    expect(read('{Press:through}.', 'touch', all)).toMatch(/^Tippe auf \[.+\]\.$/);
    const sides = (['through', 'lob'] as const).map((action) => [read(`{Press:${action}}`, 'touch'), read(`{Press:${action}}`, 'touch', left)]);
    for (const [right, mirrored] of sides) expect(mirrored).toBe(right.replace(/links|rechts/, (side) => side === 'links' ? 'rechts' : 'links'));
    expect(sides.some(([right, mirrored]) => right !== mirrored)).toBe(true);
  });

  it('uses the name a touch button has without the ball', () => {
    expect(read('{press:pass:off}', 'touch')).not.toBe(read('{press:pass}', 'touch'));
    expect(read('{press:pass:off}', 'keyboard')).toBe(read('{press:pass}', 'keyboard'));
  });
});
