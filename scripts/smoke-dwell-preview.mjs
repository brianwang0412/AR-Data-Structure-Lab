import { preview } from 'vite';
import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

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
  const checks = await page.evaluate(() => {
    const ring = document.querySelector('.dwell-ring'),
      bone = document.querySelector('.skeleton');
    const buttons = [...document.querySelectorAll('.gesture-menu button')];
    return {
      ringHidden: ring.hidden,
      ringPointerEvents: getComputedStyle(ring).pointerEvents,
      ringZ: Number(getComputedStyle(ring).zIndex),
      skeletonZ: Number(getComputedStyle(bone).zIndex),
      menuButtons: buttons.length,
      nativeSelects: document.querySelectorAll('.gesture-menu select').length,
      nativeInputs: document.querySelectorAll('.gesture-menu input').length,
      pickerInitiallyHidden: document.querySelector('.dwell-select')?.hidden,
      buttonsShareAction: buttons.every(
        (b) => typeof b.gestureAction === 'function' || b.dataset.mouseOnly === 'true',
      ),
      menuPanelOrder: [...document.querySelectorAll('.gesture-menu .panel > h2')].map(
        (h) => h.textContent,
      ),
    };
  });
  if (
    !checks.ringHidden ||
    checks.ringPointerEvents !== 'none' ||
    checks.ringZ <= checks.skeletonZ ||
    !checks.buttonsShareAction
  )
    throw Error('Dwell surface check failed');
  if (
    JSON.stringify(checks.menuPanelOrder) !==
    JSON.stringify([
      '01 / 容器',
      '02 / 手勢工具',
      '物件操作',
      '容器清單 / 選取',
      '03 / 輸入與確認',
      '操作平面 / 視野',
      '追蹤 / 濾波',
      '場景',
    ])
  )
    throw Error('Menu panel order is incorrect');
  await page.getByRole('button', { name: 'Move', exact: true }).click();
  if (!(await page.locator('.gesture-menu').isVisible())) throw Error('Tool selection closed menu');
  await page.keyboard.press('Escape');
  if (!(await page.locator('.gesture-menu').isVisible())) throw Error('Escape closed menu');
  const closeMenu = page.getByRole('button', { name: '關閉選單（F2）', exact: true });
  await closeMenu.evaluate((el) => el.click());
  if (!(await page.locator('.gesture-menu').isVisible()))
    throw Error('Synthetic click closed menu');
  await closeMenu.click();
  if (await page.locator('.gesture-menu').isVisible()) throw Error('Mouse close failed');
  await page.keyboard.press('F2');
  await page.getByRole('button', { name: 'Select/Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Move', exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'Documentation/menu-operations-preview.png' });
  await page.getByRole('heading', { name: '場景', exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'Documentation/menu-settings-preview.png' });
  await page.getByRole('button', { name: '自訂資料（逐欄輸入）', exact: true }).focus();
  await page.keyboard.press('Enter');
  const form = page.locator('.guided-form:not([hidden])');
  await form.getByLabel('容器名稱（可留空）').fill('PREVIEW');
  await page.keyboard.press('Enter');
  await form.getByLabel('容量／長度').fill('1');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  if (await page.locator('summary').count()) throw Error('Preview committed early');
  await page.keyboard.press('Enter');
  if ((await page.locator('summary').count()) !== 1) throw Error('Keyboard commit failed');
  await page.locator('summary').focus();
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  for (let n = 0; n < 90 && !(await undo.evaluate((el) => el === document.activeElement)); n++)
    await page.keyboard.press('Tab');
  if (!(await undo.evaluate((el) => el === document.activeElement)))
    throw Error('Tab could not pass inspector summary to reach Undo');
  const original = await page.locator('details pre').first().textContent();
  for (const via of ['Escape', 'button']) {
    await page.getByRole('button', { name: '預設範例（先預覽）', exact: true }).focus();
    await page.keyboard.press('Enter');
    const preview = page.locator('.guided-form:not([hidden])');
    await preview.getByRole('button', { name: '返回選單（Esc）', exact: true }).waitFor();
    if (via === 'Escape') await page.keyboard.press('Escape');
    else await preview.getByRole('button', { name: '返回選單（Esc）', exact: true }).click();
    if (await preview.count()) throw Error('Preset return did not exit immediately');
    if ((await page.locator('details pre').first().textContent()) !== original)
      throw Error('Preset cancellation changed stored data');
    if (await page.locator('.scene-label').filter({ hasText: '範例' }).count())
      throw Error('Preset preview remained visible');
    if (
      !(await page
        .getByRole('button', { name: '建立空容器', exact: true })
        .evaluate((el) => el === document.activeElement))
    )
      throw Error('Menu focus not restored');
  }
  if (errors.length) throw Error(errors.join('\n'));
  await writeFile(
    'Documentation/dwell-preview-smoke.json',
    JSON.stringify(
      {
        status: 'PASS',
        timestampUtc: new Date().toISOString(),
        source: 'Standard Vite.preview native keyboard UI; no camera or injected hands',
        checks,
        keyboardSummaryAndCommit: 'PASS',
        keyboardSummaryToUndo: 'PASS',
        persistentMenuMouseAndKeyboard: 'PASS',
        presetButtonAndEscapeReturn: 'PASS',
        pageErrors: errors,
        realDwellHands: 'NOT RUN',
      },
      null,
      2,
    ),
  );
  console.log(
    'PASS: standard preview, pointer-transparent ring above skeleton, native keyboard summary and commit; real dwell NOT RUN',
  );
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
