import type { Structure } from '../core/types';
export function stackPeek(s: Structure) {
  return s.nodes.find((n) => n.id === s.order.at(-1)) ?? null;
}
