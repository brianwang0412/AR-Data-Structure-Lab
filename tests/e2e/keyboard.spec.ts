import { test, expect, type Page } from '@playwright/test';
async function tabTo(page: Page, name: string) {
  const target = page.getByRole('button', { name, exact: true });
  for (let i = 0; i < 90; i++) {
    if (await target.evaluate((node) => node === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw Error(`Keyboard could not reach ${name}`);
}
test('keyboard only: guided validation, IME guard, draft resume, preview, explicit commit and single undo', async ({
  page,
}) => {
  await page.goto('./');
  await page.keyboard.press('F2');
  await tabTo(page, '自訂資料（逐欄輸入）');
  await page.keyboard.press('Enter');
  const form = page.locator('.guided-form:not([hidden])');
  await expect(form.getByLabel('容器名稱（可留空）')).toBeFocused();
  await page.keyboard.type('KEYBOARD');
  await page.locator('input:focus').dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  await expect(form.getByLabel('容器名稱（可留空）')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+A');
  await page.keyboard.type('0');
  await page.keyboard.press('Enter');
  await expect(form.getByRole('alert')).toContainText('1–32');
  await expect(form.getByLabel('容量／長度')).toBeFocused();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('2');
  await page.keyboard.press('F2');
  await expect(page.locator('.gesture-menu')).toBeHidden();
  await page.keyboard.press('F2');
  await expect(form.getByLabel('容量／長度')).toHaveValue('2');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(form.getByLabel('資料 1')).toBeFocused();
  await page.keyboard.type('alpha');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter'); // index 1 is empty
  await expect(form).toContainText('預覽尚未提交');
  await expect(page.locator('summary')).toHaveCount(0);
  await expect(page.locator('.scene-label').filter({ hasText: 'KEYBOARD' })).toHaveCount(1);
  await page.screenshot({ path: 'Documentation/guided-form-screenshot.png', fullPage: true });
  await page.keyboard.press('F2');
  await page.keyboard.press('F2');
  await expect(form.getByRole('button', { name: '確認建立（Enter）', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('summary')).toContainText('KEYBOARD');
  const data = JSON.parse((await page.locator('details pre').first().textContent())!);
  expect(data.columns.map((c: any) => c.value)).toEqual(['alpha', null]);
  await tabTo(page, 'Undo');
  await page.keyboard.press('Enter');
  await expect(page.locator('summary')).toHaveCount(0);
});
test('preset is an editable topology preview, validates binary ports, and never starts traversal', async ({
  page,
}) => {
  await page.goto('./');
  await page.keyboard.press('F2');
  await page.getByRole('combobox', { name: '大類', exact: true }).selectOption('Tree');
  await expect(
    page.getByRole('combobox', { name: '類型', exact: true }).locator('option'),
  ).toHaveText(['GeneralTree', 'BinaryTree', 'BST']);
  await page.getByRole('combobox', { name: '類型', exact: true }).selectOption('BinaryTree');
  await page.getByRole('button', { name: '預設範例（先預覽）', exact: true }).click();
  const form = page.locator('.guided-form:not([hidden])');
  await expect(form).toContainText('節點 3，邊 2');
  await expect(page.locator('summary')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(form.getByLabel('節點 3 的父子連接埠')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(form.getByRole('alert')).toContainText('已占用');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('summary')).toContainText('BinaryTree');
  await expect(page.locator('.teaching')).toContainText('尚未開始教學');
});
