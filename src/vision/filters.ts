export type FilterMode = 'Raw' | 'EMA' | 'OneEuro';
export class SignalFilter {
  private previous: number | undefined;
  private derivative = 0;
  private rawPrevious = 0;
  private time = 0;
  constructor(
    public mode: FilterMode = 'OneEuro',
    public alpha = 0.35,
    public minCutoff = 1.4,
    public beta = 0.025,
  ) {}
  reset() {
    this.previous = undefined;
    this.derivative = 0;
    this.time = 0;
  }
  update(x: number, t: number) {
    const dt = (t - this.time) / 1000;
    if (this.previous === undefined || dt <= 0 || dt > 0.3 || !Number.isFinite(x)) {
      this.previous = x;
      this.rawPrevious = x;
      this.derivative = 0;
      this.time = t;
      return x;
    }
    let a = this.mode === 'Raw' ? 1 : this.alpha;
    if (this.mode === 'OneEuro') {
      const f = (fc: number) => 1 / (1 + 1 / (2 * Math.PI * fc * dt));
      this.derivative += f(1) * ((x - this.rawPrevious) / dt - this.derivative);
      a = f(this.minCutoff + this.beta * Math.abs(this.derivative));
    }
    this.previous += a * (x - this.previous);
    this.rawPrevious = x;
    this.time = t;
    return this.previous;
  }
}
