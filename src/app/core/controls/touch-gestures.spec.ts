import { TouchAction } from '../../data/control-bindings';
import { TouchContext, TouchEdge, TouchGesture } from './touch-gestures';

const ON: TouchContext = { gestures: true, onBall: true, leftHanded: false };
const OFF: TouchContext = { ...ON, onBall: false };
const touch = (action: TouchAction, context: TouchContext) => new TouchGesture(action, context, 100, 100, 1000);
const text = (edges: TouchEdge[]) => edges.map((edge) => `${edge.pressed ? '+' : '-'}${edge.action}`).join(' ');

describe('touch gestures', () => {
  it('turns a quick tap into press and release', () => {
    const tap = touch('pass', ON);
    expect(text(tap.start())).toBe('');
    expect(text(tap.end(103, 98, 1040))).toBe('+pass -pass');
  });

  it('presses the button itself once the finger has rested', () => {
    const hold = touch('shoot', ON);
    hold.start();
    expect(hold.deadline()).toBe(1090);
    expect(text(hold.wait(1089))).toBe('');
    expect(text(hold.wait(1090))).toBe('+shoot');
    expect(hold.deadline()).toBeNull();
    // Later movement is a wobbling thumb, not a swipe.
    expect(text(hold.move(40, 100, 1300))).toBe('');
    expect(text(hold.end(40, 100, 1500))).toBe('-shoot');
  });

  it('gives a finger that is already moving a little longer', () => {
    const slow = touch('pass', ON);
    slow.start();
    slow.move(100, 88, 1080);
    expect(slow.deadline()).toBe(1160);
    expect(text(slow.wait(1090))).toBe('');
    expect(text(slow.move(100, 74, 1130))).toBe('+through');
  });

  it.each([
    ['pass', 0, -30, '+through', '-through'],
    ['pass', -30, 4, '+lob', '-lob'],
    ['pass', 30, 4, '+modifier +pass', '-pass -modifier'],
    ['shoot', -30, 0, '+modifier +shoot', '-shoot -modifier'],
    ['skill', 5, -30, '+modifier +skill', '-skill -modifier'],
    ['switch', 0, -30, '+request', '-request'],
    ['shoot', 30, 0, '+shoot', '-shoot'],
    ['pass', 0, 30, '+pass', '-pass'],
  ] as const)('reads a swipe on %s by %i/%i and holds it until the finger lifts', (action, dx, dy, pressed, released) => {
    const swipe = touch(action, ON);
    swipe.start();
    expect(text(swipe.move(100 + dx, 100 + dy, 1050))).toBe(pressed);
    expect(text(swipe.move(100, 100, 1400))).toBe('');
    expect(text(swipe.end(100, 100, 1600))).toBe(released);
  });

  it('recognises a flick whose movement only arrives with the release', () => {
    const flick = touch('pass', ON);
    flick.start();
    expect(text(flick.end(100, 60, 1050))).toBe('+through -through');
  });

  it('mirrors left and right for left-handed players', () => {
    const lob = touch('pass', { ...ON, leftHanded: true });
    lob.start();
    expect(text(lob.move(130, 100, 1050))).toBe('+lob');
    const sharp = touch('pass', { ...ON, leftHanded: true });
    sharp.start();
    expect(text(sharp.move(70, 100, 1050))).toBe('+modifier +pass');
  });

  it('tackles at once without the ball and can still turn into a slide', () => {
    const slide = touch('pass', OFF);
    expect(text(slide.start())).toBe('+pass');
    expect(slide.deadline()).toBeNull();
    expect(text(slide.move(70, 100, 1150))).toBe('-pass +lob');
    expect(text(slide.end(70, 100, 1200))).toBe('-lob');
  });

  it('keeps the tackle when the finger wanders later or in a direction without a meaning', () => {
    const late = touch('pass', OFF);
    late.start();
    expect(text(late.move(70, 100, 1201))).toBe('');
    expect(text(late.end(70, 100, 1250))).toBe('-pass');
    const right = touch('pass', OFF);
    right.start();
    expect(text(right.end(140, 100, 1050))).toBe('-pass');
  });

  it.each(['sprint', 'jockey', 'ultimate'] as const)('presses %s without waiting', (action) => {
    expect(text(touch(action, ON).start())).toBe(`+${action}`);
  });

  it('has no swipes in the full grid', () => {
    const grid = touch('pass', { ...ON, gestures: false });
    expect(text(grid.start())).toBe('+pass');
    expect(text(grid.end(100, 40, 1050))).toBe('-pass');
  });

  it('sends nothing for a touch taken away before the decision and releases what was held after it', () => {
    const early = touch('pass', ON);
    early.start();
    expect(text(early.cancel())).toBe('');
    expect(early.deadline()).toBeNull();
    const late = touch('shoot', ON);
    late.start();
    late.move(60, 100, 1050);
    expect(text(late.cancel())).toBe('-shoot -modifier');
    expect(text(late.cancel())).toBe('');
  });
});
