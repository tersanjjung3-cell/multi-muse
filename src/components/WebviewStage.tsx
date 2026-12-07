import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Power,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  AccountRuntimeState,
  ActiveView,
  BridgeSelectors,
  MuseAccount,
  VpnStatusSnapshot,
} from '../types/app';
import type { ElectronWebviewElement } from '../types/webview';
import type { WebviewManager } from '../bridge/webview-manager';

interface WebviewStageProps {
  accounts: readonly MuseAccount[];
  activeView: ActiveView;
  runtimeMap: Record<string, AccountRuntimeState>;
  bridgeSelectors: BridgeSelectors;
  webviewManager: WebviewManager;
  vpnKillSwitchBlocking: boolean;
  vpnStatus: VpnStatusSnapshot | null;
  requiredCountryCode: string;
  onRuntimeUpdate: (accountId: string, patch: Partial<AccountRuntimeState>) => void;
  onWakeAccount: (accountId: string) => void;
  onProbeAccount: (accountId: string) => void;
  onReloadAccount: (accountId: string) => void;
  onLaunchProton: () => void;
  onRefreshVpn: () => void;
  onDisableKillSwitch: () => void;
}

interface SingleWebviewPaneProps {
  account: MuseAccount;
  isActive: boolean;
  runtime?: AccountRuntimeState;
  bridgeSelectors: BridgeSelectors;
  webviewManager: WebviewManager;
  onRuntimeUpdate: (accountId: string, patch: Partial<AccountRuntimeState>) => void;
  onProbeAccount: (accountId: string) => void;
  onReloadAccount: (accountId: string) => void;
}

function SingleWebviewPane({
  account,
  isActive,
  runtime,
  bridgeSelectors,
  webviewManager,
  onRuntimeUpdate,
  onProbeAccount,
  onReloadAccount,
}: SingleWebviewPaneProps) {
  const webviewRef = useRef<ElectronWebviewElement | null>(null);
  const partitionName = `persist:muse-${account.id}`;

  useEffect(() => {
    const el = webviewRef.current;
    if (!el) return;

    el.setAttribute('allowpopups', 'true');
    webviewManager.register(account.id, el);

    const syncNavigationState = () => {
      try {
        onRuntimeUpdate(account.id, {
          currentUrl: el.getURL(),
          pageTitle: el.getTitle(),
          canGoBack: el.canGoBack(),
          canGoForward: el.canGoForward(),
          webContentsId: el.getWebContentsId(),
        });
      } catch {
        // Webview not yet attached to guest webContents
      }
    };

    const handleDomReady = () => {
      syncNavigationState();
      onProbeAccount(account.id);
    };

    const handleStartLoading = () => {
      onRuntimeUpdate(account.id, { status: 'loading', lastError: undefined });
    };

    const handleStopLoading = () => {
      syncNavigationState();
      onProbeAccount(account.id);
    };

    const handleFinishLoad = () => {
      syncNavigationState();
      onProbeAccount(account.id);
    };

    const handleFailLoad = (event: Event) => {
      const detail = event as Event & { errorCode?: number; errorDescription?: string };
      // Ignore ERR_ABORTED (-3) triggered by normal SPA redirects
      if (detail.errorCode === -3) return;
      onRuntimeUpdate(account.id, {
        status: 'error',
        lastError: detail.errorDescription || 'Gagal memuat halaman muse.ai',
      });
    };

    const handleNavigate = () => {
      syncNavigationState();
    };

    el.addEventListener('dom-ready', handleDomReady);
    el.addEventListener('did-start-loading', handleStartLoading);
    el.addEventListener('did-stop-loading', handleStopLoading);
    el.addEventListener('did-finish-load', handleFinishLoad);
    el.addEventListener('did-fail-load', handleFailLoad);
    el.addEventListener('did-navigate', handleNavigate);
    el.addEventListener('did-navigate-in-page', handleNavigate);
    el.addEventListener('page-title-updated', handleNavigate);

    return () => {
      webviewManager.register(account.id, null);
      el.removeEventListener('dom-ready', handleDomReady);
      el.removeEventListener('did-start-loading', handleStartLoading);
      el.removeEventListener('did-stop-loading', handleStopLoading);
      el.removeEventListener('did-finish-load', handleFinishLoad);
      el.removeEventListener('did-fail-load', handleFailLoad);
      el.removeEventListener('did-navigate', handleNavigate);
      el.removeEventListener('did-navigate-in-page', handleNavigate);
      el.removeEventListener('page-title-updated', handleNavigate);
    };
  }, [account.id, bridgeSelectors, onProbeAccount, onRuntimeUpdate, webviewManager]);

  const showNeedsLoginBar = isActive && runtime?.status === 'needs_login';
  const showErrorBar = isActive && runtime?.status === 'error';

  return (
    <div
      className={`absolute inset-0 flex flex-col transition-opacity duration-100 ${
        isActive ? 'z-10 opacity-100 pointer-events-auto' : 'z-0 opacity-0 pointer-events-none'
      }`}
    >
      {showNeedsLoginBar && (
        <div
          className="shrink-0 px-3.5 py-2 border-b flex items-center justify-between gap-2 text-xs"
          style={{
            backgroundColor: 'rgba(245, 158, 11, 0.12)',
            borderColor: 'rgba(245, 158, 11, 0.35)',
          }}
        >
          <div className="flex items-center gap-2 text-amber-400 font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Login ke akun <strong>{account.name}</strong> di bawah ini. Sesi tersimpan
              terisolasi (<code>{partitionName}</code>).
            </span>
          </div>
          <button
            type="button"
            onClick={() => onProbeAccount(account.id)}
            className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-semibold cursor-pointer shrink-0"
          >
            Cek Status
          </button>
        </div>
      )}

      {showErrorBar && (
        <div
          className="shrink-0 px-3.5 py-2 border-b flex items-center justify-between gap-2 text-xs"
          style={{
            backgroundColor: 'rgba(239, 68, 68, 0.14)',
            borderColor: 'rgba(239, 68, 68, 0.35)',
          }}
        >
          <span className="text-rose-400">
            {runtime?.lastError || 'Gagal memuat halaman.'}
          </span>
          <button
            type="button"
            onClick={() => onReloadAccount(account.id)}
            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Muat Ulang</span>
          </button>
        </div>
      )}

      <webview
        ref={webviewRef}
        src={account.url || 'https://muse.ai/'}
        partition={partitionName}
        allowpopups={true}
        className="flex-1 w-full h-full border-0"
      />
    </div>
  );
}

export function WebviewStage({
  accounts,
  activeView,
  runtimeMap,
  bridgeSelectors,
  webviewManager,
  vpnKillSwitchBlocking,
  vpnStatus,
  requiredCountryCode,
  onRuntimeUpdate,
  onWakeAccount,
  onProbeAccount,
  onReloadAccount,
  onLaunchProton,
  onRefreshVpn,
  onDisableKillSwitch,
}: WebviewStageProps) {
  const [copiedExe, setCopiedExe] = useState(false);
  const activeAccount =
    activeView.kind === 'account'
      ? accounts.find((a) => a.id === activeView.accountId)
      : undefined;

  const electronExePath =
    vpnStatus?.electronExePath || 'node_modules/electron/dist/electron.exe';

  const handleCopyExe = async () => {
    try {
      await navigator.clipboard.writeText(electronExePath);
      setCopiedExe(true);
      setTimeout(() => setCopiedExe(false), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  return (
    <div className="absolute inset-0">
      {accounts.map((account) => {
        if (!account.activeSession) {
          return null;
        }
        const isActive =
          activeView.kind === 'account' && activeView.accountId === account.id;
        return (
          <SingleWebviewPane
            key={account.id}
            account={account}
            isActive={isActive}
            runtime={runtimeMap[account.id]}
            bridgeSelectors={bridgeSelectors}
            webviewManager={webviewManager}
            onRuntimeUpdate={onRuntimeUpdate}
            onProbeAccount={onProbeAccount}
            onReloadAccount={onReloadAccount}
          />
        );
      })}

      {activeAccount && !activeAccount.activeSession && (
        <div
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 p-6 text-center"
          style={{ backgroundColor: 'var(--bg-app)' }}
        >
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold text-lg"
            style={{ backgroundColor: activeAccount.color }}
          >
            {activeAccount.name.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <div className="text-base font-bold">
              Sesi {activeAccount.name} Sedang Tidur
            </div>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              Sesi dinonaktifkan sementara untuk menghemat RAM. Cookie login tetap aman.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onWakeAccount(activeAccount.id)}
            className="h-9 px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Power className="w-3.5 h-3.5" />
            <span>Bangunkan Sesi</span>
          </button>
        </div>
      )}

      {activeAccount && vpnKillSwitchBlocking && (
        <div className="absolute inset-0 z-30 bg-black/75 backdrop-blur-md flex items-center justify-center p-6">
          <div
            className="max-w-md w-full rounded-[24px] border p-6 text-center space-y-4 shadow-2xl studio-glass animate-modal-enter"
            style={{
              backgroundColor: 'var(--bg-surface-solid)',
              borderColor: 'rgba(239, 68, 68, 0.45)',
            }}
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-extrabold tracking-tight">
                {vpnStatus?.countryMismatch && vpnStatus.protected
                  ? `Server Bukan ${requiredCountryCode} (${vpnStatus.countryCode ?? '?'})`
                  : vpnStatus?.splitTunnelStatus === 'app_not_in_tunnel'
                    ? 'Multi Muse Belum Masuk Split Tunneling'
                    : 'Koneksi Ditahan oleh VPN Guard (Kill-Switch)'}
              </h3>
              <p
                className="text-xs mt-1.5 leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                {vpnStatus?.splitTunnelStatus === 'app_not_in_tunnel' ? (
                  <>
                    Proton VPN sudah aktif di Windows, tetapi{' '}
                    <strong>Multi Muse</strong> masih terdeteksi di IP{' '}
                    <strong>{vpnStatus.countryCode ?? 'normal'}</strong>. Masukkan{' '}
                    <code>electron.exe</code> ke{' '}
                    <strong>Split Tunneling → Include only</strong> di Proton VPN.
                  </>
                ) : vpnStatus?.countryMismatch && vpnStatus.protected ? (
                  <>
                    Multi Muse saat ini melewati server{' '}
                    <strong>{vpnStatus.countryCode ?? '?'}</strong>, padahal target
                    wajib adalah <strong>{requiredCountryCode}</strong>. Pindahkan
                    server Proton VPN ke <strong>United States (US)</strong>.
                  </>
                ) : (
                  <>
                    Sesi <strong>{activeAccount.name}</strong> ditahan sementara agar
                    IP asli Anda ({vpnStatus?.countryCode ?? 'Non-VPN'}) tidak bocor.
                    Sambungkan Proton VPN ke server{' '}
                    <strong>
                      {requiredCountryCode === 'ANY' ? 'VPN' : requiredCountryCode}
                    </strong>{' '}
                    dengan Split Tunneling.
                  </>
                )}
              </p>
            </div>

            <div
              className="rounded-xl border p-2.5 text-left text-[10px] space-y-1"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span style={{ color: 'var(--text-secondary)' }}>
                  Path <code>electron.exe</code> (Split Tunneling):
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyExe()}
                  className="px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-400 font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedExe ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Disalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Salin Path</span>
                    </>
                  )}
                </button>
              </div>
              <div className="font-mono break-all select-all">{electronExePath}</div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={onLaunchProton}
                data-sfx="primary"
                className="h-9 px-4 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer btn-apple shadow-md"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Buka Proton VPN</span>
              </button>
              <button
                type="button"
                onClick={onRefreshVpn}
                data-sfx="tab"
                className="h-9 px-3.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer pill-studio btn-apple"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Cek Status</span>
              </button>
              <button
                type="button"
                onClick={onDisableKillSwitch}
                data-sfx="toggleOff"
                className="h-9 px-3.5 rounded-full border border-rose-500/40 text-rose-400 text-xs font-semibold cursor-pointer pill-studio btn-apple"
              >
                Matikan Kill-Switch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
