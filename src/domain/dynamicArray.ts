import type { Structure } from '../core/types';
import { requireRule } from './model';
export function dynamicAt(s: Structure, index: number) {
  requireRule(
    s.kind === 'DynamicArray' && Number.isInteger(index) && index >= 0 && index < s.size,
    'BOUNDS',
    'Dynamic Array 索引超過 size',
  );
  return s.nodes.find((n) => n.id === s.slots[index])!;
}
export function nextCapacity(capacity: number, maximum = 32) {
  requireRule(capacity < maximum, 'OVERFLOW', '已達最大容量');
  return Math.min(maximum, capacity * 2);
}
