import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Notification,
  session,
  shell,
  webContents,
} from 'electron';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { AudioTrackStore } from './audio-store';
import { MobileCompanionServer } from './mobile-server';
import { JsonStateStore, parseProxyConfig, type StoredState } from './state-store';
import {
  getVpnStatusSnapshot,
  launchProtonVpnApp,
  type PublicIpInfo,
} from './vpn-monitor';

const ACCOUNT_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

let mainWindow: BrowserWindow | null = null;
let stateStore: JsonStateStore | null = null;
let audioStore: AudioTrackStore | null = null;
let mobileServer: MobileCompanionServer | null = null;

const customDataDir = process.env.MULTI_MUSE_DATA_DIR?.trim();
if (customDataDir) {
  app.setPath('userData', path.resolve(customDataDir));
}

// Allow Live MP3 Audio Player to start automatically on desktop launch
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// Prevent WebRTC UDP leaks outside the VPN / proxy route
app.commandLine.appendSwitch('force-webrtc-ip-handling-policy', 'disable_non_proxied_udp');

// Headless Linux VPS / Docker compatibility flags
if (
  process.env.MULTI_MUSE_NO_SANDBOX === '1' ||
  (process.platform === 'linux' && typeof process.getuid === 'function' && process.getuid() === 0)
) {
  app.commandLine.appendSwitch('no-sandbox');
  app.commandLine.appendSwitch('disable-setuid-sandbox');
}
if (process.env.MULTI_MUSE_DISABLE_GPU === '1') {
  app.disableHardwareAcceleration();
}

const proxyAuthByPartition = new Map<string, { username: string; password: string }>();
const accountProxyOverrides = new Map<string, string | undefined>();
const guardedSessions = new WeakSet<Electron.Session>();
let globalProxyRaw = '';
let vpnKillSwitchBlocking = false;
let cachedIpInfo: PublicIpInfo | null = null;
let cachedWindowsIpInfo: PublicIpInfo | null = null;
let cachedIpAt = 0;

function ensureKillSwitchHook(targetSession: Electron.Session): void {
  if (guardedSessions.has(targetSession)) return;
  guardedSessions.add(targetSession);
  targetSession.webRequest.onBeforeRequest((details, callback) => {
    if (
      vpnKillSwitchBlocking &&
      (details.url.startsWith('http://') ||
        details.url.startsWith('https://') ||
        details.url.startsWith('ws://') ||
        details.url.startsWith('wss://'))
    ) {
      callback({ cancel: true });
      return;
    }
    callback({});
  });
}

async function applySessionProxy(partition: string, rawAccountProxy?: string): Promise<void> {
  const targetSession = session.fromPartition(partition);
  targetSession.setUserAgent(buildChromeLikeUserAgent(targetSession.getUserAgent()));
  ensureKillSwitchHook(targetSession);

  const effectiveRaw = rawAccountProxy?.trim() || globalProxyRaw.trim();
  const proxy = parseProxyConfig(effectiveRaw);
  if (!proxy) {
    proxyAuthByPartition.delete(partition);
    await targetSession.setProxy({ mode: 'direct' });
    return;
  }
  if (proxy.username && proxy.password) {
    proxyAuthByPartition.set(partition, {
      username: proxy.username,
      password: proxy.password,
    });
  } else {
    proxyAuthByPartition.delete(partition);
  }
  await targetSession.setProxy({ proxyRules: proxy.proxyRules });
}

function buildChromeLikeUserAgent(rawUa: string): string {
  return rawUa
    .replace(/\sElectron\/[^\s]+/g, '')
    .replace(/\smulti-muse\/[^\s]+/gi, '');
}

function assertValidAccountId(accountId: string): string {
  if (!ACCOUNT_ID_PATTERN.test(accountId)) {
    throw new Error('Invalid account identifier');
  }
  return `persist:muse-${accountId}`;
}

function resolveAppIconPath(): string | undefined {
  const icoPath = path.join(__dirname, '..', 'assets', 'icon.ico');
  if (fs.existsSync(icoPath)) return icoPath;
  const pngPath = path.join(__dirname, '..', 'assets', 'icon.png');
  if (fs.existsSync(pngPath)) return pngPath;
  return undefined;
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1460,
    height: 920,
    minWidth: 1080,
    minHeight: 700,
    title: 'Multi Muse',
    icon: resolveAppIconPath(),
    backgroundColor: '#0f1117',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      spellcheck: true,
    },
  });

  const devUrl = process.env.ELECTRON_RENDERER_URL;
  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  win.on('closed', () => {
    mainWindow = null;
  });

  return win;
}

function registerIpcHandlers(): void {
  ipcMain.handle('state:load', async () => {
    if (!stateStore) return null;
    return stateStore.load();
  });

  ipcMain.handle('state:save', async (_event, state: StoredState) => {
    if (!stateStore) return false;
    return stateStore.save(state);
  });

  ipcMain.handle(
    'session:configure',
    async (_event, accountId: string, proxyUrl?: string) => {
      try {
        const partition = assertValidAccountId(accountId);
        accountProxyOverrides.set(partition, proxyUrl);
        await applySessionProxy(partition, proxyUrl);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to configure session',
        };
      }
    }
  );

  ipcMain.handle('session:clear', async (_event, accountId: string) => {
    const partition = assertValidAccountId(accountId);
    const targetSession = session.fromPartition(partition);
    await targetSession.clearStorageData();
    await targetSession.clearCache();
    return { ok: true };
  });

  ipcMain.handle('session:delete', async (_event, accountId: string) => {
    const partition = assertValidAccountId(accountId);
    proxyAuthByPartition.delete(partition);
    accountProxyOverrides.delete(partition);
    const targetSession = session.fromPartition(partition);
    await targetSession.clearStorageData().catch(() => {});
    await targetSession.clearCache().catch(() => {});
    const partDir = path.join(app.getPath('userData'), 'Partitions', `muse-${accountId}`);
    await fsp.rm(partDir, { recursive: true, force: true }).catch(() => {});
    return { ok: true };
  });

  ipcMain.handle('webview:open-devtools', async (_event, webContentsId: number) => {
    const target = webContents.fromId(webContentsId);
    if (!target || target.isDestroyed() || target.getType() !== 'webview') {
      return;
    }
    target.openDevTools({ mode: 'detach' });
  });

  ipcMain.handle('shell:open-external', async (_event, rawUrl: string) => {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      await shell.openExternal(parsed.toString());
    }
  });

  ipcMain.handle('app:notify', async (_event, title: string, body: string) => {
    if (Notification.isSupported()) {
      new Notification({ title, body }).show();
    }
  });

  ipcMain.handle('app:info', () => ({
    platform: process.platform,
    userDataPath: app.getPath('userData'),
    version: app.getVersion(),
  }));

  ipcMain.handle('audio:pick-file', async () => {
    if (!audioStore) return null;
    const dialogOptions: Electron.OpenDialogOptions = {
      title: 'Pilih Lagu MP3 untuk Live Player',
      properties: ['openFile'],
      filters: [
        {
          name: 'Audio Files',
          extensions: ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'webm'],
        },
      ],
    };
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, dialogOptions)
      : await dialog.showOpenDialog(dialogOptions);
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    const chosenPath = result.filePaths[0]!;
    const raw = await fsp.readFile(chosenPath);
    return audioStore.saveTrack({
      fileName: path.basename(chosenPath),
      bytes: new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength),
    });
  });

  ipcMain.handle(
    'audio:save-track',
    async (
      _event,
      payload: { fileName: string; mimeType?: string; bytes: Uint8Array }
    ) => {
      if (!audioStore || !payload) return null;
      const bytes =
        payload.bytes instanceof Uint8Array
          ? payload.bytes
          : new Uint8Array(payload.bytes);
      return audioStore.saveTrack({
        fileName: payload.fileName,
        mimeType: payload.mimeType,
        bytes,
      });
    }
  );

  ipcMain.handle('audio:load-saved', async () => {
    if (!audioStore) return null;
    return audioStore.loadTrack();
  });

  ipcMain.handle('audio:clear-saved', async () => {
    if (!audioStore) return false;
    return audioStore.clearTrack();
  });

  ipcMain.handle(
    'vpn:get-status',
    async (
      _event,
      options?: {
        checkPublicIp?: boolean;
        killSwitchEnabled?: boolean;
        requiredCountryCode?: string;
        globalProxyUrl?: string;
      }
    ) => {
      const stale = Date.now() - cachedIpAt > 15_000;
      const shouldFetchIp = Boolean(options?.checkPublicIp) || stale || !cachedIpInfo;
      const res = await getVpnStatusSnapshot({
        checkPublicIp: shouldFetchIp,
        killSwitchEnabled: options?.killSwitchEnabled,
        requiredCountryCode: options?.requiredCountryCode,
        globalProxyUrl: options?.globalProxyUrl ?? globalProxyRaw,
        cachedIpInfo,
        cachedWindowsIpInfo,
      });
      if (shouldFetchIp) {
        if (res.ipInfo && !res.ipInfo.error) {
          cachedIpInfo = res.ipInfo;
        }
        if (res.windowsIpInfo && !res.windowsIpInfo.error) {
          cachedWindowsIpInfo = res.windowsIpInfo;
        }
        cachedIpAt = Date.now();
      }
      vpnKillSwitchBlocking = res.snapshot.killSwitchBlocking;
      return res.snapshot;
    }
  );

  ipcMain.handle('vpn:launch-proton', () => {
    return launchProtonVpnApp();
  });

  ipcMain.handle('vpn:set-kill-switch', (_event, blocking: boolean) => {
    vpnKillSwitchBlocking = Boolean(blocking);
    return { ok: true, blocking: vpnKillSwitchBlocking };
  });

  ipcMain.handle('vpn:apply-global-proxy', async (_event, proxyUrl?: string) => {
    try {
      const trimmed = proxyUrl?.trim() ?? '';
      parseProxyConfig(trimmed);
      globalProxyRaw = trimmed;
      await Promise.all(
        Array.from(accountProxyOverrides.entries()).map(([partition, override]) =>
          applySessionProxy(partition, override)
        )
      );
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Format proxy global tidak valid',
      };
    }
  });

  ipcMain.handle(
    'mobile:configure',
    async (
      _event,
      options: { enabled: boolean; port: number; pin: string }
    ) => {
      if (!mobileServer) {
        return { running: false, port: 3847, pin: '', endpoints: [] };
      }
      return mobileServer.configure(options);
    }
  );

  ipcMain.handle('mobile:status', async () => {
    if (!mobileServer) {
      return { running: false, port: 3847, pin: '', endpoints: [] };
    }
    return mobileServer.getStatus();
  });

  ipcMain.handle('mobile:enable-tailscale-serve', async () => {
    if (!mobileServer) {
      return { ok: false, error: 'Server belum aktif.' };
    }
    return mobileServer.enableTailscaleServe();
  });

  ipcMain.on('mobile:sync-snapshot', (_event, snapshot: unknown) => {
    mobileServer?.updateSnapshot(snapshot);
  });
}

app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() !== 'webview') {
    return;
  }

  ensureKillSwitchHook(contents.session);
  contents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
  contents.setUserAgent(buildChromeLikeUserAgent(contents.getUserAgent()));

  contents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { action: 'deny' };
      }
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 540,
          height: 740,
          autoHideMenuBar: true,
          parent: mainWindow ?? undefined,
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
          },
        },
      };
    } catch {
      return { action: 'deny' };
    }
  });
});

app.on('login', (event, contents, _details, authInfo, callback) => {
  if (!authInfo.isProxy) return;
  for (const [partition, creds] of proxyAuthByPartition.entries()) {
    if (contents.session === session.fromPartition(partition)) {
      event.preventDefault();
      callback(creds.username, creds.password);
      return;
    }
  }
});

async function cleanupOrphanPartitions(
  userDataDir: string,
  store: JsonStateStore
): Promise<void> {
  try {
    const saved = await store.load();
    if (!saved || !Array.isArray(saved.accounts)) return;
    const activeFolders = new Set(
      saved.accounts
        .map((acc) =>
          acc && typeof acc === 'object' && 'id' in acc
            ? `muse-${String((acc as { id: unknown }).id)}`
            : ''
        )
        .filter(Boolean)
    );
    const partitionsRoot = path.join(userDataDir, 'Partitions');
    const entries = await fsp.readdir(partitionsRoot, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (!entry.name.startsWith('muse-')) continue;
      if (!activeFolders.has(entry.name)) {
        await fsp
          .rm(path.join(partitionsRoot, entry.name), { recursive: true, force: true })
          .catch(() => {});
      }
    }
  } catch {
    // Never block app startup on partition cleanup
  }
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  void app.whenReady().then(async () => {
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.multimuse.desktop');
    }
    const userDataDir = app.getPath('userData');
    stateStore = new JsonStateStore(userDataDir);
    audioStore = new AudioTrackStore(userDataDir);
    mobileServer = new MobileCompanionServer((cmd) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('mobile:command', cmd);
      }
    });
    await cleanupOrphanPartitions(userDataDir, stateStore);
    registerIpcHandlers();
    mainWindow = createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow();
      }
    });
  });
}

app.on('will-quit', () => {
  void mobileServer?.stop();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
