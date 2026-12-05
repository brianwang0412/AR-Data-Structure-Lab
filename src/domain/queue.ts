import type { Structure } from '../core/types';
export function queueIndices(s: Structure) {
  return {
    front: s.size ? s.head : null,
    rear: s.size ? (s.head + s.size - 1) % s.capacity : null,
    next: (s.head + s.size) % s.capacity,
  };
}
export function queuePeek(s: Structure) {
  return s.size ? s.nodes.find((n) => n.id === s.slots[s.head])! : null;
}
