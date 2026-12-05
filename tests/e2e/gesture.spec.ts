import { test, expect, type Page } from '@playwright/test';
async function mockCamera(page: Page) {
  await page.addInitScript(() => {
    const state = window as any;
    state.__mockHands = [];
    const videoCanvas = document.createElement('canvas');
    videoCanvas.width = 640;
    videoCanvas.height = 360;
    const context = videoCanvas.getContext('2d')!;
    setInterval(() => {
      context.fillStyle = '#203040';
      context.fillRect(0, 0, 640, 360);
    }, 25);
    navigator.mediaDevices.getUserMedia = async () => videoCanvas.captureStream(30);
    class MockWorker {
      onmessage: ((event: MessageEvent) => void) | null = null;
      onerror: any;
      terminated = false;
      postMessage(m: any) {
        if (this.terminated) return;
        if (m.type === 'init')
          setTimeout(
            () => this.onmessage?.(new MessageEvent('message', { data: { type: 'ready' } })),
            10,
          );
        else if (m.type === 'frame') {
          const hands = state.__mockHands.map((h: any) => {
            const x = 1 - h.x / innerWidth,
              y = h.y / innerHeight,
              span = 0.12,
              ratio = h.pinch ? 0.12 : 0.6;
            const landmarks = Array.from({ length: 21 }, () => ({ x, y, z: 0 }));
            landmarks[0] = { x, y: y + 0.14, z: 0 };
            landmarks[5] = { x: x - span / 2, y: y + 0.08, z: 0 };
            landmarks[17] = { x: x + span / 2, y: y + 0.08, z: 0 };
            landmarks[4] = { x: x - (span * ratio) / 2, y, z: 0 };
            landmarks[8] = { x: x + (span * ratio) / 2, y, z: 0 };
            return { landmarks, handedness: h.label ?? 'Left', score: 1 };
          });
          setTimeout(() => {
            if (this.terminated) {
              m.bitmap.close();
              return;
            }
            this.onmessage?.(
              new MessageEvent('message', {
                data: {
                  type: 'result',
                  frameId: m.frameId,
                  captureTimestampMs: m.timestamp,
                  width: m.bitmap.width,
                  height: m.bitmap.height,
                  hands,
                  processingMs: 1,
                  frame: m.bitmap,
                  mode: 'None',
                },
              }),
            );
          }, 5);
        }
      }
      terminate() {
        this.terminated = true;
      }
    }
    state.Worker = MockWorker;
  });
  await page.goto('./');
  await page.evaluate(() => {
    const badge = document.createElement('div');
    badge.textContent = 'MOCK CAMERA / LANDMARKS — NOT REAL HAND ACCEPTANCE';
    badge.style.cssText = 'position:fixed;bottom:2px;left:2px;z-index:100;color:yellow';
    document.body.append(badge);
  });
  await page
    .getByRole('combobox', { name: 'Filter', exact: true })
    .selectOption('Raw', { force: true });
  await page.evaluate(() => {
    (document.activeElement as HTMLElement)?.blur();
  });
  await page.getByRole('button', { name: 'Start Camera', exact: true }).click();
  await expect(page.locator('.status')).toContainText('frame');
}
async function hand(page: Page, x: number, y: number, pinch: boolean) {
  const before = Number(await page.locator('.stage').getAttribute('data-completed')) || 0;
  await page.evaluate(
    (h) => {
      (window as any).__mockHands = [h];
    },
    { x, y, pinch },
  );
  await page.waitForFunction(
    (before) =>
      Number(document.querySelector<HTMLElement>('.stage')!.dataset.completed) >= before + 6,
    before,
  );
}
test('explicit MOCK: gesture UI priority commits exactly once, loss cancels drag', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const network: { url: string; method: string }[] = [];
  page.on('request', (r) => network.push({ url: r.url(), method: r.method() }));
  await mockCamera(page);
  const b = await page.getByRole('button', { name: '建立空容器', exact: true }).boundingBox();
  const x = b!.x + b!.width / 2,
    y = b!.y + b!.height / 2;
  await hand(page, x, y, false);
  await hand(page, x, y, true);
  await expect(page.locator('summary')).toHaveCount(0);
  await hand(page, x, y, false);
  await expect(page.locator('summary')).toHaveCount(1);
  await page.waitForTimeout(300);
  await expect(page.locator('summary')).toHaveCount(1);
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  const heading = page.locator('.scene-label').filter({ hasText: 'FixedArray' }).first();
  const pos = await heading.boundingBox();
  const sx = pos!.x + pos!.width / 2,
    sy = pos!.y - 18;
  for (let i = 1; i <= 8; i++)
    await hand(page, x + ((sx - x) * i) / 8, y + ((sy - y) * i) / 8, false);
  await hand(page, sx, sy, true);
  await expect(page.locator('.stage')).toHaveAttribute('data-phase', /Captured|Dragging/);
  await page.evaluate(() => {
    (window as any).__mockHands = [];
  });
  await page.waitForTimeout(500);
  await expect(page.locator('.notice')).toContainText(/取消|遺失/);
  await page.screenshot({ path: 'Documentation/mock-ar-screenshot.png', fullPage: true });
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.locator('canvas.webgl')).toHaveCount(0);
  expect(
    network.every((r) => r.method === 'GET' && new URL(r.url).origin === 'http://127.0.0.1:4173'),
  ).toBe(true);
  await page.getByRole('button', { name: 'Start Camera', exact: true }).click();
  await expect(page.locator('canvas.webgl')).toHaveCount(1);
  await expect(page.locator('.status')).toContainText('frame');
  await expect(page.locator('summary')).toHaveCount(1);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});
test('explicit MOCK: dual-hand resize preview, both releases commit; token snap only commits on release', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  await page.getByLabel('容量 / 格數 1–32').fill('4');
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  await page.getByRole('button', { name: 'Resize', exact: true }).click();
  const capacity = async () =>
    JSON.parse((await page.locator('details pre').first().textContent())!).capacity;
  const dual = async (left: number, right: number, pinch: boolean) => {
    const before = Number(await page.locator('.stage').getAttribute('data-completed')) || 0;
    await page.evaluate(
      (v) => {
        (window as any).__mockHands = [
          { x: v.left, y: 360, pinch: v.pinch, label: 'Left' },
          { x: v.right, y: 360, pinch: v.pinch, label: 'Right' },
        ];
      },
      { left, right, pinch },
    );
    await page.waitForFunction(
      (before) =>
        Number(document.querySelector<HTMLElement>('.stage')!.dataset.completed) >= before + 6,
      before,
    );
  };
  // A headless software-rendered frame may exceed the real 150 ms watchdog.
  // Explicitly rearm after an asserted safe cancellation; never loosen production thresholds.
  for (let attempt = 0; attempt < 3 && (await capacity()) === 4; attempt++) {
    await dual(420, 650, false);
    await dual(420, 650, true);
    if ((await page.locator('.stage').getAttribute('data-resize')) !== '4') {
      await expect(page.locator('.notice')).toContainText(/取消|遺失/);
      continue;
    }
    await dual(380, 750, true);
    expect(await capacity()).toBe(4);
    await dual(380, 750, false);
    if ((await capacity()) === 4) await expect(page.locator('.notice')).toContainText(/取消|遺失/);
  }
  expect(await capacity()).toBeGreaterThan(4);
  await page.evaluate(() => {
    (window as any).__mockHands = [];
  });
  await page.waitForTimeout(250);
  await page.getByLabel('值 / BST 整數 key').fill('payload');
  await page.getByRole('button', { name: '建立自由 token', exact: true }).click();
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  const token = page.locator('.scene-label').filter({ hasText: 'token payload' });
  const box = await token.boundingBox();
  const sx = box!.x + box!.width / 2,
    sy = box!.y - 18;
  const slot = page.locator('.scene-label').filter({ hasText: 'A1[0]' }).first();
  const target = await slot.boundingBox();
  const tx = target!.x + target!.width / 2,
    ty = target!.y - 18;
  await hand(page, sx, sy, false);
  await hand(page, sx, sy, true);
  for (let i = 1; i <= 8; i++)
    await hand(page, sx + ((tx - sx) * i) / 8, sy + ((ty - sy) * i) / 8, true);
  await expect(token).toHaveCount(1);
  expect(JSON.parse((await page.locator('details pre').first().textContent())!).size).toBe(0);
  await hand(page, tx, ty, false);
  await expect(token).toHaveCount(0);
  expect(
    JSON.parse((await page.locator('details pre').first().textContent())!).columns[0].value,
  ).toBe('payload');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});
