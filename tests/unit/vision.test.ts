import { describe, it, expect } from 'vitest';
import { SignalFilter } from '../../src/vision/filters';
import { Pinch, pinchRatio, HandIdentity, type Point } from '../../src/vision/features';
import {
  contentRect,
  landmarkToScreen,
  screenToNdc,
  segmentDistance,
} from '../../src/interaction/mapping';
import { GestureFSM } from '../../src/interaction/fsm';
import { SnapManager } from '../../src/interaction/snap';
import { preprocess, gammaLut } from '../../src/vision/preprocessing';
describe('vision and gesture safety', () => {
  it('pixel aspect ratio invariant normalized pinch', () => {
    const p: Point[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
    p[5] = { x: 0.1, y: 0.1, z: 0 };
    p[17] = { x: 0.3, y: 0.1, z: 0 };
    p[4] = { x: 0.1, y: 0.2, z: 0 };
    p[8] = { x: 0.14, y: 0.2, z: 0 };
    expect(pinchRatio(p, 1280, 720)).toBeCloseTo(0.2);
    expect(pinchRatio(p, 640, 360)).toBeCloseTo(0.2);
  });
  it('pinch 3 frames enter/exit, no loss release, rearm open', () => {
    const p = new Pinch();
    for (let i = 0; i < 3; i++) p.update(0.5);
    expect(p.update(0.1)).toBe(null);
    p.update(0.1);
    expect(p.update(0.1)).toBe('start');
    for (let i = 0; i < 10; i++) expect(p.update(0.3)).toBe(null);
    p.suspend();
    expect(p.update(0.5)).toBe(null);
    p.update(0.5);
    p.update(0.5);
    for (let i = 0; i < 3; i++) p.update(0.1);
    p.update(0.5);
    p.update(0.5);
    expect(p.update(0.5)).toBe('release');
    expect(p.update(0.5)).toBe(null);
  });
  it('EMA and OneEuro dt reset', () => {
    const ema = new SignalFilter('EMA', 0.5);
    expect(ema.update(0, 1)).toBe(0);
    expect(ema.update(10, 17)).toBe(5);
    expect(ema.update(20, 1000)).toBe(20);
    const euro = new SignalFilter('OneEuro');
    euro.update(0, 1);
    expect(euro.update(10, 17)).toBeGreaterThan(0);
    expect(euro.update(4, 17)).toBe(4);
  });
  it('letterbox mirror, NDC y-up, segment hit', () => {
    expect(contentRect(1000, 1000, 1280, 720)).toEqual({
      x: 0,
      y: 218.75,
      width: 1000,
      height: 562.5,
    });
    expect(landmarkToScreen(0, 0, 1000, 1000, 1280, 720)).toEqual({ x: 1000, y: 218.75 });
    expect(screenToNdc(0, 0, 1000, 1000)).toEqual({ x: -1, y: 1 });
    expect(segmentDistance({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(3);
  });
  it('FSM release once; stale suspended cannot commit even recovered', () => {
    const f = new GestureFSM();
    f.capture('a', 'Move', 10, 1);
    f.update(20);
    expect(f.release(30, 2)).toBe(true);
    expect(f.release(31, 2)).toBe(false);
    f.capture('a', 'Move', 100, 3);
    expect(f.stale(251)).toBe('suspend');
    f.update(260);
    expect(f.release(270, 4)).toBe(false);
    expect(f.stale(600)).toBe('cancel');
    expect(f.target).toBe(null);
  });
  it('snap valid candidates only, stable ties, hysteresis', () => {
    const s = new SnapManager();
    const candidates = [
      { id: 'b', x: 20, y: 0, valid: true, structureId: 's' },
      { id: 'a', x: -20, y: 0, valid: true, structureId: 's' },
      { id: 'invalid', x: 0, y: 0, valid: false, structureId: 's' },
    ];
    expect(s.update(0, 0, candidates)?.id).toBe('a');
    expect(s.update(10, 0, candidates)?.id).toBe('a');
    expect(s.update(18, 0, candidates)?.id).toBe('b');
    expect(s.update(100, 100, candidates)).toBe(null);
  });
  it('gamma and CLAHE deterministic, finite, alpha preserved, raw unchanged', () => {
    const raw = new Uint8ClampedArray(32 * 32 * 4).fill(50);
    for (let i = 3; i < raw.length; i += 4) raw[i] = 255;
    const copy = raw.slice();
    preprocess(copy, 32, 32, 'None');
    expect(copy).toEqual(raw);
    expect(gammaLut()[50]).toBeGreaterThan(50);
    preprocess(copy, 32, 32, 'Gamma');
    expect(copy[0]).toBeGreaterThan(50);
    const clahe = raw.slice();
    preprocess(clahe, 32, 32, 'CLAHE');
    expect(clahe.every(Number.isFinite)).toBe(true);
    expect(clahe.filter((_, i) => i % 4 === 3).every((x) => x === 255)).toBe(true);
  });
  it('crossed wrists flag ambiguity', () => {
    const h = (x: number, label: string) => ({
      landmarks: Array.from({ length: 21 }, () => ({ x, y: 0.5, z: 0 })),
      handedness: label,
      score: 1,
    });
    const ids = new HandIdentity();
    expect(ids.assign([h(0.2, 'Left'), h(0.8, 'Right')], 1280, 720).ambiguous).toBe(false);
    expect(ids.assign([h(0.49, 'Left'), h(0.51, 'Right')], 1280, 720).ambiguous).toBe(true);
  });
});
