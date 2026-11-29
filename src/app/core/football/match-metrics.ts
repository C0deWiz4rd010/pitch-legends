const CAPACITY = 3600;

/** Bounded local diagnostics; never sent to a server or included in simulation state. */
export class MatchMetrics {
  private readonly frame = new Float32Array(CAPACITY);
  private readonly simulation = new Float32Array(CAPACITY);
  private readonly render = new Float32Array(CAPACITY);
  /** Button edge to submitted frame in ms; NaN for frames that consumed no edge. */
  private readonly input = new Float32Array(CAPACITY).fill(NaN);
  private readonly inputToTick = new Float32Array(CAPACITY).fill(NaN);
  private readonly steps = new Uint8Array(CAPACITY);
  private readonly discarded = new Float32Array(CAPACITY);
  private cursor = 0;
  private count = 0;

  record(frame: number, simulation: number, render: number, inputLatency = NaN, inputToTick = NaN, steps = 0, discarded = 0): void {
    this.frame[this.cursor] = frame;
    this.simulation[this.cursor] = simulation;
    this.render[this.cursor] = render;
    this.input[this.cursor] = inputLatency;
    this.inputToTick[this.cursor] = inputToTick;
    this.steps[this.cursor] = steps;
    this.discarded[this.cursor] = discarded;
    this.cursor = (this.cursor + 1) % CAPACITY;
    if (this.count < CAPACITY) this.count++;
  }

  summary() {
    // Each series is sorted once, then every percentile is a lookup.
    const sorted = (series: Float32Array, skipNaN = false) => {
      const values = Float32Array.from(series.subarray(0, this.count));
      if (!skipNaN) return values.sort();
      const kept = values.filter((value) => !Number.isNaN(value));
      return kept.sort();
    };
    const at = (values: Float32Array, p: number) => values[Math.max(0, Math.ceil(values.length * p) - 1)] ?? 0;
    const frame = sorted(this.frame), simulation = sorted(this.simulation), render = sorted(this.render);
    const input = sorted(this.input, true), inputToTick = sorted(this.inputToTick, true);
    let catchUpFrames = 0, maxSteps = 0, discardedMs = 0, longFrames = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.steps[i] > 1) catchUpFrames++;
      if (this.frame[i] > 50) longFrames++;
      maxSteps = Math.max(maxSteps, this.steps[i]);
      discardedMs += this.discarded[i];
    }
    return {
      samples: this.count, frameMedian: at(frame, .5), frameP95: at(frame, .95), frameP99: at(frame, .99),
      simulationP95: at(simulation, .95), renderP95: at(render, .95),
      inputSamples: input.length, inputLatencyP95: at(input, .95), inputToTickP95: at(inputToTick, .95),
      catchUpFrames, maxSteps, discardedMs, longFrames,
    };
  }
}
