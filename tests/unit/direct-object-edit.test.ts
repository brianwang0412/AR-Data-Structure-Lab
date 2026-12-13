import { describe, it, expect } from 'vitest';
import { canDirectObjectEdit, sameObjectEditTarget } from '../../src/interaction/directObjectEdit';
import { prepareCreation } from '../../src/ui/creationForm';
import { emptyScene, kinds } from '../../src/core/types';

describe('direct Select editing eligibility and target locks', () => {
  it('supports list/tree/graph and stack/queue nodes while excluding array cells and containers', () => {
    for (const kind of kinds) {
      const structure = prepareCreation(emptyScene(), kind, {
        count: '3',
        capacity: '4',
        value0: kind === 'BST' ? '20' : 'A',
        value1: kind === 'BST' ? '10' : 'B',
        value2: kind === 'BST' ? '30' : 'C',
        occupied0: '有資料',
        occupied1: '有資料',
        occupied2: '有資料',
        root: '1',
        parent2: '1',
        parent3: '1',
        port2: 'L',
        port3: 'R',
        edges: kind.endsWith('Graph') ? '2' : '0',
        from0: '1',
        to0: '2',
        from1: '2',
        to1: '3',
      }).structures[0];
      const supported = !['FixedArray', 'DynamicArray'].includes(kind);
      expect(
        canDirectObjectEdit(structure, {
          structureId: structure.id,
          nodeId: structure.nodes[0].id,
        }),
      ).toBe(supported);
      if (structure.edges[0])
        expect(
          canDirectObjectEdit(structure, {
            structureId: structure.id,
            edgeId: structure.edges[0].id,
          }),
        ).toBe(supported);
      expect(canDirectObjectEdit(structure, { structureId: structure.id })).toBe(false);
      expect(canDirectObjectEdit(structure, { structureId: structure.id, nodeId: 'missing' })).toBe(
        false,
      );
      expect(
        canDirectObjectEdit(structure, { structureId: 'other', nodeId: structure.nodes[0].id }),
      ).toBe(false);
    }
  });
  it('never treats another object, object kind, or container as a matching release', () => {
    const node = { structureId: 's', nodeId: 'n' },
      edge = { structureId: 's', edgeId: 'e' };
    expect(sameObjectEditTarget(node, { ...node })).toBe(true);
    expect(sameObjectEditTarget(edge, { ...edge })).toBe(true);
    expect(sameObjectEditTarget(node, { structureId: 's', nodeId: 'other' })).toBe(false);
    expect(sameObjectEditTarget(node, { structureId: 'other', nodeId: 'n' })).toBe(false);
    expect(sameObjectEditTarget(edge, { structureId: 's', edgeId: 'other' })).toBe(false);
    expect(sameObjectEditTarget(node, edge)).toBe(false);
    expect(sameObjectEditTarget(node, { ...node, edgeId: 'e' })).toBe(false);
    expect(sameObjectEditTarget(node, null)).toBe(false);
    expect(sameObjectEditTarget({ structureId: 's' }, { structureId: 's' })).toBe(false);
  });
});
