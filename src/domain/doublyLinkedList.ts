import type { Structure } from '../core/types';
export function doublyPointers(s: Structure) {
  return s.order.map((id, i) => ({
    id,
    prev: s.order[i - 1] ?? null,
    next: s.order[i + 1] ?? null,
  }));
}
