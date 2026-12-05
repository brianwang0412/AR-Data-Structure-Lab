import { test, expect } from '@playwright/test';
test('real module Worker / CPU model / OpenCV / three preprocessing modes on synthetic frames', async ({
  page,
  request,
}) => {
  await page.goto('./');
  const html = await (await request.get('./')).text();
  const arScript = html.match(/src="([^"]+\.js)"/)![1];
  const bundle = await (await request.get(arScript)).text();
  const workerName = bundle.match(/vision\.worker-[\w-]+\.js/)![0];
  const result = await page.evaluate(async (workerName) => {
    const base = new URL('./', location.href).href;
    const worker = new Worker(`${base}assets/${workerName}`, { type: 'module' });
    try {
      const results: any[] = [];
      let cvStatus = '';
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('worker init timeout')), 30000);
        worker.onerror = (e) => reject(Error(e.message));
        worker.onmessage = (e) => {
          if (e.data.type === 'cv') cvStatus = e.data.error ?? e.data.status;
          if (e.data.type === 'error') reject(Error(e.data.message));
          if (e.data.type === 'ready') {
            clearTimeout(timer);
            resolve();
          }
        };
        worker.postMessage({ type: 'init', base });
      });
      for (const [index, mode] of [
        ...Array(12).fill('None'),
        ...Array(12).fill('Gamma'),
        ...Array(12).fill('CLAHE'),
      ].entries()) {
        const canvas = new OffscreenCanvas(320, 240);
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#333';
        ctx.fillRect(0, 0, 320, 240);
        const bitmap = canvas.transferToImageBitmap();
        results.push(
          await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(Error('frame timeout')), 20000);
            worker.onmessage = (e) => {
              if (e.data.type === 'error') reject(Error(e.data.message));
              if (e.data.type === 'result') {
                clearTimeout(timer);
                e.data.frame.close();
                resolve({
                  mode: e.data.mode,
                  hands: e.data.hands.length,
                  frameId: e.data.frameId,
                  processingMs: e.data.processingMs,
                  cvHeapBytes: e.data.cvHeapBytes,
                });
              }
            };
            worker.postMessage(
              { type: 'frame', bitmap, frameId: index + 1, timestamp: index * 100 + 1, mode },
              [bitmap],
            );
          }),
        );
      }
      return { results, cvStatus };
    } finally {
      worker.terminate();
    }
  }, workerName);
  expect([...new Set(result.results.map((r: any) => r.mode))]).toEqual(['None', 'Gamma', 'CLAHE']);
  expect(result.results.every((r: any) => r.hands === 0)).toBe(true);
  expect(result.cvStatus).not.toContain('Error');
  expect(result.results.at(-1)!.cvHeapBytes).toBeGreaterThan(0);
  expect(new Set(result.results.slice(-8).map((r: any) => r.cvHeapBytes)).size).toBe(1);
  await test.info().attach('worker-preprocessing-measurements.json', {
    body: JSON.stringify(result, null, 2),
    contentType: 'application/json',
  });
});
