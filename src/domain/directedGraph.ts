import type { Structure } from '../core/types';
import { adjacency } from './model';
export function directedKey(from: string, to: string) {
  return `${from}:${to}`;
}
export function directedDegree(s: Structure, id: string) {
  const a = adjacency(s).list.find((n) => n.id === id);
  return { in: a?.in ?? 0, out: a?.out ?? 0 };
}
