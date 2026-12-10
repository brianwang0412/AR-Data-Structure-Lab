import { describe, it, expect } from 'vitest';
import { Store } from '../../src/commands/dispatcher';
import { planArrayCellEdit } from '../../src/interaction/arrayCell';
import { createFlatGlyphs } from '../../src/rendering/glyphs';

describe('flat glyphs and direct Array editing', () => {
  it('renders genuinely planar glyphs and rectangle outlines without diagonal crosses', () => {
    const glyphs = createFlatGlyphs();
    try {
      for (const geometry of Object.values(glyphs)) {
        const points = geometry.getAttribute('position');
        for (let i = 0; i < points.count; i++) expect(points.getZ(i)).toBe(0);
      }
      const border = glyphs.rectangleBorder.getAttribute('position');
      expect(border.count).toBe(8);
      for (let i = 0; i < border.count; i += 2)
        expect(border.getX(i) === border.getX(i + 1) || border.getY(i) === border.getY(i + 1)).toBe(
          true,
        );
    } finally {
      Object.values(glyphs).forEach((g) => g.dispose());
    }
  });
  it('edits an occupied cell atomically while preserving ID, label, note, and manual marks', () => {
    const store = new Store();
    store.dispatch({ type: 'create', kind: 'FixedArray', capacity: 4 });
    const id = store.state.selection!.structureId;
    store.dispatch({ type: 'set', structureId: id, index: 2, value: '10' });
    const node = store.state.structures[0].nodes[0];
    store.dispatch({
      type: 'edit',
      structureId: id,
      nodeId: node.id,
      label: '保留標籤',
      note: '保留備註',
    });
    store.dispatch({ type: 'mark', structureId: id, nodeId: node.id });
    const plan = planArrayCellEdit(store.state.structures[0], 2);
    expect(plan.value).toBe('10');
    expect(store.check({ ...plan.command, value: '20' }).ok).toBe(true);
    expect(store.state.structures[0].nodes[0].value).toBe('10');
    expect(store.dispatch({ ...plan.command, value: '20' }).ok).toBe(true);
    expect(store.state.structures[0].nodes[0]).toMatchObject({
      id: node.id,
      value: '20',
      label: '保留標籤',
      note: '保留備註',
      manualLit: true,
    });
    store.undo();
    expect(store.state.structures[0].nodes[0].value).toBe('10');
  });
  it('allows fixed holes and dynamic append, rejects gaps, and distinguishes empty strings', () => {
    const fixed = new Store();
    fixed.dispatch({ type: 'create', kind: 'FixedArray', capacity: 4 });
    const p = planArrayCellEdit(fixed.state.structures[0], 3);
    expect(fixed.dispatch({ ...p.command, value: '' }).ok).toBe(true);
    expect(fixed.state.structures[0].size).toBe(1);
    expect(fixed.state.structures[0].slots[0]).toBe(null);
    const dynamic = new Store();
    dynamic.dispatch({ type: 'create', kind: 'DynamicArray', capacity: 4 });
    expect(() => planArrayCellEdit(dynamic.state.structures[0], 2)).toThrow(/連續/);
    const a = planArrayCellEdit(dynamic.state.structures[0], 0);
    expect(dynamic.dispatch({ ...a.command, value: 'first' }).ok).toBe(true);
    expect(dynamic.state.structures[0].size).toBe(1);
    expect(() => planArrayCellEdit(dynamic.state.structures[0], -1)).toThrow();
    expect(() => planArrayCellEdit(dynamic.state.structures[0], 4)).toThrow();
  });
});
