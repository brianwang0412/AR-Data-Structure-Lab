import { test, expect } from 'vitest';
import { Store, validateScene } from '../../src/commands/dispatcher';
import type { Command, StructureKind } from '../../src/core/types';
function setup(kind: StructureKind) {
  const store = new Store();
  store.dispatch({ type: 'create', kind, capacity: 2 });
  const sid = store.state.structures[0].id;
  const send = (c: Command) => store.dispatch({ ...c, structureId: sid });
  const s = () => store.state.structures[0];
  const add = (value: string, action?: string) => {
    const r = send({ type: 'add', value, action });
    expect(r.ok, r.message).toBe(true);
    return s().nodes.at(-1)!.id;
  };
  return { store, send, s, add };
}
test('BST manual ports validate every ancestor, staged edits and duplicate keys', () => {
  const { send, s, add } = setup('BST');
  const a = add('50'),
    b = add('30'),
    c = add('60', 'staging');
  expect(s().size).toBe(2);
  expect(send({ type: 'connect', nodeId: b, targetId: c, port: 'R' }).code).toBe('BST_ORDER');
  expect(s().nodes.find((n) => n.id === c)?.staging).toBe(true);
  expect(send({ type: 'connect', nodeId: a, targetId: c, port: 'R' }).ok).toBe(true);
  const d = add('20', 'staging');
  expect(send({ type: 'edit', nodeId: d, value: '50' }).code).toBe('DUPLICATE_KEY');
  expect(send({ type: 'remove', nodeId: d }).ok).toBe(true);
  expect(s().root).toBe(a);
  expect(s().size).toBe(3);
});
test('tree disconnection preserves detached subtree in new valid container', () => {
  const { store, send, s, add } = setup('GeneralTree');
  const a = add('A', 'root'),
    b = add('B'),
    c = add('C');
  send({ type: 'connect', nodeId: a, targetId: b });
  send({ type: 'connect', nodeId: b, targetId: c });
  const inner = s().edges.find((e) => e.fromId === b)!.id;
  const outer = s().edges.find((e) => e.fromId === a)!.id;
  expect(send({ type: 'disconnect', edgeId: outer }).code).toBe('CONFIRM');
  expect(send({ type: 'disconnect', edgeId: outer, confirmed: true }).ok).toBe(true);
  const detached = store.state.structures[1];
  expect(detached.root).toBe(b);
  expect(detached.edges[0].id).toBe(inner);
  expect(detached.nodes.map((n) => n.id)).toEqual([b, c]);
  expect(s().size).toBe(1);
  validateScene(store.state);
});
test('full Dynamic Replace does not reallocate, preview has no mutation', () => {
  const { store, send, s, add } = setup('DynamicArray');
  add('a');
  add('b');
  const before = JSON.stringify(store.state);
  expect(store.check({ type: 'insert', structureId: s().id, value: 'c', index: 0 }).ok).toBe(true);
  expect(JSON.stringify(store.state)).toBe(before);
  expect(send({ type: 'replace', index: 0, value: 'x' }).ok).toBe(true);
  expect(s().capacity).toBe(2);
  expect(s().size).toBe(2);
});
for (const kind of [
  'FixedArray',
  'DynamicArray',
  'Stack',
  'Queue',
  'SinglyList',
  'GeneralTree',
  'BinaryTree',
  'BST',
  'UndirectedGraph',
] as const)
  test(`shared snap transfer token → ${kind}, preserves identity atomically`, () => {
    const { store, s } = setup(kind);
    store.dispatch({ type: 'token', value: '10', position: { x: 1, y: 2, z: 0 } });
    const id = store.state.tokens[0].id;
    const r = store.dispatch({
      type: 'moveToken',
      tokenId: id,
      targetId: s().id,
      index: 0,
      position: { x: 0, y: 0, z: 0 },
    });
    expect(r.ok, r.message).toBe(true);
    expect(store.state.tokens).toHaveLength(0);
    expect(s().nodes[0].id).toBe(id);
    expect(s().size).toBe(1);
    validateScene(store.state);
  });
test('import rejects incomplete coordinate and dangerous IDs / row collision', () => {
  const { store, add } = setup('FixedArray');
  add('x');
  const a = structuredClone(store.state);
  (a.structures[0].nodes[0] as any).position = {};
  expect(() => validateScene(a)).toThrow();
  const b = structuredClone(store.state);
  b.structures[0].id = '__proto__';
  expect(() => validateScene(b)).toThrow();
  const c = structuredClone(store.state);
  c.nextRow = 1;
  expect(() => validateScene(c)).toThrow();
});
