/**
 * Sine, cosine, arctangent and the exponential out of plain arithmetic. What `Math.sin` returns in the last digit is left to every browser, and
 * one digit decides a tie between two walls of the same length: the same word would lay out another district. Plus, minus, times, divided and the
 * square root are the same everywhere.
 */
const QUARTER = Math.PI / 2, QUARTER_REST = 6.123233995736766e-17;

/** x^start/start! with changing signs, for |x| up to an eighth of a turn. */
function series(x: number, start: 0 | 1): number {
  let term = start ? x : 1, sum = term;
  for (let n = start + 1; n < 22; n += 2) { term *= -(x * x) / (n * (n + 1)); sum += term; }
  return sum;
}

function wave(x: number, turn: number): number {
  const k = Math.round(x / QUARTER), rest = x - k * QUARTER - k * QUARTER_REST, side = (((k + turn) % 4) + 4) % 4, value = series(rest, side % 2 ? 0 : 1);
  return side > 1 ? -value : value;
}
export const sin = (x: number): number => wave(x, 0);
export const cos = (x: number): number => wave(x, 1);

function atan(x: number): number {
  // Halving the angle three times brings it into the reach of a short series.
  let t = x;
  for (let i = 0; i < 3; i++) t = t / (1 + Math.sqrt(1 + t * t));
  let power = t, sum = t;
  for (let n = 3; n < 26; n += 2) { power *= -(t * t); sum += power / n; }
  return sum * 8;
}

export function atan2(y: number, x: number): number {
  if (x === 0 && y === 0) return 0;
  if (Math.abs(x) >= Math.abs(y)) { const angle = atan(y / x); return x > 0 ? angle : y >= 0 ? angle + Math.PI : angle - Math.PI; }
  return (y > 0 ? QUARTER : -QUARTER) - atan(x / y);
}

export function exp(x: number): number {
  const k = Math.round(x / 0.6931471805599453), rest = x - k * 0.6931471805599453;
  let term = 1, sum = 1;
  for (let n = 1; n < 18; n++) { term *= rest / n; sum += term; }
  for (let i = 0; i < Math.abs(k); i++) sum = k > 0 ? sum * 2 : sum / 2;
  return sum;
}
