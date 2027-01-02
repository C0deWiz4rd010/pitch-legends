import { airtime, CHEER, flightAt, hopAfter } from './title-juggle';

describe('the ball of the joker', () => {
  it('leaves the foot, rises to its height and comes back to the foot', () => {
    for (let count = 0; count < 12; count++) {
      const hop = hopAfter(count, 3, false), whole = airtime(hop.height);
      expect(flightAt(hop, 3)).toMatchObject({ up: 0, side: -0, touch: 0 });
      expect(flightAt(hop, 3 + whole / 2).up).toBeCloseTo(hop.height, 5);
      const landed = flightAt(hop, 3 + whole);
      expect(landed.up).toBeCloseTo(0, 5);
      expect(landed.side).toBeCloseTo(0, 5);
    }
  });

  it('does not hop to the same height all the time, and goes highest for a choice', () => {
    const heights = Array.from({ length: 7 }, (_, count) => hopAfter(count, 0, false).height);
    expect(new Set(heights).size).toBeGreaterThan(4);
    expect(Math.max(...heights)).toBeGreaterThan(2 * Math.min(...heights));
    expect(hopAfter(2, 0, true).height).toBe(CHEER);
    expect(CHEER).toBeGreaterThan(Math.max(...heights));
  });

  it('never flies in front of the face', () => {
    // Measured in the picture: the chin is .77 above the ball on the boot, the hair 1.08; half the head is .17 wide, the ball .11.
    for (const cheer of [false, true]) for (let count = 0; count < 7; count++) {
      const hop = hopAfter(count, 0, cheer), whole = airtime(hop.height);
      for (let now = 0; now <= whole; now += .01) { const { up, side } = flightAt(hop, now); if (up > .66 && up < 1.19) expect(Math.abs(side)).toBeGreaterThan(.3); }
    }
  });
});
