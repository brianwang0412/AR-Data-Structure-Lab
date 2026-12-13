import { test, expect } from '@playwright/test';

for (const kind of ['FixedArray', 'DynamicArray']) {
  test(`${kind} selection list: indexed duplicate values refresh after swap, insert and shift`, async ({
    page,
  }) => {
    await page.goto('./');
    await page.keyboard.press('F2');
    await expect(page.getByRole('button', { name: 'Select/Edit', exact: true })).toHaveClass(
      /active/,
    );
    await expect(page.getByRole('button', { name: 'Select', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
    await page.getByRole('combobox', { name: '類型', exact: true }).selectOption(kind);
    await page.getByLabel('容量 / 格數 1–32', { exact: true }).fill('4');
    await page.getByRole('button', { name: '建立空容器', exact: true }).click();
    const form = page.locator('.guided-form:not([hidden])');
    const action = async (name: string, fields: [string, string][]) => {
      await page.getByRole('button', { name, exact: true }).click();
      for (const [label, value] of fields) {
        await form.getByLabel(label, { exact: true }).fill(value);
        await page.keyboard.press('Enter');
      }
      await page.keyboard.press('Enter');
      await expect(form).toHaveCount(0);
    };
    const entries = page.getByRole('button', { name: /^A1\[\d+\] \(/ });
    for (const index of ['0', '1'])
      await action('Set 空格', [
        ['值 / BST 整數 key', '67'],
        ['Index', index],
      ]);
    await expect(entries).toHaveText(['A1[0] (67)', 'A1[1] (67)']);
    await page.getByRole('button', { name: 'A1[0] (67)', exact: true }).click();
    const original = await page.locator('h3 + pre').textContent();
    await action('Swap', [
      ['Index', '0'],
      ['另一索引', '1'],
    ]);
    await page.getByRole('button', { name: 'A1[1] (67)', exact: true }).click();
    expect(await page.locator('h3 + pre').textContent()).toBe(original);
    await action('插入 / Insert', [
      ['值 / BST 整數 key', '99'],
      ['Index', '0'],
    ]);
    await expect(entries).toHaveText(['A1[0] (99)', 'A1[1] (67)', 'A1[2] (67)']);
    await action('Delete shift', [['Index', '0']]);
    await expect(entries).toHaveText(['A1[0] (67)', 'A1[1] (67)']);
    await action('刪除 / Pop / Dequeue', [['Index', '0']]);
    await expect(entries).toHaveText([`A1[${kind === 'FixedArray' ? 1 : 0}] (67)`]);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(entries).toHaveText(['A1[0] (67)', 'A1[1] (67)']);
  });
}
test('T21 subpath multi-page and all local assets load', async ({ page, request }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await expect(
    page.getByRole('heading', { name: 'DATA STRUCTURE LAB', exact: true }),
  ).toBeVisible();
  const monitor = await page.locator('a.link').getAttribute('href');
  expect(monitor).toContain('/ar-lab/monitor.html?session=');
  for (const path of [
    'models/hand_landmarker.task',
    'wasm/vision_wasm_internal.js',
    'wasm/vision_wasm_internal.wasm',
    'wasm/vision_wasm_nosimd_internal.js',
    'wasm/vision_wasm_nosimd_internal.wasm',
    'opencv/opencv.js',
    'licenses/assets.json',
  ]) {
    const response = await request.get(path);
    expect(response.ok(), path).toBe(true);
  }
  expect(errors).toEqual([]);
});
test('T03/T22 two pages match snapshots and isolated sessions, monitor requests no camera', async ({
  page,
  context,
}) => {
  await page.goto('./');
  await page.keyboard.press('F2');
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  const url = (await page.locator('a.link').getAttribute('href'))!;
  const monitor = await context.newPage();
  await monitor.goto(url);
  await expect(monitor.locator('.status')).toContainText('已連線');
  await expect(monitor.locator('summary')).toContainText('FixedArray');
  const other = await context.newPage();
  await other.goto('./');
  await other.keyboard.press('F2');
  await other.locator('input').first().fill('ISOLATED');
  await other.getByRole('button', { name: '建立空容器', exact: true }).click();
  await page.waitForTimeout(250);
  await expect(monitor.locator('summary')).not.toContainText('ISOLATED');
  expect(await monitor.locator('video').count()).toBe(0);
  await page.reload();
  await expect(monitor.locator('.status')).toContainText(/STALE|斷線|關閉/, { timeout: 6000 });
});
test('T23 safe HTML labels and atomic occupied slot rejection', async ({ page }) => {
  const payload = '<img src=x onerror="window.injected=1">';
  await page.goto('./');
  await page.keyboard.press('F2');
  await page.getByLabel('名稱（可留空）').fill(payload);
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  await page.getByLabel('值 / BST 整數 key').fill(payload);
  await page.getByRole('button', { name: 'Set 空格', exact: true }).click();
  await page.keyboard.press('Enter'); // value
  await page.keyboard.press('Enter'); // index
  await page.keyboard.press('Enter'); // explicit summary confirmation
  await expect(page.locator('summary')).toContainText(payload);
  expect(await page.locator('img').count()).toBe(0);
  await page.getByRole('button', { name: 'Set 空格', exact: true }).click();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('.guided-form:not([hidden])')).toContainText(/占用|OCCUPIED/);
  expect(await page.evaluate(() => 'injected' in window)).toBe(false);
});
test('T22 camera permission denial is visible and retry is available', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('Permission denied', 'NotAllowedError');
    };
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Start Camera', exact: true }).click();
  await expect(page.locator('.status')).toContainText('相機未啟動');
  await expect(page.getByRole('button', { name: 'Start Camera', exact: true })).toBeEnabled();
});
test('T22 popup block shows manual link', async ({ page }) => {
  await page.addInitScript(() => {
    window.open = () => null;
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Open Monitor', exact: true }).click();
  await expect(page.locator('.notice')).toContainText('Popup 被阻擋');
  await expect(page.locator('a.link')).toHaveAttribute('href', /monitor.html\?session=/);
});
test('model CPU/WASM + OpenCV run on synthetic blank frame; explicitly NOT webcam acceptance', async ({
  page,
}) => {
  await page.goto('./');
  const result = await page.evaluate(async () => {
    const base = new URL('./', location.href).href;
    const { HandLandmarker, FilesetResolver } = await import(
      /* @vite-ignore */ `${base}test-support/vision_bundle.mjs`
    );
    const tracker = await HandLandmarker.createFromOptions(
      await FilesetResolver.forVisionTasks(`${base}wasm`),
      {
        baseOptions: { modelAssetPath: `${base}models/hand_landmarker.task`, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numHands: 2,
      },
    );
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#222';
    ctx.fillRect(0, 0, 640, 480);
    const hands = tracker.detectForVideo(canvas, 1).landmarks.length;
    tracker.close();
    const script = document.createElement('script');
    script.src = `${base}opencv/opencv.js`;
    document.body.append(script);
    await new Promise<void>((r, j) => {
      script.onload = () => r();
      script.onerror = () => j(Error('OpenCV load'));
    });
    const g = globalThis as any;
    const deadline = performance.now() + 20000;
    while (!g.cv?.Mat && performance.now() < deadline) await new Promise((r) => setTimeout(r, 50));
    const cv = g.cv;
    const mat = new cv.Mat(4, 4, cv.CV_8UC4);
    mat.delete();
    return { hands, opencv: !!cv.Mat, clahe: typeof cv.CLAHE === 'function' };
  });
  expect(result.hands).toBe(0);
  expect(result.opencv).toBe(true);
  await test
    .info()
    .attach('opencv-api.json', { body: JSON.stringify(result), contentType: 'application/json' });
});
