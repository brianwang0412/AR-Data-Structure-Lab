import { describe, it, expect } from 'vitest';
import { DwellSelector, type DwellPointer } from '../../src/interaction/dwell';

const pointer = (id = 'a', target = 'one', x = 10): DwellPointer => ({
  id,
  x,
  y: 10,
  valid: true,
  target: target ? { id: target, rect: { left: 0, right: 40, top: 0, bottom: 40 } } : null,
});
function frames(d: DwellSelector, ps: DwellPointer[], start: number, end: number) {
  let result = d.update(ps, start, 150);
  for (let t = start + 100; t <= end; t += 100) result = d.update(ps, t, 150);
  return result;
}
describe('one-second menu dwell', () => {
  it('requires a full second of continuous frames, not 999ms', () => {
    const d = new DwellSelector();
    frames(d, [pointer()], 0, 900);
    expect(d.update([pointer()], 999, 150)?.triggered).toBe(false);
    expect(d.update([pointer()], 1000, 150)?.triggered).toBe(true);
  });
  it('resets immediately on exit or another button; movement inside is allowed', () => {
    const d = new DwellSelector();
    frames(d, [pointer()], 0, 500);
    expect(d.update([pointer('a', 'one', 30)], 600, 150)?.progress).toBe(0.6);
    expect(d.update([pointer('a', '')], 700, 150)).toBeNull();
    expect(d.update([pointer()], 800, 150)?.progress).toBe(0);
    expect(d.update([pointer('a', 'two')], 900, 150)?.progress).toBe(0);
  });
  it('blocks repeated activation and a replacement button in the same rectangle until exit', () => {
    const d = new DwellSelector();
    expect(frames(d, [pointer()], 0, 1000)?.triggered).toBe(true);
    expect(frames(d, [pointer('a', 'replacement')], 1100, 2300)).toBeNull();
    expect(d.update([pointer('a', '', 60)], 2400, 150)).toBeNull();
    expect(d.update([pointer('a', 'replacement')], 2500, 150)?.progress).toBe(0);
    expect(frames(d, [pointer('a', 'replacement')], 2600, 3500)?.triggered).toBe(true);
  });
  it('first entering hand owns selection; a waiting hand must start its own full second', () => {
    const d = new DwellSelector();
    frames(d, [pointer('b')], 0, 300);
    expect(d.update([pointer('a', 'two'), pointer('b')], 400, 150)?.owner).toBe('b');
    const next = d.update([pointer('a', 'two')], 500, 150);
    expect(next).toMatchObject({ owner: 'a', progress: 0, triggered: false });
    expect(frames(d, [pointer('a', 'two')], 600, 1400)?.triggered).toBe(false);
    expect(d.update([pointer('a', 'two')], 1500, 150)?.triggered).toBe(true);
  });
  it('simultaneous entry uses stable hand ID independent of frame order', () => {
    const d = new DwellSelector();
    expect(d.update([pointer('b'), pointer('a', 'two')], 0, 150)?.owner).toBe('a');
    expect(d.update([pointer('b'), pointer('a', 'two')], 100, 150)?.owner).toBe('a');
  });
  it('the owner can switch directly to another button without handing control to the waiting hand', () => {
    const d = new DwellSelector();
    d.update([pointer('b')], 0, 150);
    d.update([pointer('b'), pointer('a', 'two')], 100, 150);
    expect(d.update([pointer('b', 'three'), pointer('a', 'two')], 200, 150)).toMatchObject({
      owner: 'b',
      target: 'three',
      progress: 0,
    });
  });
  it('pinch/busy cancellation blocks until exit, without inheriting progress', () => {
    const d = new DwellSelector();
    frames(d, [pointer()], 0, 700);
    expect(d.update([pointer()], 800, 150, true)).toBeNull();
    expect(frames(d, [pointer()], 900, 2000)).toBeNull();
    d.update([pointer('a', '', 60)], 2100, 150);
    expect(d.update([pointer()], 2200, 150)?.progress).toBe(0);
  });
  it('missing, invalid, stale and out-of-order observations never complete a dwell', () => {
    for (const interruption of ['missing', 'invalid', 'stale', 'old']) {
      const d = new DwellSelector();
      frames(d, [pointer()], 0, 800);
      if (interruption === 'missing') d.update([], 900, 150);
      if (interruption === 'invalid') d.update([{ ...pointer(), valid: false }], 900, 150);
      const t = interruption === 'stale' ? 1100 : interruption === 'old' ? 700 : 1000;
      expect(d.update([pointer()], t, 150)?.progress).toBe(0);
    }
  });
  it('layout cancellation blocks the original area; menu clear starts a new session', () => {
    const d = new DwellSelector();
    frames(d, [pointer()], 0, 600);
    d.cancel(true);
    expect(d.update([pointer('a', 'new')], 700, 150)).toBeNull();
    d.clear();
    expect(d.update([pointer('a', 'new')], 800, 150)?.progress).toBe(0);
  });
  it('a new confirmation rendered beneath a previously idle second hand also requires leaving', () => {
    const d = new DwellSelector();
    frames(d, [pointer('a'), pointer('b', '')], 0, 1000);
    d.block([pointer('b', 'confirmation')]);
    expect(d.update([pointer('b', 'confirmation')], 1100, 150)).toBeNull();
    d.update([pointer('b', '', 60)], 1200, 150);
    expect(d.update([pointer('b', 'confirmation')], 1300, 150)?.progress).toBe(0);
  });
  it('unreliable positions cannot release the post-trigger lock', () => {
    const d = new DwellSelector();
    frames(d, [pointer()], 0, 1000);
    d.update([{ ...pointer('a', '', 60), valid: false }], 1100, 150);
    expect(d.update([pointer()], 1200, 150)).toBeNull();
    d.update([pointer('a', '', 60)], 1300, 150);
    expect(d.update([pointer()], 1400, 150)?.progress).toBe(0);
  });
});
