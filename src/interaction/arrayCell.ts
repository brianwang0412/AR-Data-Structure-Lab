import { isArray, type Structure, type Command } from '../core/types';

/** Plan an explicit value edit without replacing an occupied node's identity or marks. */
export function planArrayCellEdit(
  array: Structure,
  index: number,
): { command: Command; value: string; occupied: boolean } {
  if (!isArray(array) || !Number.isInteger(index) || index < 0 || index >= array.capacity)
    throw Error('請選擇 Array 容量範圍內的索引格。');
  if (array.kind === 'DynamicArray' && index > array.size)
    throw Error(
      `Dynamic Array 必須保持連續：請先在索引 ${array.size} 新增資料，不能跳到 ${index}。`,
    );
  const node = array.nodes.find((n) => n.id === array.slots[index]);
  return {
    command: node
      ? { type: 'edit', structureId: array.id, nodeId: node.id }
      : { type: array.kind === 'FixedArray' ? 'set' : 'add', structureId: array.id, index },
    value: node?.value ?? '',
    occupied: !!node,
  };
}
