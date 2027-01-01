import { bindButton, bindKey, defaultControlPrefs } from '../../../core/controls/control-prefs';
import { HintSituation, HintState, SteadyValue, actsOnBall, hintSituation, hintsFor } from './match-hints';
import { PressGate } from './press-gate';

const pick = (de: string) => de;
const state = (patch: Partial<HintState> = {}): HintState => ({
  rule: 'playing', restartSide: null, indirect: false, side: 'home', ballSide: 'home', lastTouch: 'home', carrying: true, ballDistance: 0, goalDistance: 60, ballHeight: 0, ...patch,
});

describe('match hints', () => {
  it('tells the situations of open play apart', () => {
    expect(hintSituation(state())).toBe('ball');
    expect(hintSituation(state({ goalDistance: 20 }))).toBe('finish');
    expect(hintSituation(state({ carrying: false }))).toBe('support');
    expect(hintSituation(state({ ballSide: 'away', carrying: false, ballDistance: 3 }))).toBe('tackle');
    expect(hintSituation(state({ ballSide: 'away', carrying: false, ballDistance: 25 }))).toBe('chase');
    expect(hintSituation(state({ ballSide: null, carrying: false, ballDistance: 5 }))).toBe('loose');
    expect(hintSituation(state({ ballSide: null, carrying: false, ballDistance: 5, ballHeight: 3 }))).toBe('header');
    expect(hintSituation(state({ ballSide: null, lastTouch: 'away', carrying: false, ballDistance: 30 }))).toBe('chase');
  });

  it('shows restart keys only to the side that takes it', () => {
    expect(hintSituation(state({ rule: 'corner', restartSide: 'home' }))).toBe('corner');
    expect(hintSituation(state({ rule: 'corner', restartSide: 'away' }))).toBeNull();
    expect(hintSituation(state({ rule: 'penalty', restartSide: 'away' }))).toBe('penaltyAgainst');
    expect(hintSituation(state({ rule: 'halftime' }))).toBeNull();
  });

  it('knows the player in his own goal and the ball in his keeper\'s hands', () => {
    expect(hintSituation(state({ ballSide: 'away', carrying: false, ballDistance: 9, inGoal: true }))).toBe('keeper');
    expect(hintSituation(state({ ballSide: null, carrying: false, ballDistance: 9, inGoal: true }))).toBe('keeper');
    expect(hintSituation(state({ inGoal: true, inHands: true }))).toBe('keeperBall');
    expect(hintSituation(state({ rule: 'penalty', restartSide: 'away', inGoal: true }))).toBe('penaltyKeeper');
    const prefs = defaultControlPrefs();
    expect(hintsFor('keeper', { prefs, device: 'keyboard', pick })[0]).toEqual({ keys: 'L', label: 'Springen' });
    expect(hintsFor('keeperBall', { prefs, device: 'gamepad', pick }).map((entry) => entry.keys)).toEqual(['A', 'Y', 'X', 'Linker Stick']);
  });

  it('offers no shot at an indirect free kick', () => {
    const situation = hintSituation(state({ rule: 'freeKick', restartSide: 'home', indirect: true }));
    const labels = hintsFor(situation, { prefs: defaultControlPrefs(), device: 'keyboard', pick }).map((entry) => entry.label);
    expect(labels).toEqual(['Kurz spielen', 'Flanke', 'Zielen']);
    expect(hintSituation(state({ rule: 'freeKick', restartSide: 'home' }))).toBe('freeKick');
    expect(hintSituation(state({ rule: 'freeKick', restartSide: 'away', indirect: true }))).toBeNull();
  });

  it('leaves the switch key out while one player is locked', () => {
    const prefs = defaultControlPrefs();
    for (const situation of ['support', 'tackle', 'chase', 'loose'] as const) for (const device of ['keyboard', 'gamepad'] as const) {
      const labels = (locked: boolean) => hintsFor(situation, { prefs, device, pick, keeper: true, locked }).map((entry) => entry.label);
      expect(labels(false)).toContain('Wechseln');
      expect(labels(true)).toEqual(labels(false).filter((label) => label !== 'Wechseln' && label !== 'Mann wählen'));
    }
  });

  it('names the direct choice of a man by direction while chasing', () => {
    const last = (device: 'keyboard' | 'gamepad', locked = false, keeper = false) => hintsFor('chase', { prefs: defaultControlPrefs(), device, pick, locked, keeper }).at(-1);
    expect(last('keyboard')).toEqual({ keys: 'T V G B', label: 'Mann wählen' });
    // Five entries of that length would need a second line.
    expect(hintsFor('chase', { prefs: defaultControlPrefs(), device: 'keyboard', pick }).length).toBe(4);
    // Also near the own goal, where the keeper can be sent out as well.
    expect(last('keyboard', false, true)).toEqual({ keys: 'T V G B', label: 'Mann wählen' });
    expect(last('gamepad')!.keys).toBe('Rechter Stick');
    expect(last('keyboard', true)!.label).toBe('Zweiter Mann');
  });

  it('plays the ball at an own restart, also when the opponent touched it last', () => {
    const free = { ballSide: null, lastTouch: 'away', carrying: false } as const;
    for (const rule of ['corner', 'throwIn', 'goalKick', 'freeKick', 'penalty', 'kickoff'] as const) {
      expect(actsOnBall(state({ ...free, rule, restartSide: 'home' })), rule).toBe(true);
      expect(actsOnBall(state({ ...free, lastTouch: 'home', rule, restartSide: 'away' })), rule).toBe(false);
    }
    expect(actsOnBall(state(free))).toBe(false);
    expect(actsOnBall(state({ ballSide: 'home', lastTouch: 'away' }))).toBe(true);
  });

  it('names only the picking keys that still pick', () => {
    const bound = bindKey(defaultControlPrefs(), 'pass', 'KeyV');
    expect(hintsFor('chase', { prefs: bound.ok ? bound.prefs : defaultControlPrefs(), device: 'keyboard', pick }).at(-1)).toEqual({ keys: 'T G B', label: 'Mann wählen' });
  });

  it('uses the player\'s own keys and buttons', () => {
    const bound = bindKey(defaultControlPrefs(), 'pass', 'KeyN');
    const prefs = bindButton(bound.ok ? bound.prefs : defaultControlPrefs(), 'pass', 3).prefs;
    expect(hintsFor('ball', { prefs, device: 'keyboard', pick })[0]).toEqual({ keys: 'N', label: 'Pass' });
    expect(hintsFor('ball', { prefs, device: 'gamepad', pick })[0]).toEqual({ keys: 'Y', label: 'Pass' });
  });

  it('names the slide on the lob key and never more than five entries', () => {
    const prefs = defaultControlPrefs();
    expect(hintsFor('tackle', { prefs, device: 'keyboard', pick })).toContainEqual({ keys: 'U', label: 'Grätsche' });
    const all: HintSituation[] = ['ball', 'finish', 'support', 'tackle', 'chase', 'loose', 'header', 'kickoff', 'freeKick', 'indirectFreeKick', 'corner', 'throwIn', 'goalKick', 'penalty', 'penaltyAgainst', 'penaltyKeeper', 'keeper', 'keeperBall'];
    for (const situation of all) {
      const entries = hintsFor(situation, { prefs, device: 'keyboard', pick, keeper: true, ultimate: true });
      expect(entries.length).toBeGreaterThan(0);
      expect(entries.length).toBeLessThanOrEqual(5);
      expect(new Set(entries.map((entry) => entry.keys)).size).toBe(entries.length);
    }
    expect(hintsFor(null, { prefs, device: 'keyboard', pick })).toEqual([]);
  });

  it('holds a value for 400 ms', () => {
    const steady = new SteadyValue<string>('ball');
    expect(steady.next('loose', 1000)).toBe('loose');
    expect(steady.next('ball', 1200)).toBe('loose');
    expect(steady.next('ball', 1400)).toBe('ball');
  });
});

describe('press gate', () => {
  it('ignores a button held through the resume until it is released', () => {
    const gate = new PressGate(), pad = (pressed: boolean) => [{ pressed }, { pressed: false }];
    gate.close();
    gate.poll(pad(true));
    expect(gate.open(0)).toBe(false);
    expect(gate.open(1)).toBe(true);
    gate.poll(pad(true));
    expect(gate.open(0)).toBe(false);
    gate.poll(pad(false));
    expect(gate.open(0)).toBe(true);
  });
});
