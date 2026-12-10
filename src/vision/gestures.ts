import type { Hand, Point } from './features';

export type Pose = 'palm' | 'back' | 'fist' | 'open' | 'unknown';
export const MENU_HOLD_MS = 1000;
// Geometry uses the unmirrored inference frame. Display mirroring never changes these signs.
export function handPose(hand: Hand, width: number, height: number, reverse = false): Pose {
  if (hand.landmarks.length !== 21 || hand.score <= 0.5) return 'unknown';
  const p = hand.landmarks.map((v) => ({ x: v.x * width, y: v.y * height, z: v.z * width }));
  if (p.some((v) => !Object.values(v).every(Number.isFinite))) return 'unknown';
  const sub = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
  const length = (a: Point) => Math.hypot(a.x, a.y, a.z);
  const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y + a.z * b.z;
  const span = length(sub(p[5], p[17]));
  if (span < 25) return 'unknown';
  const straight = [5, 9, 13, 17].map((i) => {
    const a = sub(p[i + 1], p[i]),
      b = sub(p[i + 3], p[i + 1]);
    return (
      dot(a, b) / Math.max(length(a) * length(b), 0.001) > 0.65 &&
      length(sub(p[i + 3], p[0])) > length(sub(p[i + 1], p[0])) * 1.12
    );
  });
  const curled = [5, 9, 13, 17].every(
    (i) =>
      length(sub(p[i + 1], p[i])) > span * 0.08 &&
      length(sub(p[i + 3], p[0])) < length(sub(p[i + 1], p[0])) * 1.05,
  );
  if (curled && length(sub(p[4], p[9])) < span * 1.2) return 'fist';
  if (!straight.every(Boolean)) return 'unknown';
  if (length(sub(p[4], p[5])) < span * 0.45) return 'open';
  const a = sub(p[5], p[0]),
    b = sub(p[17], p[0]);
  const n = { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
  const facing =
    (n.z / Math.max(length(n), 0.001)) *
    (hand.handedness === 'Right' ? -1 : 1) *
    (reverse ? -1 : 1);
  if (Math.abs(facing) < 0.55) return 'open';
  return facing > 0 ? 'palm' : 'back';
}

export class PoseHold {
  private pose: Pose = 'unknown';
  private since = 0;
  private last = 0;
  private fired = false;
  progress = 0;
  get currentPose() {
    return this.pose;
  }
  update(pose: Pose, time: number, maxGap = 150): Pose | null {
    if (pose !== this.pose || time - this.last > maxGap || time <= this.last) {
      this.since = time;
      this.fired = false;
    }
    this.pose = pose;
    this.last = time;
    this.progress =
      pose === 'palm' || pose === 'back' ? Math.min(1, (time - this.since) / MENU_HOLD_MS) : 0;
    if (this.progress >= 1 && !this.fired) {
      this.fired = true;
      return pose;
    }
    return null;
  }
  reset() {
    this.pose = 'unknown';
    this.last = 0;
    this.progress = 0;
    this.fired = false;
  }
}

// Arrival freshness and capture age are distinct. CPU inference time is not missing tracking time.
export class FrameFreshness {
  lastArrival = 0;
  lastCapture = 0;
  lastId = 0;
  private processingMs: number | null = null;
  get timeoutMs() {
    return Math.max(150, Math.min(300, Math.ceil((this.processingMs ?? 0) * 2 + 50)));
  }
  accept(id: number, capture: number, now: number, processingMs = 0) {
    if (id <= this.lastId || capture <= this.lastCapture || now < capture || now - capture > 500)
      return false;
    if (Number.isFinite(processingMs) && processingMs >= 0) {
      // Increase immediately under load, decay gradually when inference gets faster.
      this.processingMs =
        this.processingMs === null
          ? processingMs
          : Math.max(processingMs, this.processingMs * 0.8 + processingMs * 0.2);
    }
    this.lastId = id;
    this.lastCapture = capture;
    this.lastArrival = now;
    return true;
  }
  stale(now: number) {
    return now - this.lastArrival > this.timeoutMs;
  }
}
