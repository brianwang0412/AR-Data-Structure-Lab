import { expect, it } from 'vitest';
import { Store } from '../../src/commands/dispatcher';
import { nodeSelectionEntries } from '../../src/ui/nodeSelection';

for (const kind of ['FixedArray', 'DynamicArray'] as const) {
  it(`${kind}: duplicate values remain distinct and follow swap/insert/remove/undo indices`, () => {
    const store = new Store();
    expect(store.dispatch({ type: 'create', kind, capacity: 4 }).ok).toBe(true);
    const structureId = store.state.selection!.structureId;
    const run = (command: Parameters<Store['dispatch']>[0]) =>
      expect(store.dispatch({ ...command, structureId }).ok).toBe(true);
    run({ type: 'set', index: 0, value: '67' });
    run({ type: 'set', index: 1, value: '67' });
    const [first, second] = nodeSelectionEntries(store.state.structures[0]);
    expect(first.text).toBe('A1[0] (67)');
    expect(second.text).toBe('A1[1] (67)');
    expect(first.id).not.toBe(second.id);
    run({ type: 'edit', nodeId: first.id, label: '自訂 Label' });
    run({ type: 'swap', index: 0, otherIndex: 1 });
    expect(nodeSelectionEntries(store.state.structures[0])).toEqual([
      { id: second.id, text: 'A1[0] (67)' },
      { id: first.id, text: 'A1[1] (67)' },
    ]);
    run({ type: 'insert', index: 0, value: '99' });
    expect(nodeSelectionEntries(store.state.structures[0]).map((n) => n.text)).toEqual([
      'A1[0] (99)',
      'A1[1] (67)',
      'A1[2] (67)',
    ]);
    run({ type: 'remove', index: 0, action: 'shift', confirmed: true });
    expect(nodeSelectionEntries(store.state.structures[0])[1]).toEqual({
      id: first.id,
      text: 'A1[1] (67)',
    });
    run({ type: 'remove', index: 0, confirmed: true });
    expect(nodeSelectionEntries(store.state.structures[0])).toEqual([
      { id: first.id, text: `A1[${kind === 'FixedArray' ? 1 : 0}] (67)` },
    ]);
    store.undo();
    expect(nodeSelectionEntries(store.state.structures[0])).toHaveLength(2);
    expect(store.state.structures[0].nodes.find((n) => n.id === first.id)?.label).toBe(
      '自訂 Label',
    );
  });
}

it('keeps other structure labels and separates Array rows', () => {
  const store = new Store();
  store.dispatch({ type: 'create', kind: 'SinglyList' });
  store.dispatch({ type: 'add', structureId: store.state.selection!.structureId, value: '67' });
  expect(nodeSelectionEntries(store.state.structures[0])[0].text).toBe('選節點 67 (67)');
  store.dispatch({ type: 'create', kind: 'FixedArray', capacity: 2 });
  store.dispatch({
    type: 'set',
    structureId: store.state.selection!.structureId,
    index: 1,
    value: '',
  });
  expect(nodeSelectionEntries(store.state.structures[1])[0].text).toBe('A2[1] ()');
});
