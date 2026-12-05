import type { Structure } from '../core/types';
import { adjacency } from './model';
export function undirectedKey(a: string, b: string) {
  return [a, b].sort().join(':');
}
export function degree(s: Structure, id: string) {
  return adjacency(s).list.find((n) => n.id === id)?.out ?? 0;
}
