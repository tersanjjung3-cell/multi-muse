import {
  ArrowLeft,
  ArrowRight,
  Box,
  Crown,
  LayoutGrid,
  Menu,
  Moon,
  RotateCw,
  SlidersHorizontal,
  Sun,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AccountRuntimeState,
  ActiveView,
  AppSettings,
  MobileRemoteSettings,
  MobileRemoteStatus,
  MuseAccount,
  VpnGuardSettings,
  VpnStatusSnapshot,
} from '../types/app';
import { LiveMusicPlayer } from './LiveMusicPlayer';
import { MobileAccessControl } from './MobileAccessControl';
import { VpnShieldControl } from './VpnShieldControl';

interface TopBarProps {
  activeView: ActiveView;
  accounts: readonly MuseAccount[];
  runtimeMap: Record<string, AccountRuntimeState>;
  settings: AppSettings;
  vpnStatus: VpnStatusSnapshot | null;
  vpnChecking: boolean;
  mobileStatus: MobileRemoteStatus | null;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onSelectView: (view: ActiveView) => void;
  onNavBack: () => void;
  onNavForward: () => void;
  onNavReload: () => void;
  onToggleTheme: () => void;
  onToggleSoundEffects: () => void;
  onToggleAnimations3d: () => void;
  onToggleEnterNewline: () => void;
  onOpenBridgeCalibrator: () => void;
  onUpdateVpnGuard: (patch: Partial<VpnGuardSettings>) => void;
  onRefreshVpn: (checkPublicIp?: boolean) => Promise<void>;
  onLaunchProton: () => Promise<void>;
  onApplyGlobalProxy: (proxyUrl: string) => Promise<{ ok: boolean; error?: string }>;
  onUpdateMobileSettings: (patch: Partial<MobileRemoteSettings>) => void;
  onRefreshMobileStatus: () => Promise<void>;
  onEnableTailscaleServe: () => Promise<{
    ok: boolean;
    url?: string;
    enableUrl?: string;
    error?: string;
  }>;
  onOpenExternalUrl: (url: string) => void;
}

export function TopBar({
  activeView,
  accounts,
  runtimeMap,
  settings,
  vpnStatus,
  vpnChecking,
  mobileStatus,
  sidebarCollapsed,
  onToggleSidebar,
  onSelectView,
  onNavBack,
  onNavForward,
  onNavReload,
  onToggleTheme,
  onToggleSoundEffects,
  onToggleAnimations3d,
  onToggleEnterNewline,
  onOpenBridgeCalibrator,
  onUpdateVpnGuard,
  onRefreshVpn,
  onLaunchProton,
  onApplyGlobalProxy,
  onUpdateMobileSettings,
  onRefreshMobileStatus,
  onEnableTailscaleServe,
  onOpenExternalUrl,
}: TopBarProps) {
  const activeAccount =
    activeView.kind === 'account'
      ? accounts.find((a) => a.id === activeView.accountId)
      : undefined;
  const activeRuntime = activeAccount ? runtimeMap[activeAccount.id] : undefined;

  const selectValue =
    activeView.kind === 'dashboard'
      ? 'dashboard'
      : activeView.kind === 'group'
        ? 'group'
        : activeView.kind === 'workspace'
          ? 'workspace'
          : `account:${activeView.accountId}`;

  return (
    <header
      className="h-13 shrink-0 px-3 flex items-center justify-between gap-2 border-b select-none studio-glass relative z-30"
      style={{
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={sidebarCollapsed ? 'Tampilkan Sidebar' : 'Sembunyikan Sidebar'}
          data-sfx="tab"
          className="h-8 w-8 rounded-full border flex items-center justify-center cursor-pointer btn-apple"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <Menu className="w-4 h-4" />
        </button>

        <div
          className="flex items-center gap-0.5 px-1 h-8 rounded-full border ml-0.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={onNavBack}
            disabled={!activeAccount || !activeRuntime?.canGoBack}
            title="Mundur di sesi akun"
            className="p-1.5 rounded-full transition-colors disabled:opacity-35 cursor-pointer disabled:cursor-default btn-apple"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onNavForward}
            disabled={!activeAccount || !activeRuntime?.canGoForward}
            title="Maju di sesi akun"
            className="p-1.5 rounded-full transition-colors disabled:opacity-35 cursor-pointer disabled:cursor-default btn-apple"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onNavReload}
            disabled={!activeAccount}
            title="Muat ulang sesi akun"
            className="p-1.5 rounded-full transition-colors disabled:opacity-35 cursor-pointer disabled:cursor-default btn-apple"
            style={{ color: 'var(--text-secondary)' }}
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>

        <select
          value={selectValue}
          onChange={(e) => {
            const val = e.target.value;
            if (val === 'dashboard') onSelectView({ kind: 'dashboard' });
            else if (val === 'group') onSelectView({ kind: 'group' });
            else if (val === 'workspace') onSelectView({ kind: 'workspace', tab: 'tugas' });
            else if (val.startsWith('account:')) {
              onSelectView({ kind: 'account', accountId: val.slice('account:'.length) });
            }
          }}
          className="ml-0.5 h-8 px-3 rounded-full text-xs font-semibold border outline-none cursor-pointer max-w-[205px] pill-studio"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <option value="group">Grup Semua Muse</option>
          <option value="workspace">Workspace Kru</option>
          <option value="dashboard">Dashboard Studio</option>
          {accounts.map((acc) => (
            <option key={acc.id} value={`account:${acc.id}`}>
              {acc.name} ({acc.role})
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => onSelectView({ kind: 'dashboard' })}
          data-sfx="tab"
          className="ml-0.5 h-8 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer pill-studio btn-apple"
          style={{
            backgroundColor:
              activeView.kind === 'dashboard' ? 'var(--bg-active-card)' : 'var(--bg-elevated)',
            borderColor:
              activeView.kind === 'dashboard' ? 'var(--border-active)' : 'var(--border-subtle)',
            color:
              activeView.kind === 'dashboard' ? 'var(--accent)' : 'var(--text-primary)',
          }}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Studio</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {/* Live MP3 Player Dynamic Pill + Expandable 3D Audio Deck */}
        <LiveMusicPlayer />

        {/* Proton VPN Shield & Kill-Switch Guard */}
        <VpnShieldControl
          vpnGuard={settings.vpnGuard}
          vpnStatus={vpnStatus}
          checking={vpnChecking}
          onUpdateVpnGuard={onUpdateVpnGuard}
          onRefreshVpn={onRefreshVpn}
          onLaunchProton={onLaunchProton}
          onApplyGlobalProxy={onApplyGlobalProxy}
        />

        {/* iPhone Mobile Companion Access */}
        <MobileAccessControl
          mobileSettings={settings.mobileRemote}
          mobileStatus={mobileStatus}
          onUpdateMobileSettings={onUpdateMobileSettings}
          onRefreshStatus={onRefreshMobileStatus}
          onEnableTailscaleServe={onEnableTailscaleServe}
          onOpenExternalUrl={onOpenExternalUrl}
        />

        <div
          className="hidden 2xl:flex items-center gap-1.5 h-8 px-2.5 rounded-full border text-xs font-semibold"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
          title="Tier / Identitas Workspace"
        >
          <Crown className="w-3.5 h-3.5 text-orange-400" />
          <span>{settings.badgeLabel}</span>
        </div>

        <div
          className="hidden xl:flex items-center gap-1.5 h-8 px-2.5 rounded-full border text-xs font-semibold"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <UserCheck className="w-3.5 h-3.5 text-violet-400" />
          <span>{settings.captainName}</span>
        </div>

        {/* 3D Motion Toggle */}
        <button
          type="button"
          onClick={onToggleAnimations3d}
          data-sfx={settings.animations3dEnabled ? 'toggleOff' : 'toggleOn'}
          title={settings.animations3dEnabled ? 'Animasi 3D Aktif' : 'Animasi 3D Mati'}
          className="h-8 px-2.5 rounded-full border text-[11px] font-bold flex items-center gap-1 cursor-pointer pill-studio btn-apple"
          style={{
            backgroundColor: settings.animations3dEnabled
              ? 'var(--accent-violet-soft)'
              : 'var(--bg-elevated)',
            borderColor: settings.animations3dEnabled
              ? 'rgba(139, 92, 246, 0.45)'
              : 'var(--border-subtle)',
            color: settings.animations3dEnabled
              ? 'var(--accent-violet)'
              : 'var(--text-muted)',
          }}
        >
          <Box className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">3D</span>
        </button>

        {/* Apple Sound Effects Toggle */}
        <button
          type="button"
          onClick={onToggleSoundEffects}
          data-sfx={settings.soundEffectsEnabled ? 'toggleOff' : 'toggleOn'}
          title={
            settings.soundEffectsEnabled
              ? 'Apple Sound FX Aktif (Klik untuk bisukan)'
              : 'Apple Sound FX Mati (Klik untuk aktifkan)'
          }
          className="h-8 px-2.5 rounded-full border text-[11px] font-bold flex items-center gap-1 cursor-pointer pill-studio btn-apple"
          style={{
            backgroundColor: settings.soundEffectsEnabled
              ? 'var(--accent-soft)'
              : 'var(--bg-elevated)',
            borderColor: settings.soundEffectsEnabled
              ? 'var(--border-active)'
              : 'var(--border-subtle)',
            color: settings.soundEffectsEnabled
              ? 'var(--accent)'
              : 'var(--text-muted)',
          }}
        >
          {settings.soundEffectsEnabled ? (
            <Volume2 className="w-3.5 h-3.5" />
          ) : (
            <VolumeX className="w-3.5 h-3.5" />
          )}
          <span className="hidden lg:inline">SFX</span>
        </button>

        <button
          type="button"
          onClick={onOpenBridgeCalibrator}
          title="Kalibrasi DOM Bridge Muse.ai"
          data-sfx="modalOpen"
          className="h-8 px-2.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer pill-studio btn-apple"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Bridge</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          data-sfx="tab"
          title={settings.theme === 'dark' ? 'Ubah ke Light Studio' : 'Ubah ke Dark Studio'}
          className="h-8 w-8 rounded-full border flex items-center justify-center cursor-pointer pill-studio btn-apple"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          {settings.theme === 'dark' ? (
            <Sun className="w-4 h-4 text-orange-400" />
          ) : (
            <Moon className="w-4 h-4 text-violet-600" />
          )}
        </button>

        <label
          className="h-8 px-2.5 rounded-full border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer pill-studio"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
          title="Jika dicentang, Enter membuat baris baru dan Ctrl+Enter mengirim pesan"
        >
          <input
            type="checkbox"
            checked={settings.enterNewline}
            onChange={onToggleEnterNewline}
            className="accent-orange-500 cursor-pointer"
          />
          <span className="hidden sm:inline">Enter = Baris Baru</span>
        </label>
      </div>
    </header>
  );
}
