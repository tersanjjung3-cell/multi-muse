import { contextBridge, ipcRenderer } from 'electron';

const api = {
  loadState: (): Promise<unknown> => ipcRenderer.invoke('state:load'),
  saveState: (state: unknown): Promise<boolean> => ipcRenderer.invoke('state:save', state),
  configureAccountSession: (
    accountId: string,
    proxyUrl?: string
  ): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke('session:configure', accountId, proxyUrl),
  clearAccountSession: (accountId: string): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke('session:clear', accountId),
  deleteAccountSession: (accountId: string): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke('session:delete', accountId),
  openWebviewDevTools: (webContentsId: number): Promise<void> =>
    ipcRenderer.invoke('webview:open-devtools', webContentsId),
  openExternalUrl: (url: string): Promise<void> =>
    ipcRenderer.invoke('shell:open-external', url),
  notify: (title: string, body: string): Promise<void> =>
    ipcRenderer.invoke('app:notify', title, body),
  getAppInfo: (): Promise<{ platform: string; userDataPath: string; version: string }> =>
    ipcRenderer.invoke('app:info'),
  pickAudioFile: (): Promise<unknown> => ipcRenderer.invoke('audio:pick-file'),
  saveAudioTrack: (payload: {
    fileName: string;
    mimeType: string;
    bytes: Uint8Array;
  }): Promise<unknown> => ipcRenderer.invoke('audio:save-track', payload),
  loadSavedAudioTrack: (): Promise<unknown> => ipcRenderer.invoke('audio:load-saved'),
  clearSavedAudioTrack: (): Promise<boolean> => ipcRenderer.invoke('audio:clear-saved'),
  getVpnStatus: (options?: {
    checkPublicIp?: boolean;
    killSwitchEnabled?: boolean;
    requiredCountryCode?: string;
    globalProxyUrl?: string;
  }): Promise<unknown> => ipcRenderer.invoke('vpn:get-status', options),
  launchProtonVpn: (): Promise<{ ok: boolean; launchedPath?: string; error?: string }> =>
    ipcRenderer.invoke('vpn:launch-proton'),
  setVpnKillSwitch: (blocking: boolean): Promise<{ ok: boolean; blocking: boolean }> =>
    ipcRenderer.invoke('vpn:set-kill-switch', blocking),
  applyGlobalProxy: (proxyUrl?: string): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke('vpn:apply-global-proxy', proxyUrl),
  configureMobileServer: (options: {
    enabled: boolean;
    port: number;
    pin: string;
  }): Promise<unknown> => ipcRenderer.invoke('mobile:configure', options),
  getMobileServerStatus: (): Promise<unknown> => ipcRenderer.invoke('mobile:status'),
  enableTailscaleServe: (): Promise<unknown> =>
    ipcRenderer.invoke('mobile:enable-tailscale-serve'),
  syncMobileSnapshot: (snapshot: unknown): void => {
    ipcRenderer.send('mobile:sync-snapshot', snapshot);
  },
  onMobileCommand: (handler: (cmd: unknown) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, cmd: unknown) => handler(cmd);
    ipcRenderer.on('mobile:command', listener);
    return () => ipcRenderer.removeListener('mobile:command', listener);
  },
};

contextBridge.exposeInMainWorld('multiMuse', api);
