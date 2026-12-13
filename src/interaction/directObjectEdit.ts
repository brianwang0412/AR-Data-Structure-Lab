import { isList, isTree, type Structure } from '../core/types';

export interface ObjectEditTarget {
  structureId: string;
  nodeId?: string;
  edgeId?: string;
}

export function canDirectObjectEdit(structure: Structure, target: ObjectEditTarget) {
  if (
    structure.id !== target.structureId ||
    !(
      isList(structure) ||
      isTree(structure) ||
      structure.kind.endsWith('Graph') ||
      structure.kind === 'Stack' ||
      structure.kind === 'Queue'
    )
  )
    return false;
  if (target.nodeId && !target.edgeId) return structure.nodes.some((n) => n.id === target.nodeId);
  if (target.edgeId && !target.nodeId) return structure.edges.some((e) => e.id === target.edgeId);
  return false;
}

/** Compare stable IDs, never labels or proximity to a different object. */
export function sameObjectEditTarget(source: ObjectEditTarget, end: ObjectEditTarget | null) {
  return (
    !!end &&
    source.structureId === end.structureId &&
    ((!!source.nodeId && !source.edgeId && source.nodeId === end.nodeId && !end.edgeId) ||
      (!!source.edgeId && !source.nodeId && source.edgeId === end.edgeId && !end.nodeId))
  );
}
