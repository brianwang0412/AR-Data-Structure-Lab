import type { Structure } from '../core/types';
import { binaryChildren } from './binaryTree';
// Invariant/testing query only. Never produces a DFS/BFS teaching sequence.
export function inorderKeys(s: Structure) {
  const result: number[] = [];
  const seen = new Set<string>();
  function inspect(id: string | null) {
    if (!id || seen.has(id)) return;
    seen.add(id);
    const { left, right } = binaryChildren(s, id);
    inspect(left);
    result.push(s.nodes.find((n) => n.id === id)!.key!);
    inspect(right);
  }
  inspect(s.root);
  return result;
}
