import { describe, expect, it } from 'vitest';
import { clearHandMetrics } from '../../src/vision/trackingMetrics';

describe('current-frame hand telemetry retention', () => {
  it('clears historical hand IDs while preserving diagnostics and their references', () => {
    const feedback = { outcome: 'triggered', history: ['edited'] };
    const metrics: Record<string, unknown> = {
      'hand-1': { pose: 'open' },
      'hand-9999': { pose: 'fist' },
      hands: 2,
      delegate: 'CPU/WASM',
      status: 'ready',
      processingMs: 100,
      uiPinch: feedback,
    };
    clearHandMetrics(metrics);
    expect(metrics).toEqual({
      hands: 0,
      delegate: 'CPU/WASM',
      status: 'ready',
      processingMs: 100,
      uiPinch: feedback,
    });
    expect(metrics.uiPinch).toBe(feedback);
    clearHandMetrics(metrics);
    expect(metrics.hands).toBe(0);
  });

  it('keeps payload bounded for 18,000 simulated frames with 36,000 distinct identities', () => {
    let metrics: Record<string, unknown> = { delegate: 'CPU/WASM' };
    let largestPayload = 0;
    for (let frame = 0; frame < 18000; frame++) {
      clearHandMetrics(metrics);
      // Rapid identity churn: much faster than normal hand loss/reacquisition.
      metrics[`hand-${frame * 2 + 1}`] = { ratio: 0.5, pose: 'open' };
      metrics[`hand-${frame * 2 + 2}`] = { ratio: 0.5, pose: 'open' };
      metrics = { ...metrics, hands: 2, processingMs: 100 };
      expect(Object.keys(metrics).filter((k) => /^hand-\d+$/.test(k))).toHaveLength(2);
      largestPayload = Math.max(largestPayload, JSON.stringify(metrics).length);
    }
    expect(largestPayload).toBeLessThan(200);
    clearHandMetrics(metrics);
    expect(Object.keys(metrics).some((k) => /^hand-\d+$/.test(k))).toBe(false);
  });
});
