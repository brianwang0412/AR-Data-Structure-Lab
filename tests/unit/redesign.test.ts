import { describe, expect, it } from 'vitest';
import { handPose, PoseHold, FrameFreshness } from '../../src/vision/gestures';
import { prepareCreation, creationSteps } from '../../src/ui/creationForm';
import { Store, validateScene } from '../../src/commands/dispatcher';
import { kinds } from '../../src/core/types';
import type { Hand } from '../../src/vision/features';
import { GestureFSM } from '../../src/interaction/fsm';

export function openHand(label = 'Right', back = false): Hand {
  const p = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.6, z: 0 }));
  p[0] = { x: 0.5, y: 0.85, z: 0 };
  for (const [j, x] of [
    [5, 0.65],
    [9, 0.55],
    [13, 0.45],
    [17, 0.35],
  ]) {
    for (let k = 0; k < 4; k++) p[j + k] = { x, y: 0.6 - k * 0.12, z: 0 };
  }
  p[4] = { x: 0.85, y: 0.6, z: 0 };
  if ((label === 'Left') !== back) for (const v of p) v.x = 1 - v.x;
  return { landmarks: p, handedness: label, score: 1 };
}
describe('2026-12 gesture/menu redesign', () => {
  it('adapts result freshness within 150–300ms; a real gap still suspends and cannot release', () => {
    const clock = new FrameFreshness();
    clock.accept(1, 1000, 1100, 100);
    expect(clock.timeoutMs).toBe(250);
    expect(clock.stale(1300)).toBe(false);
    expect(clock.stale(1351)).toBe(true);
    clock.accept(2, 1200, 1400, 200);
    expect(clock.timeoutMs).toBe(300);
    const fsm = new GestureFSM(clock.timeoutMs);
    fsm.capture('a', 'Move', 1400, 1);
    expect(fsm.release(1620, 2)).toBe(true);
    fsm.capture('a', 'Move', 1700, 3);
    expect(fsm.stale(2001)).toBe('suspend');
    fsm.update(2010);
    expect(fsm.release(2011, 4)).toBe(false);
    const hold = new PoseHold();
    for (let t = 100; t < 1100; t += 200) expect(hold.update('palm', t, 250)).toBe(null);
    expect(hold.update('palm', 1100, 250)).toBe('palm');
  });
  it('separates inference age from arrival gaps without extending the 150ms loss threshold', () => {
    const clock = new FrameFreshness();
    expect(clock.accept(1, 1000, 1100)).toBe(true);
    expect(clock.stale(1190)).toBe(false); // capture is 190ms old, result arrived only 90ms ago
    expect(clock.accept(2, 1100, 1200)).toBe(true);
    expect(clock.stale(1351)).toBe(true);
    expect(clock.accept(1, 1300, 1400)).toBe(false);
    expect(clock.accept(3, 1200, 1800)).toBe(false);
  });
  it('distinguishes both palm orientations for either handedness; rejects edge-on and poor tracking', () => {
    for (const label of ['Left', 'Right']) {
      expect(handPose(openHand(label), 640, 480)).toBe('palm');
      expect(handPose(openHand(label, true), 640, 480)).toBe('back');
      expect(handPose(openHand(label), 640, 480, true)).toBe('back');
    }
    const h = openHand();
    h.score = 0.4;
    expect(handPose(h, 640, 480)).toBe('unknown');
    const fist = openHand();
    for (const i of [5, 9, 13, 17]) {
      fist.landmarks[i + 1].y = 0.5;
      fist.landmarks[i + 3].y = 0.7;
    }
    fist.landmarks[4] = { x: 0.55, y: 0.6, z: 0 };
    expect(handPose(fist, 640, 480)).toBe('fist');
  });
  it('requires one continuous second per hand for palm and back; fires once and gaps reset', () => {
    for (const pose of ['palm', 'back'] as const) {
      const left = new PoseHold(),
        right = new PoseHold();
      for (let t = 100; t < 1100; t += 100) expect(left.update(pose, t)).toBe(null);
      expect(left.update(pose, 1099)).toBe(null);
      expect(left.progress).toBeCloseTo(0.999);
      expect(right.update(pose, 1100)).toBe(null);
      expect(left.update(pose, 1100)).toBe(pose);
      expect(left.update(pose, 1200)).toBe(null);
      expect(left.update(pose, 1501)).toBe(null);
      expect(left.progress).toBe(0);
      expect(left.update('unknown', 1600)).toBe(null);
    }
  });
  it('creates all twelve real structures as validated drafts; commits once and undoes as one operation', () => {
    for (const kind of kinds) {
      const store = new Store();
      const data = {
        name: kind,
        capacity: '4',
        count: '3',
        value0: '20',
        value1: '10',
        value2: '30',
        occupied0: '有資料',
        occupied1: '空格',
        occupied2: '有資料',
        occupied3: '空格',
        root: '2',
        parent1: '2',
        parent3: '2',
        port1: 'L',
        port3: 'R',
        edges: '2', // unrelated graph fields must never create edges in another structure kind
        from0: '1',
        to0: '2',
        from1: '2',
        to1: '3',
      };
      const draft = prepareCreation(store.state, kind, data);
      validateScene(draft);
      expect(store.state.structures).toHaveLength(0);
      expect(store.commitDraft(draft, 0).ok).toBe(true);
      expect(store.state.structures).toHaveLength(1);
      expect(store.state.revision).toBe(1);
      store.undo();
      expect(store.state.structures).toHaveLength(0);
    }
  });
  it('refuses cyclic trees, occupied binary ports, duplicate keys/edges without changing the scene', () => {
    const store = new Store();
    const data = {
      count: '3',
      value0: '1',
      value1: '2',
      value2: '3',
      root: '1',
      parent2: '3',
      parent3: '2',
    };
    expect(() => prepareCreation(store.state, 'GeneralTree', data)).toThrow(/循環/);
    expect(() =>
      prepareCreation(store.state, 'BinaryTree', {
        ...data,
        parent2: '1',
        parent3: '1',
        port2: 'L',
        port3: 'L',
      }),
    ).toThrow();
    expect(() => prepareCreation(store.state, 'BST', { ...data, value1: '1' })).toThrow();
    expect(() =>
      prepareCreation(store.state, 'UndirectedGraph', {
        ...data,
        edges: '2',
        from0: '1',
        to0: '2',
        from1: '2',
        to1: '1',
      }),
    ).toThrow();
    expect(store.state.revision).toBe(0);
    const draft = prepareCreation(store.state, 'Queue', { capacity: '4', count: '0' });
    store.dispatch({ type: 'create', kind: 'Stack' });
    expect(store.commitDraft(draft, 0).ok).toBe(false);
    expect(store.state.structures[0].kind).toBe('Stack');
  });
  it('preserves empty slots versus actual empty strings and dynamically adds input steps', () => {
    const store = new Store();
    const draft = prepareCreation(store.state, 'FixedArray', {
      capacity: '2',
      occupied0: '有資料',
      value0: '',
      occupied1: '空格',
    });
    expect(draft.structures[0].slots[0]).not.toBe(null);
    expect(draft.structures[0].slots[1]).toBe(null);
    expect(creationSteps('Queue', { capacity: '2', count: '3' })[2].validate?.('3')).toBeTruthy();
  });
});
