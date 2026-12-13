import { _electron as electron } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const packedRoot = path.resolve('release/win-unpacked/resources/app.asar');
const root = await fs.access(packedRoot).then(
    () => packedRoot,
    () => path.resolve('.tools/desktop-app'),
  ),
  profile = path.resolve('.tools/desktop-test-profile');
await fs.mkdir(profile, { recursive: true });
const harness = path.resolve('.tools/desktop-test-entry.cjs');
await fs.writeFile(
  harness,
  `
const {app,dialog}=require('electron');
app.commandLine.appendSwitch('use-fake-device-for-media-stream');
app.commandLine.appendSwitch('use-gl','angle');
app.commandLine.appendSwitch('use-angle','swiftshader');
dialog.showMessageBox=async()=>({response:1,checkboxChecked:false});
require(${JSON.stringify(path.join(root, 'main.cjs'))}).boot({root:${JSON.stringify(root)},userData:${JSON.stringify(profile)},show:false,automation:true}).then(r=>{global.runtime=r});
`,
);
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
let app;
const results = [];
try {
  app = await electron.launch({
    executablePath: path.resolve('node_modules/electron/dist/electron.exe'),
    args: [harness],
    env,
    timeout: 45000,
  });
  const page = await app.firstWindow({ timeout: 45000 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.getByRole('heading', { name: 'DATA STRUCTURE LAB', exact: true }).waitFor();
  assert.equal(await page.evaluate(() => typeof window.require), 'undefined');
  assert.equal(await page.evaluate(() => typeof window.process), 'undefined');
  const prefs = await app.evaluate(({ BrowserWindow }) => {
    const p = BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences();
    return {
      sandbox: p.sandbox,
      nodeIntegration: p.nodeIntegration,
      contextIsolation: p.contextIsolation,
    };
  });
  assert.deepEqual(prefs, { sandbox: true, nodeIntegration: false, contextIsolation: true });
  const routes = await page.evaluate(async () => ({
    privateFile: (await fetch('app://lab/main.cjs')).status,
    external: await fetch('https://example.com').then(
      () => false,
      () => true,
    ),
  }));
  assert.equal(routes.privateFile, 404);
  assert.equal(routes.external, true);
  assert.equal(
    await page.evaluate(() =>
      navigator.mediaDevices.getUserMedia({ video: true }).then(
        (s) => {
          s.getTracks().forEach((t) => t.stop());
          return false;
        },
        () => true,
      ),
    ),
    true,
  );
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = async () => ({ response: 0, checkboxChecked: false });
  });
  await page.getByRole('button', { name: 'Start Camera', exact: true }).click();
  await page.getByText('未取得相機授權，尚未啟動相機。', { exact: true }).waitFor();
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = async () => ({ response: 1, checkboxChecked: false });
  });
  results.push('sandbox, isolated bridge, resource allowlist and external request denial');
  results.push('AR video denied before consent; explicit denial does not start camera');
  await page.keyboard.press('F2');
  await page.getByRole('button', { name: '建立空容器', exact: true }).click();
  const groups = {
    Array: ['DynamicArray', 'Stack', 'Queue'],
    'Linked List': ['SinglyList', 'DoublyList', 'CircularList'],
    Tree: ['GeneralTree', 'BinaryTree', 'BST'],
    Graph: ['UndirectedGraph', 'DirectedGraph'],
  };
  for (const [group, kinds] of Object.entries(groups)) {
    await page.getByRole('combobox', { name: '大類', exact: true }).selectOption(group);
    for (const kind of kinds) {
      await page.getByRole('combobox', { name: '類型', exact: true }).selectOption(kind);
      await page.getByRole('button', { name: '建立空容器', exact: true }).click();
    }
  }
  assert.equal(await page.locator('details').count(), 12);
  const exportPath = path.resolve('.tools/desktop-export.json');
  await app.evaluate(({}, savePath) => {
    global.qaDownload = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('JSON download timed out')), 15000);
      global.runtime.session.once('will-download', (_event, item) => {
        item.setSavePath(savePath);
        item.once('done', (_e, state) => {
          clearTimeout(timer);
          resolve(state);
        });
      });
    });
  }, exportPath);
  await page.getByRole('button', { name: 'Export JSON', exact: true }).click();
  assert.equal(await app.evaluate(() => global.qaDownload), 'completed');
  const exported = JSON.parse(await fs.readFile(exportPath, 'utf8'));
  assert.equal(exported.structures.length, 12);
  assert.equal(exported.selection, null);
  assert.equal(exported.teaching, null);
  const fileInput = page.getByLabel('匯入 JSON 檔案', { exact: true });
  await fileInput.setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  });
  await page.getByText(/匯入拒絕/).waitFor();
  assert.equal(await page.locator('details').count(), 12);
  await fileInput.setInputFiles(exportPath);
  await page.getByText('匯入成功', { exact: true }).waitFor();
  assert.equal(await page.locator('details').count(), 12);
  results.push(
    'all 12 container types, native JSON download, validated import and invalid-import rollback',
  );
  const monitorReady = app.waitForEvent('window');
  await page.getByRole('button', { name: 'Open Monitor', exact: true }).click();
  const monitor = await monitorReady;
  await monitor.getByRole('heading', { name: 'LAB / MONITOR', exact: true }).waitFor();
  await monitor.getByText('FixedArray 1', { exact: false }).first().waitFor();
  assert.equal(await monitor.evaluate(() => typeof window.arDesktop), 'undefined');
  const denied = await monitor.evaluate(() =>
    navigator.mediaDevices.getUserMedia({ video: true }).then(
      (s) => {
        s.getTracks().forEach((t) => t.stop());
        return false;
      },
      () => true,
    ),
  );
  assert.equal(denied, true);
  results.push('independent same-origin Monitor sync, no native bridge and denied camera');
  await new Promise((resolve, reject) => {
    const child = spawn(path.resolve('node_modules/electron/dist/electron.exe'), [harness], {
      env,
      windowsHide: true,
      stdio: 'ignore',
    });
    const timer = setTimeout(() => {
      child.kill();
      reject(Error('Second instance did not exit'));
    }, 15000);
    child.once('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      code === 0 ? resolve() : reject(Error(`Second instance exit ${code}`));
    });
  });
  assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 2);
  results.push('second OS process exits; existing AR and Monitor remain the only two windows');
  await page.getByRole('button', { name: 'Start Camera', exact: true }).click();
  await page.waitForFunction(
    () => Number(document.querySelector('.stage').dataset.completed) >= 2,
    {},
    { timeout: 60000 },
  );
  const audioDenied = await page.evaluate(() =>
    navigator.mediaDevices.getUserMedia({ audio: true }).then(
      (s) => {
        s.getTracks().forEach((t) => t.stop());
        return false;
      },
      () => true,
    ),
  );
  assert.equal(audioDenied, true);
  results.push(
    'real Electron permission handlers, synthetic video device, real CPU/WASM Worker and local OpenCV',
  );
  await app.evaluate(() => {
    global.runtime.main.minimize();
  });
  await page.getByText('相機已停止', { exact: true }).waitFor({ timeout: 10000 });
  const count = await page.locator('.stage').getAttribute('data-completed');
  await app.evaluate(() => {
    global.runtime.main.restore();
  });
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.stage').getAttribute('data-completed'), count);
  const state = JSON.parse(await page.locator('details pre').first().textContent());
  assert.equal(state.kind, 'FixedArray');
  results.push(
    'native minimize stop acknowledgement; restore never restarts camera; scene preserved',
  );
  assert.deepEqual(errors, []);
  await page.screenshot({ path: 'Documentation/desktop-ar-smoke.png' });
  await monitor.screenshot({ path: 'Documentation/desktop-monitor-smoke.png' });
  await fs.writeFile(
    'Documentation/desktop-runtime-tests.json',
    JSON.stringify(
      {
        timestampUtc: new Date().toISOString(),
        status: 'PASS',
        appRoot: root,
        results,
        rendererErrors: errors,
        camera:
          'SYNTHETIC DEVICE; real webcam, real hands and manual two-window acceptance NOT RUN',
      },
      null,
      2,
    ),
  );
  console.log('PASS desktop:', results.join('; '));
} catch (error) {
  await fs.writeFile(
    'Documentation/desktop-runtime-failure.json',
    JSON.stringify(
      {
        timestampUtc: new Date().toISOString(),
        status: 'FAIL',
        completed: results,
        error: String(error),
      },
      null,
      2,
    ),
  );
  throw error;
} finally {
  await app?.close();
}
