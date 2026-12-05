import type { Structure } from '../core/types';
export function parentOf(s: Structure, id: string) {
  return s.edges.find((e) => e.toId === id)?.fromId ?? null;
}
export function childrenOf(s: Structure, id: string) {
  return s.edges.filter((e) => e.fromId === id).map((e) => e.toId);
}
