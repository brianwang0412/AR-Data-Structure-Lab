import type { Structure } from '../core/types';
import { requireRule } from './model';
export function fixedAccess(s: Structure, index: number) {
  requireRule(
    s.kind === 'FixedArray' && Number.isInteger(index) && index >= 0 && index < s.capacity,
    'BOUNDS',
    'Fixed Array 索引越界',
  );
  return s.nodes.find((n) => n.id === s.slots[index]) ?? null;
}
