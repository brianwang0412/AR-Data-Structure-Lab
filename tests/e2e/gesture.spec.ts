import { test, expect, type Page } from '@playwright/test';
export async function mockCamera(page: Page) {
  await page.addInitScript(() => {
    const state = window as any;
    state.__mockHands = [];
    state.__mockDelay = 5;
    state.__cameraRequests = 0;
    state.__cameraStreams = [];
    const videoCanvas = document.createElement('canvas');
    videoCanvas.width = 640;
    videoCanvas.height = 360;
    const context = videoCanvas.getContext('2d')!;
    setInterval(() => {
      context.fillStyle = '#203040';
      context.fillRect(0, 0, 640, 360);
    }, 25);
    navigator.mediaDevices.getUserMedia = async () => {
      state.__cameraRequests++;
      const stream = videoCanvas.captureStream(30);
      state.__cameraStreams.push(stream);
      return stream;
    };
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
          const delay = state.__mockDelay;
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
            if (h.pose) {
              landmarks[0] = { x, y: y + 0.12, z: 0 };
              for (const [i, dx] of [
                [5, 0.06],
                [9, 0.02],
                [13, -0.02],
                [17, -0.06],
              ])
                for (let k = 0; k < 4; k++)
                  landmarks[i + k] = { x: x + dx, y: y - 0.03 - k * 0.045, z: 0 };
              landmarks[4] = { x: x + 0.15, y: y - 0.03, z: 0 };
              if (h.pose === 'fist') {
                for (const i of [5, 9, 13, 17]) {
                  landmarks[i + 1].y = y - 0.07;
                  landmarks[i + 3].y = y + 0.04;
                }
                landmarks[4] = { x: x + 0.02, y, z: 0 };
              }
              if ((h.label === 'Left') !== (h.pose === 'back'))
                for (const v of landmarks) v.x = 2 * x - v.x;
              // Keep the palm anchor at the requested point for all poses.
              const cx = [0, 5, 9, 13, 17].reduce((sum, i) => sum + landmarks[i].x, 0) / 5;
              const cy = [0, 5, 9, 13, 17].reduce((sum, i) => sum + landmarks[i].y, 0) / 5;
              for (const v of landmarks) {
                v.x += x - cx;
                v.y += y - cy;
              }
            }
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
                  processingMs: delay,
                  frame: m.bitmap,
                  mode: 'None',
                },
              }),
            );
            if (delay >= 200) state.__delayedResults = (state.__delayedResults ?? 0) + 1;
          }, delay);
        }
      }
      terminate() {
        this.terminated = true;
      }
    }
    state.Worker = MockWorker;
  });
  await page.goto('./');
  await page.keyboard.press('F2');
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
  await page.getByRole('button', { name: '建立空容器', exact: true }).scrollIntoViewIfNeeded();
}
export async function hand(page: Page, x: number, y: number, pinch: boolean) {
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
async function slotPoint(page: Page, index: number) {
  const b = await page
    .locator('.scene-label')
    .filter({ hasText: `A1[${index}]` })
    .first()
    .boundingBox();
  return { x: b!.x + b!.width / 2, y: b!.y - 18 };
}
async function pinchSlot(page: Page, index: number) {
  const p = await slotPoint(page, index);
  await hand(page, p.x, p.y, false);
  await hand(page, p.x, p.y, true);
  await hand(page, p.x, p.y, false);
}
test('explicit MOCK: direct fixed Array pinch edits the locked index with summary, cancel, and identity preservation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await mockCamera(page);
  await page.getByLabel('容量 / 格數 1–32').fill('4');
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  await page.keyboard.press('F2');
  const data = async () => JSON.parse((await page.locator('details pre').first().textContent())!);
  const form = page.locator('.guided-form:not([hidden])');
  await pinchSlot(page, 1);
  await expect(page.locator('.pinch-notice')).toHaveAttribute('data-outcome', 'triggered');
  await expect(form.getByLabel('索引 1 的內容', { exact: true })).toBeFocused();
  await form.getByLabel('索引 1 的內容', { exact: true }).fill('10');
  await page.keyboard.press('Enter');
  expect((await data()).size).toBe(0);
  await page.keyboard.press('Enter');
  expect((await data()).columns[1].value).toBe('10');
  await page.keyboard.press('F2');
  await pinchSlot(page, 1);
  await expect(form.getByLabel('索引 1 的內容', { exact: true })).toHaveValue('10');
  const selectedId = await page.locator('pre').evaluateAll(
    (els) =>
      els
        .map((el) => {
          try {
            return JSON.parse(el.textContent!);
          } catch {
            return null;
          }
        })
        .find((v) => v?.value === '10')?.id,
  );
  await form.getByLabel('索引 1 的內容', { exact: true }).fill('20');
  await page.keyboard.press('Enter');
  expect((await data()).columns[1].value).toBe('10');
  await page.keyboard.press('Escape');
  await expect(form.getByLabel('索引 1 的內容', { exact: true })).toHaveValue('20');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  const editedId = await page.locator('pre').evaluateAll(
    (els) =>
      els
        .map((el) => {
          try {
            return JSON.parse(el.textContent!);
          } catch {
            return null;
          }
        })
        .find((v) => v?.value === '20')?.id,
  );
  expect(editedId).toBe(selectedId);
  expect((await data()).columns.map((c: any) => c.value)).toEqual([null, '20', null, null]);
  const valueBox = await page.locator('.cell-value').boundingBox();
  await expect(page.locator('.cell-value')).toHaveText('20');
  const indexBox = await page
    .locator('.scene-label')
    .filter({ hasText: 'A1[1]' })
    .first()
    .boundingBox();
  expect(valueBox!.y + valueBox!.height).toBeLessThan(indexBox!.y);
  await page.keyboard.press('F2');
  const a = await slotPoint(page, 1),
    b = await slotPoint(page, 2);
  await hand(page, a.x, a.y, false);
  await hand(page, a.x, a.y, true);
  await hand(page, b.x, b.y, true);
  await hand(page, b.x, b.y, false);
  await expect(form).toHaveCount(0);
  await expect(page.locator('.notice')).toContainText('同一索引');
  expect((await data()).columns[2].value).toBe(null);
  await hand(page, a.x, a.y, false);
  await hand(page, a.x, a.y, true);
  await poses(page, []);
  await expect(form).toHaveCount(0);
  expect((await data()).columns[1].value).toBe('20');
  await page.screenshot({ path: 'Documentation/flat-array-mock.png', fullPage: true });
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});
test('explicit MOCK: direct Dynamic Array pinch refuses gaps and appends only at size', async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await mockCamera(page);
  await page.getByRole('combobox', { name: '類型', exact: true }).selectOption('DynamicArray');
  await page.getByLabel('容量 / 格數 1–32').fill('4');
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  await page.keyboard.press('F2');
  await pinchSlot(page, 2);
  await expect(page.locator('.notice')).toContainText('不能跳到 2');
  await expect(page.locator('.guided-form:not([hidden])')).toHaveCount(0);
  await pinchSlot(page, 0);
  const form = page.locator('.guided-form:not([hidden])');
  await form.getByLabel('索引 0 的內容', { exact: true }).fill('first');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  const data = JSON.parse((await page.locator('details pre').first().textContent())!);
  expect(data.size).toBe(1);
  expect(data.columns.map((c: any) => c.value)).toEqual(['first', null, null, null]);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});
test('explicit MOCK: direct Array edit can rearm after a delayed result without opening or committing a stale editor', async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await mockCamera(page);
  await page.getByLabel('容量 / 格數 1–32').fill('4');
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  await page.keyboard.press('F2');
  const p = await slotPoint(page, 0);
  await hand(page, p.x, p.y, false);
  await hand(page, p.x, p.y, true);
  await page.evaluate(() => {
    (window as any).__mockDelay = 220;
  });
  await page.waitForFunction(() => (window as any).__delayedResults >= 2);
  await expect(page.locator('.guided-form:not([hidden])')).toHaveCount(0);
  expect(JSON.parse((await page.locator('details pre').first().textContent())!).size).toBe(0);
  await page.evaluate(() => {
    (window as any).__mockDelay = 5;
  });
  await hand(page, p.x, p.y, false);
  await hand(page, p.x, p.y, true);
  await hand(page, p.x, p.y, false);
  await expect(
    page.locator('.guided-form:not([hidden])').getByLabel('索引 0 的內容', { exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Control+Alt+x');
});
test('explicit MOCK: camera shortcuts work inside forms, stop tracks, ignore repeat, and preserve drafts', async ({
  page,
}) => {
  await mockCamera(page);
  await page.getByRole('button', { name: '自訂資料（逐欄輸入）', exact: true }).click();
  const field = page
    .locator('.guided-form:not([hidden])')
    .getByLabel('容器名稱（可留空）', { exact: true });
  await field.fill('快捷鍵草稿');
  await page.keyboard.press('Control+Alt+c');
  expect(await page.evaluate(() => (window as any).__cameraRequests)).toBe(1);
  await page.keyboard.press('Control+Alt+x');
  await expect(page.locator('.status')).toContainText('相機已停止');
  await expect(page.locator('canvas.webgl')).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      (window as any).__cameraStreams[0]
        .getTracks()
        .every((t: MediaStreamTrack) => t.readyState === 'ended'),
    ),
  ).toBe(true);
  await expect(field).toHaveValue('快捷鍵草稿');
  await page.evaluate(() =>
    document.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'c',
        code: 'KeyC',
        ctrlKey: true,
        altKey: true,
        repeat: true,
        bubbles: true,
      }),
    ),
  );
  expect(await page.evaluate(() => (window as any).__cameraRequests)).toBe(1);
  await page.keyboard.press('Control+Alt+c');
  await expect(page.locator('.status')).toContainText('frame');
  expect(await page.evaluate(() => (window as any).__cameraRequests)).toBe(2);
  await expect(field).toHaveValue('快捷鍵草稿');
  await page.keyboard.press('Control+Alt+x');
  await expect(page.locator('canvas.webgl')).toHaveCount(0);
});
test('explicit MOCK: stopping a pending camera start cannot let its late rejection stop a newer start', async ({
  page,
}) => {
  await mockCamera(page);
  await page.keyboard.press('Control+Alt+x');
  await page.evaluate(() => {
    const original = navigator.mediaDevices.getUserMedia;
    let calls = 0;
    navigator.mediaDevices.getUserMedia = async () => {
      if (++calls === 1)
        return new Promise<MediaStream>((_resolve, reject) => {
          (window as any).__rejectOldCamera = reject;
        });
      return original();
    };
  });
  await page.keyboard.press('Control+Alt+c');
  await page.waitForFunction(() => (window as any).__rejectOldCamera);
  await page.keyboard.press('Control+Alt+x');
  await page.keyboard.press('Control+Alt+c');
  await expect(page.locator('.status')).toContainText('frame');
  const before = Number(await page.locator('.stage').getAttribute('data-completed'));
  await page.evaluate(() =>
    (window as any).__rejectOldCamera(new DOMException('old request denied', 'NotAllowedError')),
  );
  await page.waitForFunction(
    (before) =>
      Number(document.querySelector<HTMLElement>('.stage')!.dataset.completed) >= before + 6,
    before,
  );
  await expect(page.locator('canvas.webgl')).toHaveCount(1);
  await expect(page.locator('.status')).toContainText('frame');
  await page.keyboard.press('Control+Alt+x');
});
test('explicit MOCK: UI pinch recovers after a late result, then selects after PINCH to unknown release', async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await mockCamera(page);
  const box = await page.getByRole('button', { name: '建立空容器', exact: true }).boundingBox();
  const x = box!.x + box!.width / 2,
    y = box!.y + box!.height / 2;
  const layers = await page.evaluate(
    ({ x, y }) => ({
      skeleton: Number(getComputedStyle(document.querySelector('.skeleton')!).zIndex),
      menu: Number(getComputedStyle(document.querySelector('.gesture-menu')!).zIndex),
      passThrough: getComputedStyle(document.querySelector('.skeleton')!).pointerEvents,
      hit: document.elementFromPoint(x, y)?.closest('button')?.textContent,
    }),
    { x, y },
  );
  expect(layers.skeleton).toBeGreaterThan(layers.menu);
  expect(layers.passThrough).toBe('none');
  expect(layers.hit).toBe('建立空容器');
  await hand(page, x, y, false);
  await hand(page, x, y, true);
  await expect(page.locator('.pinch-notice')).toHaveAttribute('data-outcome', 'locked');
  await expect(page.locator('.stage')).toHaveAttribute('data-phase', /Captured|Dragging/);
  await page.evaluate(() => {
    (window as any).__mockDelay = 220;
  });
  await page.waitForFunction(() => (window as any).__delayedResults >= 2);
  await expect(page.locator('.pinch-notice')).toHaveAttribute('data-outcome', 'cancelled');
  await expect(page.locator('summary')).toHaveCount(0);
  await page.evaluate(() => {
    (window as any).__mockDelay = 5;
  });
  await hand(page, x, y, false);
  await hand(page, x, y, true);
  await expect(page.locator('.pinch-notice')).toHaveAttribute('data-outcome', 'locked');
  await page.screenshot({ path: 'Documentation/skeleton-menu-mock.png', fullPage: true });
  await hand(page, x, y, false);
  const released = JSON.parse((await page.locator('.stage').getAttribute('data-gestures'))!)[0];
  expect(released.pose).toBe('unknown');
  expect(released.active).toBe(false);
  await expect(page.locator('.pinch-notice')).toHaveAttribute('data-outcome', 'triggered');
  await expect(page.locator('summary')).toHaveCount(1);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});
test('explicit MOCK: gesture UI priority commits exactly once, loss cancels drag', async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 540 });
  const network: { url: string; method: string }[] = [];
  page.on('request', (r) => network.push({ url: r.url(), method: r.method() }));
  await mockCamera(page);
  const b = await page.getByRole('button', { name: '建立空容器', exact: true }).boundingBox();
  const x = b!.x + b!.width / 2,
    y = b!.y + b!.height / 2;
  for (let attempt = 0; attempt < 3 && (await page.locator('summary').count()) === 0; attempt++) {
    await hand(page, x, y, false);
    await hand(page, x, y, true);
    await expect(page.locator('summary')).toHaveCount(0);
    await hand(page, x, y, false);
    if ((await page.locator('summary').count()) === 0)
      await expect(page.locator('.notice')).toContainText(/取消|遺失|重新武裝/);
  }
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

async function poses(
  page: Page,
  values: { x: number; y: number; pose?: string; pinch?: boolean; label?: string }[],
  frames = 6,
) {
  const before = Number(await page.locator('.stage').getAttribute('data-completed')) || 0;
  await page.evaluate((values) => {
    (window as any).__mockHands = values;
  }, values);
  await page.waitForFunction(
    ({ before, frames }) =>
      Number(document.querySelector<HTMLElement>('.stage')!.dataset.completed) >= before + frames,
    { before, frames },
  );
  if (values.length && values.every((v) => v.pose === 'palm' || (!v.pose && !v.pinch))) {
    await page.waitForFunction((values) => {
      const current = JSON.parse(
        document.querySelector<HTMLElement>('.stage')!.dataset.gestures ?? '[]',
      );
      return (
        current.length === values.length &&
        current.every((p: any) =>
          values.some((v) => v.pose === 'palm') ? p.fistArmed : p.armed && !p.active,
        )
      );
    }, values);
  }
}
test('explicit MOCK: one-second palm/back menu, top-layer bounds, close while typing preserves draft', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  await page.keyboard.press('F2');
  await poses(page, [{ x: 800, y: 400, pose: 'palm', label: 'Right' }], 2);
  await expect(page.locator('.gesture-menu')).toBeHidden();
  await expect(page.locator('.gesture-menu')).toBeVisible({ timeout: 6000 });
  const box = await page.locator('.gesture-menu').boundingBox();
  expect(box!.x).toBe(0);
  expect(box!.width).toBeLessThanOrEqual(1280 / 3 + 0.01);
  expect(
    await page.locator('.gesture-menu').evaluate((el) => Number(getComputedStyle(el).zIndex)),
  ).toBeGreaterThan(10);
  await poses(page, [{ x: 800, y: 400, pose: 'back', label: 'Right' }], 2);
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await expect(page.locator('.gesture-menu')).toBeHidden({ timeout: 6000 });
  await poses(page, []);
  await page.keyboard.press('F2');
  await page.getByRole('button', { name: '自訂資料（逐欄輸入）', exact: true }).click();
  await page.keyboard.type('DRAFT');
  await hand(page, 800, 400, false);
  await hand(page, 800, 400, true);
  await expect(page.locator('.gesture-menu')).toBeHidden();
  await expect(page.locator('summary')).toHaveCount(0);
  await page.keyboard.press('F2');
  await expect(page.locator('.guided-form:not([hidden]) input')).toHaveValue('DRAFT');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});
test('explicit MOCK: fist moves the whole structure as preview; valid open commits once; loss rolls back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await mockCamera(page);
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  await page.getByRole('button', { name: '取消選取', exact: true }).click();
  await page.keyboard.press('F2');
  const data = async () => JSON.parse((await page.locator('details pre').first().textContent())!);
  const initial = (await data()).position;
  const title = page.locator('.scene-label').filter({ hasText: 'FixedArray' }).first();
  const b = await title.boundingBox();
  expect(b!.y).toBeGreaterThan(18); // newly built labels must already have their projected position
  const x = b!.x + b!.width / 2,
    y = b!.y - 18;
  const grabAt = async (x: number, y: number, unchanged: unknown) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      await poses(page, [{ x, y, pose: 'palm', label: 'Right' }]);
      expect(
        JSON.parse((await page.locator('.stage').getAttribute('data-gestures'))!)[0].pose,
      ).toBe('palm');
      await poses(page, [{ x, y, pose: 'fist', label: 'Right' }]);
      expect(
        JSON.parse((await page.locator('.stage').getAttribute('data-gestures'))!)[0].pose,
      ).toBe('fist');
      if ((await page.locator('.gesture-feedback').textContent())!.includes('握拳移動中')) return;
      expect((await data()).position).toEqual(unchanged);
      test.info().annotations.push({
        type: 'rearm',
        description: `Software-rendered fist attempt ${attempt + 1}: no grab/commit; explicitly reopen hand before retry`,
      });
    }
  };
  await grabAt(x, y, initial);
  await expect(page.locator('.gesture-feedback')).toContainText('握拳移動中');
  await poses(page, [{ x: x + 80, y: y + 40, pose: 'fist', label: 'Right' }]);
  expect((await data()).position).toEqual(initial);
  const preview = await title.boundingBox();
  expect(preview!.x).toBeGreaterThan(b!.x + 50);
  await poses(page, [{ x: x + 80, y: y + 40, pose: 'palm', label: 'Right' }]);
  const placed = (await data()).position;
  expect(placed.x).toBeGreaterThan(initial.x);
  const label = await title.boundingBox();
  const next = { x: label!.x + label!.width / 2, y: label!.y - 18, label: 'Right' };
  await grabAt(next.x, next.y, placed);
  await expect(page.locator('.gesture-feedback')).toContainText('握拳移動中');
  await poses(page, [{ ...next, x: next.x + 60, pose: 'fist' }]);
  await poses(page, []);
  expect((await data()).position).toEqual(placed);
  await expect(page.locator('.notice')).toContainText(/取消|遺失/);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});
test('explicit MOCK: 100ms inference results sustain Resize; loss still cancels without committing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await mockCamera(page);
  await page.getByLabel('容量 / 格數 1–32').fill('4');
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  await page.getByRole('button', { name: 'Resize', exact: true }).click();
  await page.evaluate(() => {
    (window as any).__mockDelay = 100;
  });
  const pair = (pinch: boolean, spread = 0) => [
    { x: 400 - spread, y: 350, pinch, label: 'Left' },
    { x: 680 + spread, y: 350, pinch, label: 'Right' },
  ];
  for (let attempt = 0; attempt < 3; attempt++) {
    await poses(page, pair(false));
    await poses(page, pair(true));
    if ((await page.locator('.stage').getAttribute('data-resize')) === '4') break;
    await expect(page.locator('.notice')).toContainText(/取消|遺失|重新武裝/);
    expect(JSON.parse((await page.locator('details pre').first().textContent())!).capacity).toBe(4);
  }
  await expect(page.locator('.stage')).toHaveAttribute('data-resize', '4');
  await poses(page, pair(true, 60));
  await expect(page.locator('.stage')).toHaveAttribute('data-resize', /[5-9]|\d{2}/);
  const capacity = () =>
    page
      .locator('details pre')
      .first()
      .textContent()
      .then((t) => JSON.parse(t!).capacity);
  expect(await capacity()).toBe(4);
  await poses(page, []);
  expect(await capacity()).toBe(4);
  await expect(page.locator('.stage')).toHaveAttribute('data-resize', '');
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
  await page.keyboard.press('F2');
  await page.getByLabel('值 / BST 整數 key').fill('payload');
  await page.getByRole('button', { name: '建立自由 token', exact: true }).click();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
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
