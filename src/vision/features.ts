export interface Point {
  x: number;
  y: number;
  z: number;
}
export interface Hand {
  landmarks: Point[];
  handedness: string;
  score: number;
}
export function distance(a: Point, b: Point, width: number, height: number) {
  return Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);
}
export function pinchRatio(p: Point[], w: number, h: number) {
  return distance(p[4], p[8], w, h) / Math.max(distance(p[5], p[17], w, h), 0.001);
}
export class Pinch {
  active = false;
  epoch = 0;
  private counter = 0;
  armed = false;
  constructor(
    public enter = 0.25,
    public exit = 0.4,
    public frames = 3,
  ) {}
  update(r: number, valid = true): 'start' | 'release' | null {
    if (!valid || !Number.isFinite(r)) {
      this.suspend();
      return null;
    }
    if (!this.armed) {
      if (r > this.exit && ++this.counter >= this.frames) {
        this.armed = true;
        this.counter = 0;
      }
      return null;
    }
    const candidate = this.active ? r > this.exit : r < this.enter;
    if (!candidate) {
      this.counter = 0;
      return null;
    }
    if (++this.counter < this.frames) return null;
    this.counter = 0;
    this.active = !this.active;
    this.epoch++;
    return this.active ? 'start' : 'release';
  }
  suspend() {
    this.active = false;
    this.armed = false;
    this.counter = 0;
    this.epoch++;
  }
}
export class HandIdentity {
  private previous: { id: string; w: Point; label: string }[] = [];
  private serial = 0;
  assign(hands: Hand[], w: number, h: number) {
    const used = new Set<string>();
    let ambiguous = false;
    const result = hands.map((hand) => {
      const candidates = this.previous
        .filter((p) => !used.has(p.id))
        .map((p) => ({
          p,
          d: distance(p.w, hand.landmarks[0], w, h) + (p.label === hand.handedness ? 0 : 30),
        }))
        .sort((a, b) => a.d - b.d);
      if (candidates[1] && Math.abs(candidates[0].d - candidates[1].d) < 35) ambiguous = true;
      const match = candidates[0]?.d < 200 ? candidates[0].p : undefined;
      const ident = match?.id ?? `hand-${++this.serial}`;
      used.add(ident);
      return { ...hand, id: ident };
    });
    if (result.length === 2 && distance(result[0].landmarks[0], result[1].landmarks[0], w, h) < 80)
      ambiguous = true;
    this.previous = result.map((x) => ({ id: x.id, w: x.landmarks[0], label: x.handedness }));
    return { hands: result, ambiguous };
  }
  reset() {
    this.previous = [];
  }
}
