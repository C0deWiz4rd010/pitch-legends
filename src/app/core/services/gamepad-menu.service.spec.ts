import { MenuRect, nearestInDirection } from './gamepad-menu.service';

const box = (left: number, top: number, width = 100, height = 40): MenuRect => ({ left, top, right: left + width, bottom: top + height });

describe('spatial menu navigation', () => {
  // A rail on the left, a row of choices and a wide row below on the right.
  const rail = [box(0, 0), box(0, 50), box(0, 100)];
  const row = [box(200, 0), box(310, 0), box(420, 0)];
  const wide = box(200, 50, 320);
  const all = [...rail, ...row, wide];
  const from = (rect: MenuRect, direction: 'up' | 'down' | 'left' | 'right') => {
    const others = all.filter((candidate) => candidate !== rect);
    return others[nearestInDirection(rect, others, direction)];
  };

  it('stays in the column when moving up and down', () => {
    expect(from(rail[0], 'down')).toBe(rail[1]);
    expect(from(rail[2], 'up')).toBe(rail[1]);
    expect(from(row[1], 'down')).toBe(wide);
  });

  it('stays in the row when moving left and right', () => {
    expect(from(rail[0], 'right')).toBe(row[0]);
    expect(from(row[0], 'right')).toBe(row[1]);
    expect(from(row[0], 'left')).toBe(rail[0]);
    expect(from(rail[1], 'right')).toBe(wide);
  });

  it('stops at the edge', () => {
    expect(from(rail[0], 'up')).toBeUndefined();
    expect(from(rail[0], 'left')).toBeUndefined();
    expect(from(row[2], 'right')).toBeUndefined();
  });

  it('takes the closest one when nothing is straight ahead', () => {
    expect(from(rail[2], 'right')).toBe(wide);
    expect(nearestInDirection(box(0, 0), [], 'down')).toBe(-1);
  });
});
