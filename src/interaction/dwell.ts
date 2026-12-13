export const DWELL_MS = 1000;
export interface DwellRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
export interface DwellPointer {
  id: string;
  x: number;
  y: number;
  valid: boolean;
  target: { id: string; rect: DwellRect } | null;
}
export interface DwellProgress {
  owner: string;
  target: string;
  x: number;
  y: number;
  progress: number;
  triggered: boolean;
}
const inside = (p: DwellPointer, r: DwellRect) =>
  p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;

/** Frame-driven timing only: no missing observations count towards a selection. */
export class DwellSelector {
  private current: { owner: string; target: string; since: number } | null = null;
  private entries = new Map<string, { target: string; since: number }>();
  private blocked = new Map<string, DwellRect>();
  private previous: DwellPointer[] = [];
  private last: number | null = null;
  clear() {
    this.cancel();
    this.blocked.clear();
    this.previous = [];
  }
  cancel(block = false) {
    if (block) this.block(this.previous);
    this.current = null;
    this.entries.clear();
    this.last = null;
  }
  /** Also guard buttons newly rendered beneath the waiting hand. */
  block(pointers: DwellPointer[]) {
    for (const p of pointers)
      if (p.target) {
        const r = p.target.rect,
          old = this.blocked.get(p.id);
        this.blocked.set(
          p.id,
          old
            ? {
                left: Math.min(old.left, r.left),
                right: Math.max(old.right, r.right),
                top: Math.min(old.top, r.top),
                bottom: Math.max(old.bottom, r.bottom),
              }
            : { ...r },
        );
      }
  }
  update(
    pointers: DwellPointer[],
    now: number,
    maxGap: number,
    inhibited = false,
  ): DwellProgress | null {
    if (!Number.isFinite(now)) {
      this.cancel();
      return null;
    }
    if (this.last !== null && (now <= this.last || now - this.last > maxGap)) this.cancel();
    this.previous = pointers;
    if (inhibited) {
      this.cancel(true);
      return null;
    }
    this.last = now;
    const eligible = pointers.filter((p) => {
      const barrier = this.blocked.get(p.id);
      if (barrier && p.valid && !inside(p, barrier)) this.blocked.delete(p.id);
      return p.valid && p.target && !this.blocked.has(p.id);
    });
    for (const id of this.entries.keys())
      if (!eligible.some((p) => p.id === id)) this.entries.delete(id);
    for (const p of eligible) {
      if (this.entries.get(p.id)?.target !== p.target!.id)
        this.entries.set(p.id, { target: p.target!.id, since: now });
    }
    let owner = eligible.find((p) => p.id === this.current?.owner);
    if (owner && this.current?.target !== owner.target!.id)
      this.current = { owner: owner.id, target: owner.target!.id, since: now };
    if (!owner) {
      this.current = null;
      owner = eligible.sort(
        (a, b) =>
          this.entries.get(a.id)!.since - this.entries.get(b.id)!.since || a.id.localeCompare(b.id),
      )[0];
      if (owner) this.current = { owner: owner.id, target: owner.target!.id, since: now };
    }
    if (!owner || !this.current) return null;
    const progress = Math.min(1, (now - this.current.since) / DWELL_MS);
    const result = {
      owner: owner.id,
      target: owner.target!.id,
      x: owner.x,
      y: owner.y,
      progress,
      triggered: progress >= 1,
    };
    if (result.triggered) this.cancel(true);
    return result;
  }
}
