import { test, expect, type Page, type Locator } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

async function observeTracking(page: Page) {
  await page.evaluate(() => {
    const state = window as any;
    const session = new URL(
      (document.querySelector('a.link') as HTMLAnchorElement).href,
    ).searchParams.get('session');
    state.__trackingProbe = { latest: null, maxHands: 0, invalid: 0, ids: new Set(), count: 0 };
    state.__trackingChannel = new BroadcastChannel(`ar-data-structure-lab.v1.${session}`);
    state.__trackingChannel.onmessage = ({ data }: MessageEvent) => {
      if (data.type !== 'SNAPSHOT' || typeof data.trackingMetrics.hands !== 'number') return;
      const m = data.trackingMetrics,
        p = state.__trackingProbe;
      const ids = Object.keys(m).filter((k) => /^hand-\d+$/.test(k));
      ids.forEach((id) => p.ids.add(id));
      p.maxHands = Math.max(p.maxHands, ids.length);
      if (ids.length !== m.hands) p.invalid++;
      p.count++;
      p.latest = {
        keys: ids.length,
        hands: m.hands,
        frame: m.frameId,
        renderFps: m.renderFps,
        processingMs: m.processingMs,
        softwareLatencyMs: m.softwareLatencyMs,
        trackingBytes: new TextEncoder().encode(JSON.stringify(m)).length,
      };
    };
  });
}

test('explicit MOCK: tracking telemetry drops lost IDs and clears on stop/restart', async ({
  page,
}) => {
  await mockCamera(page);
  await observeTracking(page);
  for (let cycle = 0; cycle < 4; cycle++) {
    await hand(page, 1000, 550, false);
    await expect
      .poll(() => page.evaluate(() => (window as any).__trackingProbe.latest?.hands))
      .toBe(1);
    await page.evaluate(() => {
      (window as any).__mockHands = [];
    });
    await expect
      .poll(() => page.evaluate(() => (window as any).__trackingProbe.latest?.hands))
      .toBe(0);
    expect(await page.evaluate(() => (window as any).__trackingProbe.latest.keys)).toBe(0);
  }
  await hand(page, 1000, 550, false);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => (window as any).__trackingProbe.latest?.keys))
    .toBe(0);
  await page.evaluate(() => {
    (window as any).__mockHands = [];
  });
  await page.getByRole('button', { name: 'Start Camera', exact: true }).click();
  await expect(page.locator('.status')).toContainText('0 hands');
  expect(await page.evaluate(() => (window as any).__trackingProbe.invalid)).toBe(0);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});

test('explicit MOCK: 135 second two-hand identity churn stays bounded with Monitor', async ({
  page,
  context,
}, info) => {
  test.setTimeout(200000);
  await mockCamera(page);
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  const before = await page.locator('details pre').first().textContent();
  await observeTracking(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const monitor = await context.newPage();
  monitor.on('pageerror', (e) => errors.push(e.message));
  await monitor.goto((await page.locator('a.link').getAttribute('href'))!);
  await expect(monitor.locator('.status')).toContainText('已連線');
  await page.evaluate(() => {
    const s = window as any;
    s.__mockDelay = 100;
    let visible = false;
    s.__churnTimer = setInterval(() => {
      visible = !visible;
      s.__mockHands = visible
        ? [
            { x: 850, y: 550, pinch: false, label: 'Left' },
            { x: 1100, y: 550, pinch: false, label: 'Right' },
          ]
        : [];
    }, 350);
  });
  const started = Date.now();
  const samples: Record<string, number>[] = [];
  while (Date.now() - started < 135000) {
    await page.waitForTimeout(5000);
    const sample = await page.evaluate(() => {
      const p = (window as any).__trackingProbe;
      return {
        ...p.latest,
        maxHands: p.maxHands,
        invalid: p.invalid,
        identities: p.ids.size,
        snapshots: p.count,
      };
    });
    samples.push({ elapsedMs: Date.now() - started, ...sample });
    expect(sample.maxHands).toBeLessThanOrEqual(2);
    expect(sample.invalid).toBe(0);
    expect(sample.frame).toBeGreaterThan(samples.at(-2)?.frame ?? 0);
  }
  await page.evaluate(() => clearInterval((window as any).__churnTimer));
  expect(samples.at(-1)!.identities).toBeGreaterThan(100);
  expect(await page.locator('details pre').first().textContent()).toBe(before);
  expect(errors).toEqual([]);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__trackingProbe.latest.keys)).toBe(0);
  await expect(monitor.locator('.status')).toContainText('已連線');
  await writeFile(
    `Documentation/tracking-soak-${info.project.name}.json`,
    JSON.stringify(
      {
        label:
          'EXPLICIT MOCK CAMERA / LANDMARKS; CPU inference, real webcam and hardware performance NOT RUN',
        browser: info.project.name,
        durationMs: Date.now() - started,
        monitorOpen: true,
        sceneUnchanged: true,
        pageErrors: errors,
        samples,
      },
      null,
      2,
    ),
  );
});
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
            return { landmarks, handedness: h.label ?? 'Left', score: h.score ?? 1 };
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

// Place the synthetic INDEX TIP, not the old pinch midpoint, at a screen point.
async function indexHands(
  page: Page,
  points: { x: number; y: number; label?: string; score?: number }[],
) {
  await page.evaluate((points) => {
    const s = document.querySelector('.stage')!.getBoundingClientRect();
    const scale = Math.min(s.width / 640, s.height / 360),
      w = 640 * scale,
      h = 360 * scale;
    (window as any).__mockHands = points.map((p) => ({
      x: ((p.x - s.left - (s.width - w) / 2) / w + 0.036) * innerWidth,
      y: ((p.y - s.top - (s.height - h) / 2) / h) * innerHeight,
      pinch: false,
      label: p.label ?? 'Left',
      score: p.score ?? 1,
    }));
  }, points);
}
async function menuButtonPoint(page: Page, name: string) {
  const button = page.getByRole('button', { name, exact: true });
  await indexHands(page, []);
  await button.scrollIntoViewIfNeeded();
  await page.waitForTimeout(350); // native scroll / menu animation settlement
  const r = await button.boundingBox();
  expect(r).not.toBeNull();
  return { x: r!.x + r!.width / 2, y: r!.y + r!.height / 2 };
}

async function controlPoint(page: Page, control: Locator) {
  await indexHands(page, []);
  await control.scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  const r = await control.boundingBox();
  expect(r).not.toBeNull();
  return { x: r!.x + r!.width / 2, y: r!.y + r!.height / 2 };
}
async function pointControl(page: Page, control: Locator) {
  const p = await controlPoint(page, control);
  await indexHands(page, [p]);
}
async function chooseSceneTool(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await page.getByRole('button', { name: '關閉選單（F2）', exact: true }).click();
}

test('explicit MOCK unified Select/Edit: title geometry, text edges and clipped title select the entire Array', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  await page.getByLabel('名稱（可留空）', { exact: true }).fill('Title First');
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  for (const index of ['0', '1']) {
    await page.getByRole('button', { name: 'Set 空格', exact: true }).click();
    const form = page.locator('.guided-form:not([hidden])');
    await form.getByLabel('值 / BST 整數 key', { exact: true }).fill('67');
    await page.keyboard.press('Enter');
    await form.getByLabel('Index', { exact: true }).fill(index);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
  }
  await page.getByLabel('名稱（可留空）', { exact: true }).fill('Title Second');
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  const original = await page.locator('details pre').allTextContents();
  const first = page
    .locator('details')
    .filter({ has: page.locator('summary', { hasText: 'Title First' }) });
  const second = page
    .locator('details')
    .filter({ has: page.locator('summary', { hasText: 'Title Second' }) });
  const title = page.locator('.container-title').filter({ hasText: 'Title First' });
  await chooseSceneTool(page, 'Select/Edit');
  let box = (await title.boundingBox())!;
  const a = (await page
    .locator('.scene-label')
    .filter({ hasText: /^A1\[0\]/ })
    .boundingBox())!;
  const b = (await page
    .locator('.scene-label')
    .filter({ hasText: /^A1\[1\]/ })
    .boundingBox())!;
  // Inside the drawn rectangle, more than the former 24px from its centre.
  const geometry = { x: box.x + box.width / 2 + (b.x - a.x) * 0.7, y: box.y - 18 };
  await page.evaluate(() => {
    const original = HTMLElement.prototype.getBoundingClientRect;
    (window as any).__titleLayoutReads = 0;
    HTMLElement.prototype.getBoundingClientRect = function () {
      if (this.classList.contains('container-title')) (window as any).__titleLayoutReads++;
      return original.call(this);
    };
    (window as any).__titleSelections = 0;
    new MutationObserver((records) => {
      for (const record of records)
        for (const node of record.addedNodes)
          if (node.textContent?.includes('已選取整個容器：Title First'))
            (window as any).__titleSelections++;
    }).observe(document.querySelector('.notice')!, { childList: true });
  });
  await hand(page, geometry.x, geometry.y, false);
  await expect(title).toHaveClass(/target-highlight/);
  expect(await page.evaluate(() => (window as any).__titleLayoutReads)).toBe(0);
  const selectTitle = async (point: { x: number; y: number }) => {
    const before = await page.evaluate(() => (window as any).__titleSelections);
    for (let attempt = 0; attempt < 3; attempt++) {
      await pinchPoint(page, point);
      if (await page.evaluate((before) => (window as any).__titleSelections > before, before))
        return;
      expect(await page.locator('details pre').allTextContents()).toEqual(original);
      await assertTrackingCancellation(page);
    }
    expect(await page.evaluate(() => (window as any).__titleSelections)).toBeGreaterThan(before);
  };
  await selectTitle(geometry);
  await expect(first).toHaveAttribute('open', '');
  expect(await second.getAttribute('open')).toBeNull();
  await expect(page.locator('h3', { hasText: '選取物件' })).toHaveCount(0);
  await expect(page.locator('.guided-form:not([hidden])')).toHaveCount(0);
  await expect(page.locator('.gesture-menu')).toBeHidden();

  // At this viewport the title text overlaps the slot-0 tolerance circle.
  // It must still select the container rather than opening an empty-cell editor.
  await poses(page, []);
  await page.setViewportSize({ width: 960, height: 540 });
  await page.waitForTimeout(350);
  box = (await title.boundingBox())!;
  await page.keyboard.press('F2');
  await page.getByRole('button', { name: '取消選取', exact: true }).click();
  await page.keyboard.press('F2');
  await selectTitle({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  await expect(page.locator('.guided-form:not([hidden])')).toHaveCount(0);
  await expect(first).toHaveAttribute('open', '');

  await poses(page, []);
  await page.keyboard.press('F2');
  await page.getByRole('button', { name: '取消選取', exact: true }).click();
  await page.keyboard.press('F2');
  await selectTitle({ x: box.x + 4, y: box.y + box.height / 2 });
  await expect(first).toHaveAttribute('open', '');
  await poses(page, []);
  await page.keyboard.press('F2');
  await page.getByRole('button', { name: '取消選取', exact: true }).click();
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: '→', exact: true }).click();
  await page.keyboard.press('F2');
  await page.waitForTimeout(350);
  const clipped = (await title.boundingBox())!;
  expect(clipped.x).toBeLessThan(0);
  expect(clipped.x + clipped.width).toBeGreaterThan(4);
  await selectTitle({ x: 8, y: clipped.y + clipped.height / 2 });
  await expect(first).toHaveAttribute('open', '');
  expect(await page.locator('details pre').allTextContents()).toEqual(original);
  await expect(page.locator('.guided-form:not([hidden])')).toHaveCount(0);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});

for (const kind of ['Stack', 'Queue']) {
  test(`explicit MOCK unified Select/Edit: ${kind} keeps value editing and summary confirmation`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await mockCamera(page);
    await page.getByRole('combobox', { name: '類型', exact: true }).selectOption(kind);
    await page.getByRole('button', { name: '預設範例（先預覽）', exact: true }).click();
    await page.keyboard.press('Enter');
    await chooseSceneTool(page, 'Select/Edit');
    await openDirectEditor(page, await nodePoint(page, 'A'));
    const original = await selectedObject(page);
    const form = page.locator('.guided-form:not([hidden])');
    await form.getByLabel('值 / BST 整數 key', { exact: true }).fill('67');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    expect((await selectedObject(page)).value).toBe(original.value);
    await page.keyboard.press('Enter');
    expect(await selectedObject(page)).toMatchObject({ id: original.id, value: '67' });
    const state = JSON.parse((await page.locator('details pre').textContent())!);
    expect(state.size).toBe(3);
    expect(state.order).toHaveLength(3);
    await page.keyboard.press('Control+Alt+x');
  });
}

test('explicit MOCK persistent menu: only physical close click, F2 or back pose closes; outside pinch, Escape and close dwell do not', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  const close = page.getByRole('button', { name: '關閉選單（F2）', exact: true });
  const p = await controlPoint(page, close);
  await indexHands(page, [p]);
  await page.waitForTimeout(1300);
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await expect(page.locator('.dwell-ring')).toBeHidden();
  await hand(page, 1100, 650, false);
  await hand(page, 1100, 650, true);
  await hand(page, 1100, 650, false);
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await close.evaluate((el) => (el as HTMLButtonElement).click()); // synthetic click is not a physical close
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await page.keyboard.press('F2');
  await expect(page.locator('.gesture-menu')).toBeHidden();
  await page.keyboard.press('F2');
  await close.click();
  await expect(page.locator('.gesture-menu')).toBeHidden();
  await page.keyboard.press('F2');
  await poses(page, [{ x: 900, y: 450, pose: 'back', label: 'Right' }], 2);
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await expect(page.locator('.gesture-menu')).toBeHidden({ timeout: 6000 });
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK persistent menu: outside Array edit and Mark work without hiding the menu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  const point = await slotPoint(page, 4);
  expect(point.x).toBeGreaterThan(420);
  await openDirectEditor(page, point);
  const form = page.locator('.guided-form:not([hidden])');
  await expect(form.getByLabel('索引 4 的內容')).toBeFocused();
  await page.keyboard.type('99');
  await page.keyboard.press('Enter');
  expect(JSON.parse((await page.locator('details pre').first().textContent())!).size).toBe(0);
  await page.keyboard.press('Enter');
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await page.getByRole('button', { name: 'Mark', exact: true }).click();
  await pinchPoint(page, point);
  expect(await selectedObject(page)).toMatchObject({ value: '99', manualLit: true });
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK persistent menu: fist moves outside, covered cells cannot receive Create, and UI entry rolls back a grab', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  // Match the observed CPU inference workload; production adaptive timing is unchanged.
  await page.evaluate(() => {
    (window as any).__mockDelay = 100;
  });
  test
    .info()
    .annotations.push({ type: 'synthetic-inference-ms', description: '100; real camera NOT RUN' });
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  const data = async () => JSON.parse((await page.locator('details pre').first().textContent())!);
  const initial = (await data()).position;
  const first = await slotPoint(page, 0),
    last = await slotPoint(page, 7);
  const delta = 4 - first.x,
    finish = { x: last.x + delta, y: last.y };
  expect(finish.x).toBeGreaterThan(444);
  await page.getByLabel('名稱（可留空）', { exact: true }).fill('base field remains focused');
  const grabAt = async (p: { x: number; y: number }) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      await poses(page, [{ ...p, pose: 'palm', label: 'Right' }]);
      await poses(page, [{ ...p, pose: 'fist', label: 'Right' }]);
      if ((await page.locator('.gesture-feedback').textContent())!.includes('握拳移動中')) return;
    }
    throw Error('Fresh fist grab was not captured');
  };
  let committed = initial;
  for (let attempt = 0; attempt < 3; attempt++) {
    await grabAt(last);
    for (let step = 1; step <= 6; step++)
      await poses(page, [
        { x: last.x + (delta * step) / 6, y: last.y, pose: 'fist', label: 'Right' },
      ]);
    expect((await data()).position).toEqual(initial);
    await poses(page, [{ ...finish, pose: 'palm', label: 'Right' }]);
    committed = (await data()).position;
    if (committed.x < initial.x) break;
    expect(committed).toEqual(initial);
    await assertTrackingCancellation(page);
  }
  expect(committed.x).toBeLessThan(initial.x);
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  const covered = await slotPoint(page, 0);
  expect(covered.x).toBeLessThan(12);
  await pinchPoint(page, covered);
  expect((await data()).size).toBe(0);
  for (let attempt = 0; attempt < 3; attempt++) {
    await pinchPoint(page, finish);
    if ((await data()).size === 1) break;
    expect((await data()).size).toBe(0);
    await assertTrackingCancellation(page);
  }
  expect((await data()).columns[7].value).toBe('');
  await grabAt(finish);
  await poses(page, [{ x: finish.x - 80, y: finish.y, pose: 'fist', label: 'Right' }]);
  await poses(page, [{ x: 375, y: finish.y, pose: 'fist', label: 'Right' }]);
  await poses(page, [{ x: 375, y: finish.y, pose: 'palm', label: 'Right' }]);
  expect((await data()).position).toEqual(committed);
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK persistent menu: Resize works outside and a hand over the menu cannot resize behind it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  await page.getByLabel('容量 / 格數 1–32').fill('4');
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  await page.getByRole('button', { name: 'Resize', exact: true }).click();
  const capacity = async () =>
    JSON.parse((await page.locator('details pre').first().textContent())!).capacity;
  const pair = (pinch: boolean, spread = 0) => [
    { x: 600 - spread, y: 360, pinch, label: 'Left' },
    { x: 900 + spread, y: 360, pinch, label: 'Right' },
  ];
  for (let attempt = 0; attempt < 3 && (await capacity()) === 4; attempt++) {
    await poses(page, pair(false));
    await poses(page, pair(true));
    if ((await page.locator('.stage').getAttribute('data-resize')) !== '4') continue;
    await poses(page, pair(true, 80));
    expect(await capacity()).toBe(4);
    await poses(page, pair(false, 80));
  }
  expect(await capacity()).toBeGreaterThan(4);
  const current = await capacity();
  await poses(page, [
    { x: 200, y: 360, pinch: false, label: 'Left' },
    { x: 900, y: 360, pinch: false, label: 'Right' },
  ]);
  await poses(page, [
    { x: 200, y: 360, pinch: true, label: 'Left' },
    { x: 900, y: 360, pinch: true, label: 'Right' },
  ]);
  await expect(page.locator('.stage')).toHaveAttribute('data-resize', '');
  await poses(page, []);
  expect(await capacity()).toBe(current);
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK all-controls: dropdown opens real options without cycling, then commits the chosen category and type', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  const category = page.getByRole('combobox', { name: '大類', exact: true });
  await pointControl(page, category);
  const options = page.getByRole('listbox', { name: '大類選項', exact: true });
  await expect(options).toBeVisible();
  await expect(category).toHaveValue('Array');
  await page.screenshot({ path: 'Documentation/dwell-select-mock.png' });
  await pointControl(page, options.getByRole('option', { name: 'Tree', exact: true }));
  await expect(category).toHaveValue('Tree');
  await expect(options).toHaveCount(0);
  const kind = page.getByRole('combobox', { name: '類型', exact: true });
  await expect(kind.locator('option')).toHaveText(['GeneralTree', 'BinaryTree', 'BST']);
  await pointControl(page, kind);
  const types = page.getByRole('listbox', { name: '類型選項', exact: true });
  await expect(types).toBeVisible();
  await pointControl(page, types.getByRole('option', { name: 'BST', exact: true }));
  await expect(kind).toHaveValue('BST');
  await pointControl(page, category);
  await expect(options).toBeVisible();
  await pointControl(page, options.getByRole('option', { name: 'Tree', exact: true }));
  await expect(kind).toHaveValue('BST'); // choosing the current category must not reset type
  await page.waitForTimeout(1200);
  await expect(page.locator('summary')).toHaveCount(0); // no click-through after picker closes
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK all-controls: moving off options cancels; disabled options cannot commit; Escape closes only the picker', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  const category = page.getByRole('combobox', { name: '大類', exact: true });
  await category
    .locator('option[value="Tree"]')
    .evaluate((o) => ((o as HTMLOptionElement).disabled = true));
  await pointControl(page, category);
  const list = page.getByRole('listbox', { name: '大類選項', exact: true });
  await expect(list).toBeVisible();
  await pointControl(page, list.getByRole('option', { name: 'Linked List', exact: true }));
  await expect(page.locator('.dwell-ring')).toBeVisible();
  await indexHands(page, []);
  await expect(category).toHaveValue('Array');
  await pointControl(page, list.getByRole('option', { name: 'Tree', exact: true }));
  await page.waitForTimeout(1300);
  await expect(category).toHaveValue('Array');
  await expect(page.locator('.dwell-ring')).toBeHidden();
  await indexHands(page, []);
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await expect(category).toBeFocused();
  await pointControl(page, category);
  await expect(list).toBeVisible();
  await indexHands(page, []);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(category).toHaveValue('Linked List');
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK all-controls: original pinch still cycles a select and closes its dwell picker without reopening', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  const category = page.getByRole('combobox', { name: '大類', exact: true });
  const p = await controlPoint(page, category);
  await indexHands(page, [p]);
  const list = page.getByRole('listbox', { name: '大類選項', exact: true });
  await expect(list).toBeVisible();
  for (let attempt = 0; attempt < 3; attempt++) {
    await pinchPoint(page, p);
    if ((await category.inputValue()) === 'Linked List') break;
    await expect(category).toHaveValue('Array');
    await assertTrackingCancellation(page);
  }
  await expect(category).toHaveValue('Linked List');
  await expect(list).toHaveCount(0);
  await page.waitForTimeout(1300);
  await expect(list).toHaveCount(0);
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK all-controls: text and number fields focus without changing values, checkbox toggles once through its label', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  const name = page.getByLabel('名稱（可留空）', { exact: true });
  await pointControl(page, name);
  await expect(name).toBeFocused();
  await expect(name).toHaveValue('');
  await indexHands(page, []);
  await page.keyboard.type('DWELL FIELD');
  await page.keyboard.press('Enter');
  const capacity = page.getByLabel('容量 / 格數 1–32', { exact: true });
  await expect(capacity).toBeFocused();
  await pointControl(page, capacity);
  await expect(capacity).toBeFocused();
  await expect(capacity).toHaveValue('8');
  const checkbox = page.getByLabel('確認刪除 / 清空 / 子樹 / 分離', { exact: true });
  await pointControl(page, checkbox.locator('..'));
  await expect(checkbox).toBeChecked();
  await page.waitForTimeout(1400);
  await expect(checkbox).toBeChecked();
  await indexHands(page, []);
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK all-controls: guided dropdown uses chosen value; picker Escape preserves the current form step', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  await page.getByRole('button', { name: '自訂資料（逐欄輸入）', exact: true }).click();
  const form = page.locator('.guided-form:not([hidden])');
  await page.keyboard.press('Enter');
  await form.getByLabel('容量／長度').fill('1');
  await page.keyboard.press('Enter');
  const occupied = form.getByRole('combobox', { name: '索引 0 是否有資料', exact: true });
  await pointControl(page, occupied);
  const list = page.getByRole('listbox', { name: '索引 0 是否有資料選項', exact: true });
  await expect(list).toBeVisible();
  await indexHands(page, []);
  await page.keyboard.press('Escape');
  await expect(occupied).toBeFocused();
  await expect(occupied).toHaveValue('空格');
  await pointControl(page, occupied);
  await expect(list).toBeVisible();
  await pointControl(page, list.getByRole('option', { name: '有資料', exact: true }));
  await expect(occupied).toHaveValue('有資料');
  await indexHands(page, []);
  await page.keyboard.press('Enter');
  await expect(form.getByLabel('資料 1', { exact: true })).toBeFocused();
  await page.keyboard.type('42');
  await page.keyboard.press('Enter');
  await expect(page.locator('summary')).toHaveCount(0);
  await page.keyboard.press('Enter');
  expect(
    JSON.parse((await page.locator('details pre').first().textContent())!).columns[0].value,
  ).toBe('42');
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK all-controls: inspector summary toggles once and blocked monitor link offers keyboard fallback', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  const summary = page.locator('summary').first();
  await expect(page.locator('details').first()).toHaveAttribute('open', '');
  await pointControl(page, summary);
  await expect(page.locator('details').first()).not.toHaveAttribute('open', '');
  await page.waitForTimeout(1400);
  await expect(page.locator('details').first()).not.toHaveAttribute('open', '');
  await page.evaluate(() => {
    window.open = () => null;
  });
  const link = page.getByRole('link', { name: '監控視窗連結', exact: true });
  await pointControl(page, link);
  await expect(link).toBeFocused();
  await expect(page.locator('.live-notice')).toContainText('請按 Enter');
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK all-controls: file dwell focuses only; trusted Enter opens the file chooser', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  let choosers = 0;
  page.on('filechooser', () => choosers++);
  const file = page.getByLabel('匯入 JSON 檔案', { exact: true });
  await pointControl(page, file);
  await expect(file).toBeFocused();
  expect(choosers).toBe(0);
  await expect(page.locator('.live-notice')).toContainText('請按 Enter');
  await indexHands(page, []);
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.keyboard.press('Enter'),
  ]);
  expect(choosers).toBe(1);
  await chooser.setFiles([]);
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK dwell: index-tip progress cancels on exit and creates exactly once while held', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  const p = await menuButtonPoint(page, '建立空容器');
  await indexHands(page, [p]);
  await expect(page.locator('.dwell-ring')).toBeVisible();
  expect(Number(await page.locator('.dwell-ring').getAttribute('aria-valuenow'))).toBeLessThan(100);
  expect(await page.locator('summary').count()).toBe(0);
  const yellowTargets = await page.locator('.gesture-menu button').evaluateAll(
    (buttons) =>
      buttons.filter((button) => {
        const style = getComputedStyle(button);
        return style.outlineStyle !== 'none' && style.outlineColor === 'rgb(255, 227, 132)';
      }).length,
  );
  expect(yellowTargets).toBe(1);
  await page.screenshot({ path: 'Documentation/dwell-menu-mock.png' });
  await indexHands(page, []);
  await expect(page.locator('.dwell-ring')).toBeHidden();
  expect(await page.locator('summary').count()).toBe(0);
  await indexHands(page, [p]);
  await expect(page.locator('summary')).toHaveCount(1);
  await page.waitForTimeout(1400);
  await expect(page.locator('summary')).toHaveCount(1);
  await indexHands(page, [{ ...p, x: p.x + 160, score: 0.1 }]);
  await page.waitForTimeout(200);
  await indexHands(page, [p]);
  await page.waitForTimeout(1400);
  await expect(page.locator('summary')).toHaveCount(1);
  await indexHands(page, [{ ...p, x: p.x + 160 }]);
  await page.waitForTimeout(200);
  await indexHands(page, [p]);
  await expect(page.locator('summary')).toHaveCount(2);
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK dwell: tool switch keeps menu open and disabled buttons never count', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  const disabled = await menuButtonPoint(page, 'Resize');
  await indexHands(page, [disabled]);
  await page.waitForTimeout(1300);
  await expect(page.locator('.dwell-ring')).toBeHidden();
  await expect(page.locator('.status')).toContainText('Select');
  const p = await menuButtonPoint(page, 'Move');
  await indexHands(page, [p]);
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await expect(page.locator('.status')).toContainText('Move');
  await expect(page.locator('.dwell-ring')).toBeHidden();
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK dwell: all form buttons work; replacement next button requires leaving', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  const entry = await menuButtonPoint(page, '自訂資料（逐欄輸入）');
  await indexHands(page, [entry]);
  const form = page.locator('.guided-form:not([hidden])');
  await expect(form.getByLabel('容器名稱（可留空）')).toBeFocused();
  await indexHands(page, []);
  await form.getByLabel('容器名稱（可留空）').fill('DWELL');
  const next = await menuButtonPoint(page, '下一步（Enter）');
  await indexHands(page, [next]);
  await expect(form.getByLabel('容量／長度')).toBeFocused();
  await page.waitForTimeout(1400);
  await expect(form.getByLabel('容量／長度')).toBeFocused();
  await indexHands(page, []);
  await form.getByLabel('容量／長度').fill('2');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter'); // empty index 0
  await page.keyboard.press('Enter'); // empty index 1
  await expect(form).toContainText('預覽尚未提交');
  await expect(page.locator('summary')).toHaveCount(0);
  const confirm = await menuButtonPoint(page, '確認建立（Enter）');
  await indexHands(page, [confirm]);
  await expect(page.locator('summary')).toHaveCount(1);
  await expect(page.locator('summary')).toContainText('DWELL');
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK dwell: Delete container requires a fresh dwell on summary confirmation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  const entry = await menuButtonPoint(page, 'Delete 容器');
  await indexHands(page, [entry]);
  const form = page.locator('.guided-form:not([hidden])');
  await expect(form.getByRole('button', { name: '確認套用（Enter）', exact: true })).toBeVisible();
  await expect(page.locator('summary')).toHaveCount(1);
  await page.waitForTimeout(1400);
  await expect(page.locator('summary')).toHaveCount(1);
  const confirm = await menuButtonPoint(page, '確認套用（Enter）');
  await indexHands(page, [confirm]);
  await expect(page.locator('summary')).toHaveCount(0);
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK dwell: pinch cancels progress, release selects once and stays blocked until exit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  const p = await menuButtonPoint(page, '建立空容器');
  await indexHands(page, [p]);
  await expect(page.locator('.dwell-ring')).toBeVisible();
  // Existing pinch uses its original midpoint and event path.
  // Keep BOTH midpoint and released index tip inside this narrow button.
  const pinchX = p.x + 20;
  for (let attempt = 0; attempt < 3; attempt++) {
    await hand(page, pinchX, p.y, false);
    await page.waitForFunction(() =>
      JSON.parse(document.querySelector<HTMLElement>('.stage')!.dataset.gestures ?? '[]').some(
        (p: any) => p.armed,
      ),
    );
    await hand(page, pinchX, p.y, true);
    await expect(page.locator('.dwell-ring')).toBeHidden();
    await hand(page, pinchX, p.y, false);
    if (await page.locator('summary').count()) break;
    const notice = await page.locator('.live-notice').textContent();
    expect(notice).toMatch(/影格|取消|重新/);
    test.info().annotations.push({ type: 'gesture-cancel-retry', description: notice ?? '' });
  }
  await expect(page.locator('summary')).toHaveCount(1);
  await indexHands(page, [p]);
  await page.waitForTimeout(1400);
  await expect(page.locator('summary')).toHaveCount(1);
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK dwell: first hand owns the only ring; waiting hand starts fresh on takeover', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  const first = await menuButtonPoint(page, '建立空容器');
  const close = await page.getByRole('button', { name: '↓ 選單捲動', exact: true }).boundingBox();
  const second = {
    x: close!.x + close!.width / 2,
    y: close!.y + close!.height / 2,
    label: 'Right',
  };
  await indexHands(page, [first]);
  await expect(page.locator('.dwell-ring')).toBeVisible();
  const owner = await page.locator('.dwell-ring').getAttribute('data-owner');
  await indexHands(page, [first, second]);
  await expect(page.locator('.status')).toContainText('2 hands');
  await expect(page.locator('.dwell-ring')).toHaveAttribute('data-owner', owner!);
  await indexHands(page, [second]);
  await expect(page.locator('.dwell-ring')).not.toHaveAttribute('data-owner', owner!);
  expect(Number(await page.locator('.dwell-ring').getAttribute('aria-valuenow'))).toBeLessThan(60);
  await expect
    .poll(() => page.locator('.gesture-menu').evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await expect(page.locator('summary')).toHaveCount(0);
  await page.keyboard.press('Control+Alt+x');
});

test('explicit MOCK dwell: scroll and lost tracking cancel progress without submitting', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  const p = await menuButtonPoint(page, '建立空容器');
  await indexHands(page, [p]);
  await expect(page.locator('.dwell-ring')).toBeVisible();
  await page
    .locator('.gesture-menu')
    .evaluate((menu) => menu.scrollBy({ top: 100, behavior: 'instant' }));
  await expect(page.locator('.dwell-ring')).toBeHidden();
  await indexHands(page, []);
  await expect(page.locator('summary')).toHaveCount(0);
  const retry = await menuButtonPoint(page, '建立空容器');
  await indexHands(page, [retry]);
  await expect(page.locator('.dwell-ring')).toBeVisible();
  await page.evaluate(() => {
    (window as any).__mockDelay = 400;
  });
  await expect(page.locator('.dwell-ring')).toBeHidden();
  await indexHands(page, []);
  await page.waitForTimeout(500);
  await expect(page.locator('summary')).toHaveCount(0);
  await page.evaluate(() => {
    (window as any).__mockDelay = 5;
  });
  await page.keyboard.press('Control+Alt+x');
});
async function pinchSlot(page: Page, index: number, expectEditor = true) {
  const p = await slotPoint(page, index);
  if (expectEditor) await openDirectEditor(page, p);
  else await pinchPoint(page, p);
}

test('explicit MOCK: Select node edit cancels cross-target release and recovers after tracking loss', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  await page.getByRole('combobox', { name: '大類', exact: true }).selectOption('Graph');
  await page.getByRole('combobox', { name: '類型', exact: true }).selectOption('DirectedGraph');
  await page.getByRole('button', { name: '預設範例（先預覽）', exact: true }).click();
  await page.keyboard.press('Enter');
  await page.keyboard.press('F2');
  const a = await nodePoint(page, 'A'),
    b = await nodePoint(page, 'B');
  const form = page.locator('.guided-form:not([hidden])');
  const before = await page.locator('details pre').allTextContents();
  for (let attempt = 0; attempt < 3; attempt++) {
    await hand(page, a.x, a.y, false);
    await waitForArmedHand(page);
    await hand(page, a.x, a.y, true);
    if ((await selectedObject(page))?.value === 'A') break;
    expect(await page.locator('details pre').allTextContents()).toEqual(before);
    await assertTrackingCancellation(page);
  }
  expect((await selectedObject(page))?.value).toBe('A');
  await hand(page, b.x, b.y, true);
  await hand(page, b.x, b.y, false);
  await expect(form).toHaveCount(0);
  expect((await selectedObject(page)).value).toBe('A');
  await hand(page, a.x, a.y, false);
  await hand(page, a.x, a.y, true);
  await poses(page, []);
  await expect(form).toHaveCount(0);
  await pinchPoint(page, a);
  await expect(form.getByLabel('值 / BST 整數 key', { exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  expect((await selectedObject(page)).value).toBe('A');
  await page.keyboard.press('Control+Alt+x');
});

async function selectedObject(page: Page, edge = false) {
  return page.locator('pre').evaluateAll(
    (els, edge) =>
      els
        .map((el) => {
          try {
            return JSON.parse(el.textContent!);
          } catch {
            return null;
          }
        })
        .find((v) => v?.id && (edge ? 'fromId' in v : 'value' in v && 'manualLit' in v)),
    edge,
  );
}
async function nodePoint(page: Page, value: string) {
  const b = await page
    .locator('.scene-label')
    .filter({ hasText: new RegExp(`^${value}(?:\\s|$)`) })
    .first()
    .boundingBox();
  expect(b).not.toBeNull();
  return { x: b!.x + b!.width / 2, y: b!.y + b!.height / 2 - 18 };
}
async function pinchPoint(page: Page, p: { x: number; y: number }) {
  await hand(page, p.x, p.y, false);
  // Completed frames can include a freshness reset. Wait for actual rearming.
  await waitForArmedHand(page);
  await hand(page, p.x, p.y, true);
  await hand(page, p.x, p.y, false);
}
async function waitForArmedHand(page: Page) {
  await page.waitForFunction(() => {
    const points = JSON.parse(document.querySelector<HTMLElement>('.stage')!.dataset.gestures!);
    return points.length === 1 && points[0].valid && points[0].armed && !points[0].active;
  });
}
async function assertTrackingCancellation(page: Page) {
  const notice = await page.locator('.notice').textContent();
  const pinch = await page.locator('.pinch-notice').textContent();
  expect(`${notice} ${pinch}`).toMatch(/取消|遺失|影格間隔|追蹤中斷|重新武裝/);
  test
    .info()
    .annotations.push({ type: 'asserted-safe-cancellation', description: `${notice} ${pinch}` });
}
async function openDirectEditor(page: Page, p: { x: number; y: number }) {
  // Safety may cancel a gesture when software WebGL stalls. Re-arm a fresh
  // gesture, never force dispatch or relax production freshness checks.
  const before = await page.locator('details pre').allTextContents();
  for (let attempt = 0; attempt < 3; attempt++) {
    await pinchPoint(page, p);
    if (await page.locator('.guided-form:not([hidden])').count()) return;
    expect(await page.locator('details pre').allTextContents()).toEqual(before);
    await assertTrackingCancellation(page);
  }
  await expect(page.locator('.guided-form:not([hidden])')).toHaveCount(1);
}
for (const kind of [
  'SinglyList',
  'DoublyList',
  'CircularList',
  'GeneralTree',
  'BinaryTree',
  'BST',
  'UndirectedGraph',
  'DirectedGraph',
]) {
  test(`explicit MOCK: Select edits ${kind} edge and node only after summary confirmation`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await mockCamera(page);
    await page
      .getByRole('combobox', { name: '大類', exact: true })
      .selectOption(
        kind.endsWith('List') ? 'Linked List' : kind.endsWith('Graph') ? 'Graph' : 'Tree',
      );
    await page.getByRole('combobox', { name: '類型', exact: true }).selectOption(kind);
    await page.getByRole('button', { name: '預設範例（先預覽）', exact: true }).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.press('F2');
    const a = await nodePoint(page, kind === 'BST' ? '20' : 'A');
    const b = await nodePoint(page, kind === 'BST' ? '10' : 'B');
    const edgePoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - (kind === 'DoublyList' ? 12 : 0) };
    const form = page.locator('.guided-form:not([hidden])');
    await openDirectEditor(page, edgePoint);
    await expect(form.getByLabel('Label', { exact: true })).toBeFocused();
    const edge = await selectedObject(page, true);
    expect(edge).toBeTruthy();
    await form.getByLabel('Label', { exact: true }).fill(`edge-${kind}`);
    await page.keyboard.press('Enter');
    await form.getByLabel('備註', { exact: true }).fill('邊備註');
    await page.keyboard.press('Enter');
    expect((await selectedObject(page, true)).label).toBe(edge.label);
    await page.keyboard.press('Enter');
    expect(await selectedObject(page, true)).toMatchObject({
      id: edge.id,
      fromId: edge.fromId,
      toId: edge.toId,
      label: `edge-${kind}`,
      note: '邊備註',
    });
    await page.keyboard.press('F2');
    await openDirectEditor(page, a);
    await expect(form.getByLabel('值 / BST 整數 key', { exact: true })).toBeFocused();
    const node = await selectedObject(page);
    const value = kind === 'BST' ? '25' : `new-${kind}`;
    await form.getByLabel('值 / BST 整數 key', { exact: true }).fill(value);
    await page.keyboard.press('Enter');
    await form.getByLabel('Label', { exact: true }).fill('節點新標籤');
    await page.keyboard.press('Enter');
    await form.getByLabel('備註', { exact: true }).fill('節點備註');
    await page.keyboard.press('Enter');
    expect((await selectedObject(page)).value).toBe(node.value);
    await page.keyboard.press('Enter');
    expect(await selectedObject(page)).toMatchObject({
      id: node.id,
      value,
      label: '節點新標籤',
      note: '節點備註',
    });
    await page.keyboard.press('Control+Alt+x');
  });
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
  // A late frame may safely cancel before the different-index release arrives.
  await expect(page.locator('.notice')).toContainText(/同一索引|影格.*取消/);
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
  await pinchSlot(page, 2, false);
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
  await chooseSceneTool(page, 'Move');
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
  await expect(page.locator('.gesture-menu')).toBeVisible();
  await expect(page.locator('summary')).toHaveCount(0);
  await expect(page.locator('.guided-form:not([hidden]) input')).toHaveValue('DRAFT');
  await page.keyboard.press('F2');
  await expect(page.locator('.gesture-menu')).toBeHidden();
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
  let placed = initial;
  for (let attempt = 0; attempt < 3; attempt++) {
    await grabAt(x, y, initial);
    await expect(page.locator('.gesture-feedback')).toContainText('握拳移動中');
    await poses(page, [{ x: x + 80, y: y + 40, pose: 'fist', label: 'Right' }]);
    expect((await data()).position).toEqual(initial);
    if (!(await page.locator('.gesture-feedback').textContent())!.includes('握拳移動中')) {
      await assertTrackingCancellation(page);
      continue;
    }
    const preview = await title.boundingBox();
    if (preview!.x <= b!.x + 50) {
      expect((await data()).position).toEqual(initial);
      await assertTrackingCancellation(page);
      continue;
    }
    expect(preview!.x).toBeGreaterThan(b!.x + 50);
    await poses(page, [{ x: x + 80, y: y + 40, pose: 'palm', label: 'Right' }]);
    placed = (await data()).position;
    if (placed.x > initial.x) break;
    expect(placed).toEqual(initial);
    await assertTrackingCancellation(page);
  }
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
  await chooseSceneTool(page, 'Resize');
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
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await mockCamera(page);
  await page.evaluate(() => {
    (window as any).__mockDelay = 100;
  });
  test
    .info()
    .annotations.push({ type: 'synthetic-inference-ms', description: '100; real camera NOT RUN' });
  await page.getByLabel('容量 / 格數 1–32').fill('4');
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  await chooseSceneTool(page, 'Resize');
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
    await page.waitForFunction(() => {
      const points = JSON.parse(document.querySelector<HTMLElement>('.stage')!.dataset.gestures!);
      return points.length === 2 && points.every((p: any) => p.valid && p.armed && !p.active);
    });
    await dual(420, 650, true);
    if ((await page.locator('.stage').getAttribute('data-resize')) !== '4') {
      await assertTrackingCancellation(page);
      continue;
    }
    await dual(380, 750, true);
    expect(await capacity()).toBe(4);
    await dual(380, 750, false);
    if ((await capacity()) === 4) await assertTrackingCancellation(page);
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
  await chooseSceneTool(page, 'Move');
  const token = page.locator('.scene-label').filter({ hasText: 'token payload' });
  const box = await token.boundingBox();
  const sx = box!.x + box!.width / 2,
    sy = box!.y - 18;
  const slot = page.locator('.scene-label').filter({ hasText: 'A1[0]' }).first();
  const target = await slot.boundingBox();
  const tx = target!.x + target!.width / 2,
    ty = target!.y - 18;
  const before = await page.locator('details pre').allTextContents();
  for (let attempt = 0; attempt < 3; attempt++) {
    await hand(page, sx, sy, false);
    await waitForArmedHand(page);
    await hand(page, sx, sy, true);
    for (let i = 1; i <= 8; i++)
      await hand(page, sx + ((tx - sx) * i) / 8, sy + ((ty - sy) * i) / 8, true);
    await expect(token).toHaveCount(1);
    expect(JSON.parse((await page.locator('details pre').first().textContent())!).size).toBe(0);
    await hand(page, tx, ty, false);
    if (!(await token.count())) break;
    expect(await page.locator('details pre').allTextContents()).toEqual(before);
    const unchanged = (await token.boundingBox())!;
    expect(unchanged.x).toBeCloseTo(box!.x, 2);
    expect(unchanged.y).toBeCloseTo(box!.y, 2);
    await assertTrackingCancellation(page);
  }
  await expect(token).toHaveCount(0);
  expect(
    JSON.parse((await page.locator('details pre').first().textContent())!).columns[0].value,
  ).toBe('payload');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});
