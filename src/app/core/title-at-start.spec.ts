import { opensWithTitle } from './title-at-start';

describe('title at the start', () => {
  it('opens for a career at a fresh start', () => {
    expect(opensWithTitle('', 'navigate', true, true)).toBe(true);
    expect(opensWithTitle('/', undefined, true, true)).toBe(true);
  });
  it('stays away after a reload, a step back, on links to a page, without a career and when it is turned off', () => {
    expect(opensWithTitle('', 'reload', true, true)).toBe(false);
    expect(opensWithTitle('', 'back_forward', true, true)).toBe(false);
    expect(opensWithTitle('/squad', 'navigate', true, true)).toBe(false);
    expect(opensWithTitle('', 'navigate', false, true)).toBe(false);
    expect(opensWithTitle('', 'navigate', true, false)).toBe(false);
  });
});
