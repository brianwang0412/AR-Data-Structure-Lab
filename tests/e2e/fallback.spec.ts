import { test, expect } from '@playwright/test';
test('explicit synthetic camera: worker initialization failure uses real throttled main-thread CPU fallback', async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 360;
    const ctx = c.getContext('2d')!;
    setInterval(() => {
      ctx.fillStyle = '#203040';
      ctx.fillRect(0, 0, c.width, c.height);
    }, 40);
    navigator.mediaDevices.getUserMedia = async () => c.captureStream(25);
    (window as any).Worker = class {
      onmessage: any;
      onerror: any;
      postMessage(m: any) {
        if (m.type === 'init')
          setTimeout(
            () =>
              this.onmessage?.(
                new MessageEvent('message', {
                  data: { type: 'error', message: 'EXPLICIT TEST: worker unavailable' },
                }),
              ),
            10,
          );
      }
      terminate() {}
    };
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Start Camera', exact: true }).click();
  await expect(page.locator('.status')).toContainText('frame', { timeout: 30000 });
  const url = (await page.locator('a.link').getAttribute('href'))!;
  const monitor = await context.newPage();
  await monitor.goto(url);
  await expect(monitor.locator('pre').filter({ hasText: 'Worker 不相容' })).toHaveCount(1);
  await expect(monitor.locator('pre').filter({ hasText: 'Worker 不相容' })).toContainText(
    'fallback',
  );
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.locator('canvas.webgl')).toHaveCount(0);
});
