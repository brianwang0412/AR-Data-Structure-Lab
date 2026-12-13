import { isArray, type Structure } from '../core/types';

/** Array positions come from slots, not labels, values or node creation order. */
export function nodeSelectionEntries(structure: Structure) {
  if (!isArray(structure))
    return structure.nodes.map((n) => ({ id: n.id, text: `選節點 ${n.label} (${n.value})` }));
  const nodes = new Map(structure.nodes.map((n) => [n.id, n]));
  return structure.slots.flatMap((id, index) => {
    const node = id ? nodes.get(id) : undefined;
    return node ? [{ id: node.id, text: `A${structure.row}[${index}] (${node.value})` }] : [];
  });
}
