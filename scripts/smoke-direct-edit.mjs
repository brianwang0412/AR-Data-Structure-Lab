import { preview } from 'vite';
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const server = await preview({
  configFile: false,
  envFile: false,
  base: './',
  preview: { host: '127.0.0.1', port: 4185, strictPort: true },
});
let browser;
try {
  browser = await chromium.launch({
    channel: 'chrome',
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--no-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:4185/');
  await page.keyboard.press('F2');
  await page.getByRole('combobox', { name: '大類', exact: true }).selectOption('Graph');
  await page.getByRole('combobox', { name: '類型', exact: true }).selectOption('DirectedGraph');
  await page.getByRole('button', { name: '預設範例（先預覽）', exact: true }).click();
  await page.keyboard.press('Enter');
  await page.keyboard.press('F2');
  async function point(value) {
    const b = await page
      .locator('.scene-label')
      .filter({ hasText: new RegExp(`^${value}(?:\\s|$)`) })
      .first()
      .boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 - 18 };
  }
  const a = await point('A'),
    b = await point('B');
  const form = page.locator('.guided-form:not([hidden])');
  const selected = async (edge) =>
    page.locator('pre').evaluateAll(
      (els, edge) =>
        els
          .map((el) => {
            try {
              return JSON.parse(el.textContent);
            } catch {
              return null;
            }
          })
          .find((v) => v?.id && (edge ? 'fromId' in v : 'value' in v && 'manualLit' in v)),
      edge,
    );
  const results = [];
  for (const edge of [true, false]) {
    const p = edge ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a;
    await page.mouse.click(p.x, p.y);
    await form.waitFor();
    const before = await selected(edge);
    if (!before) throw Error('No selected object');
    if (!edge) {
      await form.getByLabel('值 / BST 整數 key', { exact: true }).fill('42');
      await page.keyboard.press('Enter');
    }
    await form.getByLabel('Label', { exact: true }).fill(edge ? '測試邊' : '測試節點');
    await page.keyboard.press('Enter');
    await form.getByLabel('備註', { exact: true }).fill('原生 UI smoke');
    await page.keyboard.press('Enter');
    const summary = await selected(edge);
    if (JSON.stringify(before) !== JSON.stringify(summary)) throw Error('Summary mutated data');
    if (!edge) await page.screenshot({ path: 'Documentation/direct-object-edit-preview.png' });
    await page.keyboard.press('Enter');
    const after = await selected(edge);
    if (
      after.id !== before.id ||
      after.label !== (edge ? '測試邊' : '測試節點') ||
      (!edge && after.value !== '42')
    )
      throw Error('Commit incorrect');
    results.push({ target: edge ? 'edge' : 'node', before, summary, after });
    await page.keyboard.press('F2');
  }
  const source = await readFile('src/ar/main.ts', 'utf8');
  const start = source.indexOf('        const current = renderer.world(p.palm.x, p.palm.y);');
  const end = source.indexOf('    } else if (!captured && !resize)', start);
  if (start < 0 || end <= start) throw Error('Fist motion kernel not found');
  const hash = createHash('sha256').update(source.slice(start, end)).digest('hex');
  if (hash !== '9b54b13dc9c6dfe3d829fecf391b8402736a33a0c3d245129e6f74216ef8f3d5')
    throw Error('Fist motion/commit kernel changed');
  if (errors.length) throw Error(errors.join('\n'));
  await writeFile(
    'Documentation/direct-object-edit-smoke.json',
    JSON.stringify(
      {
        status: 'PASS',
        timestampUtc: new Date().toISOString(),
        source: 'Native UI on Vite.preview; no camera',
        realHands: 'NOT RUN',
        fistMoveKernelSha256: hash,
        pageErrors: errors,
        results,
      },
      null,
      2,
    ),
  );
  console.log(
    'PASS: native preview node/edge summary and commit; unchanged fist motion/commit kernel; no page errors',
  );
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
