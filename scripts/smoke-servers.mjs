import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
});
const results = [];
try {
  for (const url of ['http://127.0.0.1:5173/', 'http://127.0.0.1:4174/']) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const response = await page.goto(url);
    await page.getByRole('heading', { name: 'DATA STRUCTURE LAB', exact: true }).waitFor();
    await page.getByRole('button', { name: '建立空容器', exact: true }).click();
    await page.locator('summary').waitFor();
    const monitor = await page.locator('a.link').getAttribute('href');
    await page.goto(monitor);
    await page.getByText('資料狀態 / 唯讀', { exact: true }).waitFor();
    if (errors.length) throw Error(errors.join('\n'));
    results.push({
      url,
      status: response.status(),
      ar: true,
      monitor: true,
      pageErrors: errors,
      camera: 'NOT RUN',
    });
    await page.close();
  }
} finally {
  await browser.close();
}
await writeFile('Documentation/server-smoke.json', JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
