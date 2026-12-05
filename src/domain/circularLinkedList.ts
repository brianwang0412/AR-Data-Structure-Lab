import type { Structure } from '../core/types';
export function circularPointers(s: Structure) {
  return s.order.map((id, i) => ({ id, next: s.order[(i + 1) % s.size] }));
}
export function boundedCircularWalk(s: Structure) {
  const result: string[] = [];
  let current = s.order[0];
  for (let i = 0; i < s.size && current; i++) {
    result.push(current);
    current = s.edges.find((e) => e.fromId === current)?.toId!;
  }
  return result;
}
