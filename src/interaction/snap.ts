export interface Candidate {
  id: string;
  x: number;
  y: number;
  valid: boolean;
  reason?: string;
  structureId: string;
  nodeId?: string;
  index?: number;
}
export class SnapManager {
  current: Candidate | null = null;
  update(x: number, y: number, candidates: Candidate[], scale = 1) {
    const distance = (c: Candidate) => Math.hypot(x - c.x, y - c.y);
    const held = this.current && candidates.find((c) => c.id === this.current!.id && c.valid);
    if (held && distance(held) <= 36 * scale) return (this.current = held);
    const next = candidates
      .filter((c) => c.valid && distance(c) <= 24 * scale)
      .sort((a, b) => distance(a) - distance(b) || a.id.localeCompare(b.id))[0];
    return (this.current = next ?? null);
  }
  reset() {
    this.current = null;
  }
}
