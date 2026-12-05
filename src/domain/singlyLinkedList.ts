import type { Structure } from '../core/types';
export function singlyPointers(s: Structure) {
  return s.order.map((id, i) => ({ id, next: s.order[i + 1] ?? null }));
}
