import { app, BrowserWindow, dialog, ipcMain, Menu, protocol, session } from 'electron';
import { readFileSync, readFile } from 'node:fs';
import { promisify } from 'node:util';
import path from 'node:path';
import { createHash } from 'node:crypto';
import {
  AR_URL,
  CSP,
  allowedRequest,
  isAR,
  isMonitor,
  localPath,
  resourcePath,
  videoOnly,
} from './security.js';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);
const read = promisify(readFile);
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};

/** Options are used only by the external, unpackaged test harness, never renderer IPC/CLI. */
export async function boot(
  options: { root?: string; userData?: string; show?: boolean; automation?: boolean } = {},
) {
  app.setName('AR Data Structure Lab Test');
  if (options.userData) app.setPath('userData', options.userData);
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return null;
  }
  if (!options.automation && process.argv.some((a) => /^--(inspect|remote-debugging)/.test(a))) {
    app.quit();
    return null;
  }
  await app.whenReady();
  Menu.setApplicationMenu(null);
  const root = options.root ?? app.getAppPath();
  const web = path.join(root, 'web');
  const manifest = JSON.parse(readFileSync(path.join(root, 'web-manifest.json'), 'utf8')) as Record<
    string,
    string
  >;
  const ses = session.fromPartition('arlab-local-session', { cache: false });
  await ses.clearCache();
  await ses.protocol.handle('app', async (request) => {
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 });
    const file = resourcePath(web, request.url, manifest);
    if (!file) return new Response(null, { status: 404 });
    try {
      const bytes = await read(file),
        key = localPath(request.url)!;
      if (createHash('sha256').update(bytes).digest('hex') !== manifest[key])
        return new Response('Resource integrity check failed', { status: 500 });
      return new Response(request.method === 'HEAD' ? null : new Uint8Array(bytes), {
        headers: {
          'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream',
          'Content-Security-Policy': CSP,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
        },
      });
    } catch {
      return new Response(null, { status: 404 });
    }
  });
  ses.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, callback) => {
    callback({ cancel: !allowedRequest(details.url) });
  });
  const preferences = (preload: string) => ({
    session: ses,
    nodeIntegration: false,
    contextIsolation: true,
    sandbox: true,
    webSecurity: true,
    allowRunningInsecureContent: false,
    devTools: !!options.automation,
    preload: path.join(root, preload),
    backgroundThrottling: false,
  });
  const main = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 800,
    minHeight: 600,
    show: options.show !== false,
    title: 'AR Data Structure Lab — 未簽章測試版',
    webPreferences: preferences('preload.cjs'),
  });
  const monitors = new Set<BrowserWindow>();
  let granted = false,
    permissionEpoch = 0;
  let stopTimer: ReturnType<typeof setTimeout> | undefined;
  const trustedMain = (sender: Electron.WebContents | null, frame?: Electron.WebFrameMain | null) =>
    !!sender &&
    !main.isDestroyed() &&
    sender === main.webContents &&
    isAR(sender.getURL()) &&
    (!frame || frame === sender.mainFrame);
  const stopGrant = () => {
    granted = false;
    permissionEpoch++;
  };
  ses.setPermissionCheckHandler(
    (contents, permission, origin, details) =>
      trustedMain(contents) &&
      details.isMainFrame &&
      permission === 'media' &&
      origin === 'app://lab' &&
      granted &&
      !main.isMinimized() &&
      details.mediaType === 'video',
  );
  ses.setPermissionRequestHandler((contents, permission, callback, details) => {
    callback(
      trustedMain(contents) &&
        details.isMainFrame &&
        permission === 'media' &&
        granted &&
        !main.isMinimized() &&
        'mediaTypes' in details &&
        videoOnly(details.mediaTypes),
    );
  });
  ses.setDevicePermissionHandler(() => false);
  ses.on('will-download', (event, item, contents) => {
    if (!trustedMain(contents) || !/^blob:app:\/\/lab\/[0-9a-f-]+$/i.test(item.getURL())) {
      event.preventDefault();
      return;
    }
    item.setSaveDialogOptions({
      title: '匯出場景 JSON',
      defaultPath: path.join(app.getPath('documents'), 'ar-data-structure-lab.json'),
      filters: [{ name: 'JSON 場景', extensions: ['json'] }],
    });
  });
  ipcMain.handle('arlab:request-camera', async (event) => {
    if (!event.senderFrame || !trustedMain(event.sender, event.senderFrame) || main.isMinimized())
      return false;
    const epoch = ++permissionEpoch;
    const { response } = await dialog.showMessageBox(main, {
      type: 'question',
      title: '允許使用相機',
      message: '允許 AR 實驗室使用相機？',
      detail:
        '僅此 AR 視窗處理影像與手部辨識，不錄影、不上傳，不使用麥克風。最小化或關閉時停止；還原後需手動重新啟動。',
      buttons: ['不允許', '允許'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
    });
    if (epoch !== permissionEpoch || main.isDestroyed() || main.isMinimized()) return false;
    granted = response === 1;
    return granted;
  });
  ipcMain.on('arlab:camera-stopped', (event) => {
    if (!event.senderFrame || !trustedMain(event.sender, event.senderFrame)) return;
    stopGrant();
    if (stopTimer) {
      clearTimeout(stopTimer);
      stopTimer = undefined;
    }
  });
  function guardWindow(win: BrowserWindow, monitor: boolean) {
    win.webContents.on('will-navigate', (event, url) => {
      if (!(monitor ? isMonitor(url) : isAR(url))) event.preventDefault();
    });
    win.webContents.on('will-attach-webview', (event) => event.preventDefault());
    win.webContents.on('will-prevent-unload', (event) => event.preventDefault());
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (monitor || !isMonitor(url)) return { action: 'deny' };
      return {
        action: 'allow',
        outlivesOpener: false,
        overrideBrowserWindowOptions: {
          width: 1100,
          height: 760,
          show: options.show !== false,
          title: 'AR Lab Monitor — 唯讀',
          webPreferences: preferences('monitor-preload.cjs'),
        },
      };
    });
    win.webContents.on('did-create-window', (child) => {
      monitors.add(child);
      guardWindow(child, true);
      child.on('closed', () => monitors.delete(child));
    });
  }
  guardWindow(main, false);
  main.on('page-title-updated', (event) => event.preventDefault());
  main.on('minimize', () => {
    const wasGranted = granted;
    stopGrant();
    main.webContents.send('arlab:stop-camera');
    // Privacy fails closed if a hung renderer cannot acknowledge releasing the camera.
    if (wasGranted)
      stopTimer = setTimeout(() => {
        if (!main.isDestroyed()) main.destroy();
      }, 2500);
  });
  main.on('closed', () => {
    stopGrant();
    if (stopTimer) clearTimeout(stopTimer);
    for (const win of monitors) if (!win.isDestroyed()) win.destroy();
    app.quit();
  });
  app.on('second-instance', () => {
    if (main.isDestroyed()) return;
    if (main.isMinimized()) main.restore();
    main.show();
    main.focus();
  });
  app.on('window-all-closed', () => app.quit());
  await main.loadURL(AR_URL);
  return { main, monitors, session: ses };
}
if (require.main === module)
  void boot().catch(() => {
    dialog.showErrorBox(
      'AR 實驗室無法啟動',
      '安裝資源無法載入或驗證。請確認安裝包雜湊並重新安裝測試版。',
    );
    app.exit(1);
  });
