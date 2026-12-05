import { test, expect } from 'vitest';
import { Store } from '../../src/commands/dispatcher';
import { fixedAccess } from '../../src/domain/fixedArray';
import { dynamicAt, nextCapacity } from '../../src/domain/dynamicArray';
import { singlyPointers } from '../../src/domain/singlyLinkedList';
import { doublyPointers } from '../../src/domain/doublyLinkedList';
import { circularPointers, boundedCircularWalk } from '../../src/domain/circularLinkedList';
import { stackPeek } from '../../src/domain/stack';
import { queueIndices, queuePeek } from '../../src/domain/queue';
import { parentOf, childrenOf } from '../../src/domain/generalTree';
import { binaryChildren } from '../../src/domain/binaryTree';
import { inorderKeys } from '../../src/domain/bst';
import { undirectedKey, degree } from '../../src/domain/undirectedGraph';
import { directedKey, directedDegree } from '../../src/domain/directedGraph';
import { kinds } from '../../src/core/types';
test('public domain queries agree with command-owned topology for twelve kinds', () => {
  for (const kind of kinds) {
    const store = new Store();
    store.dispatch({ type: 'create', kind, capacity: 4 });
    const sid = store.state.structures[0].id;
    const send = (c: any) => store.dispatch({ ...c, structureId: sid });
    const s = () => store.state.structures[0];
    const ids: string[] = [];
    for (const [i, value] of ['2', '1', '3'].entries()) {
      const r = send({
        type: 'add',
        value,
        index: kind === 'FixedArray' ? i : undefined,
        action:
          kind === 'GeneralTree' || kind === 'BinaryTree'
            ? i === 0
              ? 'root'
              : 'staging'
            : undefined,
      });
      expect(r.ok, r.message).toBe(true);
      ids.push(s().nodes.at(-1)!.id);
    }
    switch (kind) {
      case 'FixedArray':
        expect(fixedAccess(s(), 2)?.value).toBe('3');
        expect(() => fixedAccess(s(), 4)).toThrow();
        break;
      case 'DynamicArray':
        expect(dynamicAt(s(), 2).value).toBe('3');
        expect(() => dynamicAt(s(), 3)).toThrow();
        expect(nextCapacity(4)).toBe(8);
        break;
      case 'SinglyList':
        expect(singlyPointers(s())[2].next).toBe(null);
        break;
      case 'DoublyList':
        expect(doublyPointers(s())[1].prev).toBe(ids[0]);
        break;
      case 'CircularList':
        expect(circularPointers(s())[2].next).toBe(ids[0]);
        expect(boundedCircularWalk(s())).toEqual(ids);
        break;
      case 'Stack':
        expect(stackPeek(s())?.value).toBe('3');
        break;
      case 'Queue':
        expect(queuePeek(s())?.value).toBe('2');
        expect(queueIndices(s())).toEqual({ front: 0, rear: 2, next: 3 });
        break;
      case 'GeneralTree':
      case 'BinaryTree':
        send({ type: 'connect', nodeId: ids[0], targetId: ids[1], port: 'L' });
        expect(parentOf(s(), ids[1])).toBe(ids[0]);
        expect(childrenOf(s(), ids[0])).toEqual([ids[1]]);
        expect(binaryChildren(s(), ids[0]).left).toBe(ids[1]);
        break;
      case 'BST':
        expect(inorderKeys(s())).toEqual([1, 2, 3]);
        break;
      case 'UndirectedGraph':
        send({ type: 'connect', nodeId: ids[0], targetId: ids[1] });
        expect(undirectedKey(ids[0], ids[1])).toBe(undirectedKey(ids[1], ids[0]));
        expect(degree(s(), ids[1])).toBe(1);
        break;
      case 'DirectedGraph':
        send({ type: 'connect', nodeId: ids[0], targetId: ids[1] });
        expect(directedKey(ids[0], ids[1])).not.toBe(directedKey(ids[1], ids[0]));
        expect(directedDegree(s(), ids[1])).toEqual({ in: 1, out: 0 });
        break;
    }
  }
});
test('import uses authority revision, not a file revision which would stale the monitor', () => {
  const store = new Store();
  store.dispatch({ type: 'create', kind: 'Stack' });
  const old = structuredClone(store.state);
  for (let i = 0; i < 5; i++)
    store.dispatch({ type: 'rename', structureId: old.structures[0].id, name: `n${i}` });
  const before = store.state.revision;
  store.replace(old);
  expect(store.state.revision).toBe(before + 1);
});
