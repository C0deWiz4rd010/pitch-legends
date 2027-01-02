import { SHOTS } from './title-data';
import { airtime, CHEER, flightAt, hopAfter, wallsBeside } from './title-juggle';
import { titleLayout, written } from './title-layout';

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

  it('stays clear of every word, shelf and ticket, and never flies in front of the face', () => {
    // Measured in the picture: his ear is .123 to the left of the ball on the boot, at .8 to .9 above it; the ball is .11 wide to each side.
    const { at: [bx, by], metre } = SHOTS['joker']['rest'].ball!;
    for (const [width, height] of [[667, 375], [844, 390], [932, 430], [1024, 768], [1280, 720], [1366, 768], [1920, 1080], [2560, 1080]]) for (const career of [false, true]) for (const zoom of [1, 1.3]) {
      const layout = titleLayout(width / zoom, height / zoom, career, zoom), { scale, x, y } = layout.picture, ball = { x: (bx - x) * scale, y: (by - y) * scale, metre: metre * scale };
      const boxes = written(layout), walls = wallsBeside(ball, boxes), name = `${width}x${height}, ${zoom * 100} %`;
      for (const cheer of [false, true]) for (let count = 0; count < 7; count++) {
        const hop = hopAfter(count, 0, cheer, walls), whole = airtime(hop.height);
        for (let now = 0; now <= whole; now += .01) {
          const { up, side } = flightAt(hop, now), at = { x: ball.x + side * ball.metre, y: ball.y - up * ball.metre }, r = .11 * ball.metre;
          const hit = boxes.find((box) => box.w > 0 && at.x - r < box.x + box.w && at.x + r > box.x && at.y - r < box.y + box.h && at.y + r > box.y);
          expect(hit, `${name}: ${up.toFixed(2)} up, ${side.toFixed(2)} aside`).toBeUndefined();
          if (up > .78 && up < .92) expect(side, `${name}, face`).toBeLessThan(-.19);
        }
      }
    }
  });

  it('goes as far out as it likes where nothing hangs, and stays below what leaves too little room', () => {
    expect(hopAfter(0, 0, true)).toMatchObject({ height: CHEER, side: expect.closeTo(-.687, 5) });
    expect(hopAfter(0, 0, true, [{ from: -.1, out: .25 }])).toMatchObject({ height: CHEER, side: -.25 });
    expect(hopAfter(0, 0, true, [{ from: 0, out: .4 }, { from: .7, out: .05 }])).toMatchObject({ height: .7, side: -.4 });
  });
});
