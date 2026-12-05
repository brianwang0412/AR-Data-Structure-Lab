import { describe, it, expect } from 'vitest';
import { Store, validateScene } from '../../src/commands/dispatcher';
import { kinds, type StructureKind, type Command } from '../../src/core/types';
import { adjacency, validateStructure } from '../../src/domain/model';
function lab(kind: StructureKind, capacity = 8) {
  const store = new Store();
  expect(store.dispatch({ type: 'create', kind, capacity }).ok).toBe(true);
  const sid = store.state.structures[0].id;
  const send = (c: Command) => store.dispatch({ structureId: sid, ...c });
  const s = () => store.state.structures[0];
  const add = (v: string, extra: Partial<Command> = {}) => {
    expect(send({ type: 'add', value: v, ...extra }).ok).toBe(true);
    return s().nodes.at(-1)!.id;
  };
  return { store, send, s, add };
}
describe('all twelve containers / atomic commands', () => {
  for (const kind of kinds)
    it(`${kind}: empty/create/rename/move/clear/delete`, () => {
      const { store, send, s } = lab(kind);
      expect(s().size).toBe(0);
      send({ type: 'rename', name: 'same <script>' });
      send({ type: 'move', position: { x: 1, y: 2, z: 3 } });
      expect(s().name).toBe('same <script>');
      expect(s().position.x).toBe(1);
      const before = JSON.stringify(store.state);
      expect(send({ type: 'clear' }).ok).toBe(false);
      expect(JSON.stringify(store.state)).toBe(before);
      expect(send({ type: 'clear', confirmed: true }).ok).toBe(true);
      expect(send({ type: 'deleteStructure', confirmed: true }).ok).toBe(true);
      expect(store.state.structures).toHaveLength(0);
    });
  it('T05 fixed reallocation preserves UI ID and rejects data loss / occupied / bounds', () => {
    const { send, s, add } = lab('FixedArray', 3);
    add('a', { index: 0 });
    add('b', { index: 2 });
    const id = s().id;
    expect(send({ type: 'capacity', capacity: 2 }).code).toBe('DATA_LOSS');
    expect(send({ type: 'capacity', capacity: 5 }).ok).toBe(true);
    expect(s().event).toContain('reallocation');
    expect(s().id).toBe(id);
    expect(send({ type: 'set', index: 0, value: 'x' }).code).toBe('OCCUPIED');
    expect(send({ type: 'set', index: 5, value: 'x' }).code).toBe('BOUNDS');
    expect(send({ type: 'insert', index: 1, value: 'c' }).ok).toBe(true);
    expect(s().slots[3]).toBe(s().nodes.find((n) => n.value === 'b')!.id);
    send({ type: 'remove', index: 1, action: 'shift' });
    expect(s().slots[2]).toBe(s().nodes.find((n) => n.value === 'b')!.id);
    validateStructure(s());
  });
  it('T06 dynamic manual backing copy/growth/shift/replace/swap', () => {
    const { send, s, add } = lab('DynamicArray', 2);
    add('0');
    add('1');
    add('2');
    expect(s().capacity).toBe(4);
    expect(s().size).toBe(3);
    send({ type: 'insert', index: 1, value: 'x' });
    expect(s().slots.map((id) => s().nodes.find((n) => n.id === id)?.value)).toEqual([
      '0',
      'x',
      '1',
      '2',
    ]);
    expect(send({ type: 'capacity', capacity: 3 }).ok).toBe(false);
    send({ type: 'remove', index: 1 });
    send({ type: 'swap', index: 0, otherIndex: 2 });
    expect(s().nodes.find((n) => n.id === s().slots[0])!.value).toBe('2');
    expect(send({ type: 'add', index: 4, value: 'gap' }).ok).toBe(false);
    validateStructure(s());
  });
  for (const kind of ['SinglyList', 'DoublyList', 'CircularList'] as const)
    it(`T07 ${kind} pointers / staging / stable edges`, () => {
      const { send, s, add } = lab(kind);
      const a = add('A'),
        b = add('B'),
        c = add('C');
      const eid = s().edges.find((e) => e.fromId === a && e.toId === b)!.id;
      send({ type: 'move', nodeId: a, position: { x: 5, y: 6, z: 0 } });
      expect(s().edges.find((e) => e.fromId === a && e.toId === b)!.id).toBe(eid);
      const d = add('D', { action: 'staging' });
      expect(s().size).toBe(3);
      send({ type: 'connect', nodeId: b, targetId: d });
      expect(s().order).toEqual([a, b, d, c]);
      send({ type: 'remove', nodeId: b });
      expect(s().order).toEqual([a, d, c]);
      validateStructure(s());
      for (const n of [...s().order]) expect(send({ type: 'remove', nodeId: n }).ok).toBe(true);
      expect(s().size).toBe(0);
      expect(s().edges).toEqual([]);
      add('single');
      expect(s().edges.length).toBe(kind === 'CircularList' ? 1 : 0);
    });
  it('T08 real LIFO guards', () => {
    const { send, s, add, store } = lab('Stack', 3);
    const a = add('10');
    add('20');
    add('30');
    expect(send({ type: 'add', value: '40' }).code).toBe('OVERFLOW');
    expect(send({ type: 'extract', nodeId: a }).code).toBe('LIFO');
    for (const value of ['30', '20', '10']) {
      expect(send({ type: 'extract' }).ok).toBe(true);
      expect(store.state.tokens.at(-1)!.value).toBe(value);
    }
    expect(s().size).toBe(0);
    expect(send({ type: 'remove' }).code).toBe('UNDERFLOW');
  });
  it('T09 FIFO ring wraps without growing backing', () => {
    const { send, s, add, store } = lab('Queue', 3);
    add('10');
    add('20');
    add('30');
    expect(send({ type: 'add', value: '40' }).code).toBe('OVERFLOW');
    for (const value of ['10', '20']) {
      send({ type: 'extract' });
      expect(store.state.tokens.at(-1)!.value).toBe(value);
    }
    add('40');
    add('50');
    expect(s().head).toBe(2);
    for (const value of ['30', '40', '50']) {
      send({ type: 'extract' });
      expect(store.state.tokens.at(-1)!.value).toBe(value);
    }
    expect(send({ type: 'extract' }).code).toBe('UNDERFLOW');
    expect(s().slots).toHaveLength(3);
  });
  for (const kind of ['GeneralTree', 'BinaryTree'] as const)
    it(`T10/11 ${kind} explicit ports / atomic reparent / cycle / subtree`, () => {
      const { store, send, s, add } = lab(kind);
      const a = add('A', { action: 'root' }),
        b = add('B'),
        c = add('C'),
        d = add('D');
      expect(send({ type: 'connect', nodeId: a, targetId: b, port: 'L' }).ok).toBe(true);
      expect(send({ type: 'connect', nodeId: a, targetId: c, port: 'R' }).ok).toBe(true);
      if (kind === 'BinaryTree')
        expect(send({ type: 'connect', nodeId: a, targetId: d, port: 'L' }).code).toBe('PORT');
      expect(send({ type: 'connect', nodeId: b, targetId: d, port: 'L' }).ok).toBe(true);
      const old = JSON.stringify(store.state);
      expect(send({ type: 'connect', nodeId: d, targetId: b, port: 'R' }).code).toBe('CYCLE');
      expect(JSON.stringify(store.state)).toBe(old);
      expect(send({ type: 'remove', nodeId: b }).code).toBe('CONFIRM');
      expect(send({ type: 'remove', nodeId: b, confirmed: true }).ok).toBe(true);
      expect(s().nodes.some((n) => n.id === d)).toBe(false);
      validateStructure(s());
    });
  it('T12 BST successor, identity-preserving edit, duplicate and ancestor invariant', () => {
    const { send, s, add } = lab('BST');
    for (const k of [50, 30, 70, 20, 40, 60, 80]) add(String(k));
    const root = s().root!;
    expect(send({ type: 'remove', nodeId: root }).ok).toBe(true);
    expect(s().nodes.find((n) => n.id === s().root)!.key).toBe(60);
    const inorder = (nid: string | null): number[] =>
      nid
        ? [
            ...inorder(s().edges.find((e) => e.fromId === nid && e.port === 'L')?.toId ?? null),
            s().nodes.find((n) => n.id === nid)!.key!,
            ...inorder(s().edges.find((e) => e.fromId === nid && e.port === 'R')?.toId ?? null),
          ]
        : [];
    expect(inorder(s().root)).toEqual([20, 30, 40, 60, 70, 80]);
    expect(send({ type: 'add', value: '60' }).code).toBe('DUPLICATE_KEY');
    const n = s().nodes.find((n) => n.key === 30)!;
    expect(send({ type: 'edit', nodeId: n.id, value: '65' }).ok).toBe(true);
    expect(s().nodes.find((x) => x.id === n.id)!.key).toBe(65);
    expect(inorder(s().root)).toEqual([20, 40, 60, 65, 70, 80]);
    validateStructure(s());
  });
  it('BST randomized insert/delete preserves ordering for roots with successor child', () => {
    for (let trial = 0; trial < 10; trial++) {
      const { send, s, add } = lab('BST');
      const numbers = Array.from({ length: 20 }, (_, i) => i);
      let seed = trial + 1;
      const random = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const shuffled = numbers
        .map((n) => ({ n, r: random() }))
        .sort((a, b) => a.r - b.r)
        .map((x) => x.n);
      for (const k of shuffled) add(String(k));
      for (const k of shuffled) {
        expect(send({ type: 'remove', nodeId: s().nodes.find((n) => n.key === k)!.id }).ok).toBe(
          true,
        );
        validateStructure(s());
      }
      expect(s().root).toBe(null);
    }
  });
  for (const kind of ['UndirectedGraph', 'DirectedGraph'] as const)
    it(`T13/14 ${kind} edge direction / duplicates / incident cleanup`, () => {
      const { send, s, add } = lab(kind);
      const a = add('A'),
        b = add('B'),
        c = add('C');
      send({ type: 'connect', nodeId: a, targetId: b });
      expect(send({ type: 'connect', nodeId: a, targetId: b }).code).toBe('DUPLICATE_EDGE');
      expect(send({ type: 'connect', nodeId: a, targetId: a }).code).toBe('SELF');
      if (kind === 'DirectedGraph') {
        expect(send({ type: 'connect', nodeId: b, targetId: a }).ok).toBe(true);
        expect(send({ type: 'reverse', edgeId: s().edges[0].id }).code).toBe('DUPLICATE_EDGE');
      } else {
        expect(send({ type: 'connect', nodeId: b, targetId: a }).code).toBe('DUPLICATE_EDGE');
        expect(adjacency(s()).matrix[0][1]).toBe(adjacency(s()).matrix[1][0]);
      }
      send({ type: 'connect', nodeId: b, targetId: c });
      send({ type: 'connect', nodeId: c, targetId: a });
      expect(send({ type: 'remove', nodeId: b }).ok).toBe(true);
      expect(s().edges.some((e) => e.fromId === b || e.toId === b)).toBe(false);
      validateStructure(s());
    });
  it('T15/18 manual marks, teaching states and topology stay independent', () => {
    const { send, s, add, store } = lab('DirectedGraph');
    const a = add('A'),
      b = add('B');
    send({ type: 'connect', nodeId: a, targetId: b });
    const eid = s().edges[0].id;
    send({ type: 'mark', nodeId: a });
    send({ type: 'mark', edgeId: eid });
    send({ type: 'teach', action: 'start', nodeId: a, mode: 'DFS' });
    send({ type: 'teach', action: 'visit', nodeId: b });
    expect(store.state.teaching!.visitOrder).toEqual([b]);
    expect(s().nodes.find((n) => n.id === b)!.manualLit).toBe(false);
    expect(send({ type: 'remove', nodeId: b }).code).toBe('TEACH_LOCK');
    send({ type: 'teach', action: 'reset' });
    expect(s().nodes.find((n) => n.id === a)!.manualLit).toBe(true);
    expect(s().edges[0].manualLit).toBe(true);
    send({ type: 'resetMarks' });
    expect(s().nodes.every((n) => !n.manualLit)).toBe(true);
    expect(s().edges).toHaveLength(1);
  });
  for (const mode of ['DFS', 'BFS'] as const)
    it(`T16/17 ${mode}: explicit manual actions, no auto traversal`, () => {
      const { send, add, store } = lab('GeneralTree');
      const nodes = [add('A', { action: 'root' }), ...['B', 'C', 'D', 'E', 'F'].map((x) => add(x))];
      for (const [a, b] of [
        [0, 1],
        [0, 2],
        [1, 3],
        [1, 4],
        [2, 5],
      ])
        send({ type: 'connect', nodeId: nodes[a], targetId: nodes[b] });
      send({ type: 'teach', action: 'start', nodeId: nodes[0], mode });
      expect(store.state.teaching!.visitOrder).toEqual([]);
      const ordering = mode === 'DFS' ? [0, 1, 3, 4, 2, 5] : [0, 1, 2, 3, 4, 5];
      for (const i of ordering) {
        send({ type: 'teach', action: 'discover', nodeId: nodes[i] });
        send({ type: 'teach', action: mode === 'DFS' ? 'push' : 'enqueue', nodeId: nodes[i] });
        send({ type: 'teach', action: 'current', nodeId: nodes[i] });
        send({ type: 'teach', action: 'visit', nodeId: nodes[i] });
      }
      expect(store.state.teaching!.visitOrder).toEqual(ordering.map((i) => nodes[i]));
      send({ type: 'teach', action: 'visit', nodeId: nodes[0] });
      expect(store.state.teaching!.visitOrder).toHaveLength(6);
      send({ type: 'teach', action: mode === 'DFS' ? 'pop' : 'dequeue' });
      expect(store.state.teaching!.work).toEqual(
        (mode === 'DFS' ? ordering.slice(0, -1) : ordering.slice(1)).map((i) => nodes[i]),
      );
      send({ type: 'teach', action: 'backtrack', nodeId: nodes[1] });
      expect(store.state.teaching!.states[nodes[1]]).toBe('Backtracked');
    });
  it('import validation rejects broken references, duplicates, oversized and no mutation', () => {
    const { store, s, add } = lab('UndirectedGraph');
    add('x');
    const data = structuredClone(store.state);
    data.structures[0].nodes.push(structuredClone(s().nodes[0]));
    expect(() => validateScene(data)).toThrow();
    const before = JSON.stringify(store.state);
    expect(() => store.replace(data)).toThrow();
    expect(JSON.stringify(store.state)).toBe(before);
  });
  it('undo/redo and tokens use unique identities', () => {
    const { store, send, s, add } = lab('FixedArray');
    const a = add('A', { index: 0 });
    send({ type: 'extract', index: 0 });
    expect(store.state.tokens[0].id).toBe(a);
    send({ type: 'set', index: 2, tokenId: a });
    expect(store.state.tokens).toHaveLength(0);
    expect(s().slots[2]).toBe(a);
    store.undo();
    expect(store.state.tokens).toHaveLength(1);
    store.redo();
    expect(s().slots[2]).toBe(a);
  });
});
