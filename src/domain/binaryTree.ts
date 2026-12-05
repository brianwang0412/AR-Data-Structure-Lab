import type { Structure } from '../core/types';
export function binaryChildren(s: Structure, id: string) {
  return {
    left: s.edges.find((e) => e.fromId === id && e.port === 'L')?.toId ?? null,
    right: s.edges.find((e) => e.fromId === id && e.port === 'R')?.toId ?? null,
  };
}
