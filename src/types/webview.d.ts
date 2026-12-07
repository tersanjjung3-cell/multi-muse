import type {
  BridgeProbeResult,
  MobileLiveSnapshot,
  MobileRemoteCommand,
  MobileRemoteStatus,
  PersistedAppState,
  VpnStatusSnapshot,
} from './app';

export interface ElectronWebviewElement extends HTMLElement {
  src: string;
  partition: string;
  allowpopups: boolean;
  useragent?: string;
  reload(): void;
  goBack(): void;
  goForward(): void;
  canGoBack(): boolean;
  canGoForward(): boolean;
  getURL(): string;
  getTitle(): string;
  getWebContentsId(): number;
  executeJavaScript<T = unknown>(code: string, userGesture?: boolean): Promise<T>;
  openDevTools(): void;
  isLoading(): boolean;
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      webview: React.DetailedHTMLProps<
        React.HTMLAttributes<ElectronWebviewElement>,
        ElectronWebviewElement
      > & {
        src?: string;
        partition?: string;
        allowpopups?: boolean;
        useragent?: string;
        nodeintegration?: boolean;
        webpreferences?: string;
      };
    }
  }
}

export interface AudioTrackPayload {
  title: string;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
}

export interface MultiMuseDesktopApi {
  loadState(): Promise<PersistedAppState | null>;
  saveState(state: PersistedAppState): Promise<boolean>;
  configureAccountSession(accountId: string, proxyUrl?: string): Promise<{ ok: boolean; error?: string }>;
  clearAccountSession(accountId: string): Promise<{ ok: boolean }>;
  deleteAccountSession(accountId: string): Promise<{ ok: boolean }>;
  openWebviewDevTools(webContentsId: number): Promise<void>;
  openExternalUrl(url: string): Promise<void>;
  notify(title: string, body: string): Promise<void>;
  getAppInfo(): Promise<{ platform: string; userDataPath: string; version: string }>;
  pickAudioFile(): Promise<AudioTrackPayload | null>;
  saveAudioTrack(payload: {
    fileName: string;
    mimeType: string;
    bytes: Uint8Array;
  }): Promise<AudioTrackPayload | null>;
  loadSavedAudioTrack(): Promise<AudioTrackPayload | null>;
  clearSavedAudioTrack(): Promise<boolean>;
  getVpnStatus(options?: {
    checkPublicIp?: boolean;
    killSwitchEnabled?: boolean;
    requiredCountryCode?: string;
    globalProxyUrl?: string;
  }): Promise<VpnStatusSnapshot>;
  launchProtonVpn(): Promise<{ ok: boolean; launchedPath?: string; error?: string }>;
  setVpnKillSwitch(blocking: boolean): Promise<{ ok: boolean; blocking: boolean }>;
  applyGlobalProxy(proxyUrl?: string): Promise<{ ok: boolean; error?: string }>;
  configureMobileServer(options: {
    enabled: boolean;
    port: number;
    pin: string;
  }): Promise<MobileRemoteStatus>;
  getMobileServerStatus(): Promise<MobileRemoteStatus>;
  enableTailscaleServe(): Promise<{
    ok: boolean;
    url?: string;
    enableUrl?: string;
    error?: string;
  }>;
  syncMobileSnapshot(snapshot: MobileLiveSnapshot): void;
  onMobileCommand(handler: (cmd: MobileRemoteCommand) => void): () => void;
  probeHint?: BridgeProbeResult;
}

declare global {
  interface Window {
    multiMuse?: MultiMuseDesktopApi;
  }
}
