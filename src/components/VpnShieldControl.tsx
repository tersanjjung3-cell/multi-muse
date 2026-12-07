import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Globe,
  Laptop,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Split,
  X,
} from 'lucide-react';
import { soundEngine } from '../audio/sound-engine';
import type { VpnGuardSettings, VpnStatusSnapshot } from '../types/app';
import { Tilt3DCard } from './Tilt3DCard';

interface VpnShieldControlProps {
  vpnGuard: VpnGuardSettings;
  vpnStatus: VpnStatusSnapshot | null;
  checking: boolean;
  onUpdateVpnGuard: (patch: Partial<VpnGuardSettings>) => void;
  onRefreshVpn: (checkPublicIp?: boolean) => Promise<void>;
  onLaunchProton: () => Promise<void>;
  onApplyGlobalProxy: (proxyUrl: string) => Promise<{ ok: boolean; error?: string }>;
}

const FALLBACK_ELECTRON_PATH = 'node_modules/electron/dist/electron.exe';

export function VpnShieldControl({
  vpnGuard,
  vpnStatus,
  checking,
  onUpdateVpnGuard,
  onRefreshVpn,
  onLaunchProton,
  onApplyGlobalProxy,
}: VpnShieldControlProps) {
  const [expanded, setExpanded] = useState(false);
  const [proxyInput, setProxyInput] = useState(vpnGuard.globalProxyUrl);
  const [proxyFeedback, setProxyFeedback] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState(false);

  useEffect(() => {
    setProxyInput(vpnGuard.globalProxyUrl);
  }, [vpnGuard.globalProxyUrl]);

  const electronPath = vpnStatus?.electronExePath || FALLBACK_ELECTRON_PATH;
  const isProtected = Boolean(vpnStatus?.protected);
  const isBlocked = Boolean(vpnStatus?.killSwitchBlocking);
  const isMismatch = Boolean(vpnStatus?.countryMismatch);
  const splitStatus = vpnStatus?.splitTunnelStatus ?? 'unknown';

  const pillLabel = isBlocked
    ? isMismatch && isProtected
      ? `Bukan ${vpnGuard.requiredCountryCode}!`
      : 'VPN Putus!'
    : isProtected
      ? splitStatus === 'verified_app_only'
        ? `${vpnStatus?.countryCode || 'VPN'} · App Only`
        : vpnStatus?.countryCode
          ? `VPN · ${vpnStatus.countryCode}`
          : 'VPN Aktif'
      : `VPN ${vpnGuard.requiredCountryCode === 'ANY' ? '' : vpnGuard.requiredCountryCode} Off`.trim();

  const handleCopyElectronPath = async () => {
    try {
      await navigator.clipboard.writeText(electronPath);
      soundEngine.play('success');
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      soundEngine.play('error');
    }
  };

  const handleSaveProxy = async (e: React.FormEvent) => {
    e.preventDefault();
    setProxyFeedback(null);
    const res = await onApplyGlobalProxy(proxyInput.trim());
    if (res.ok) {
      soundEngine.play('success');
      setProxyFeedback(
        proxyInput.trim()
          ? 'Proxy global diterapkan ke semua akun tanpa override.'
          : 'Proxy global dinonaktifkan.'
      );
    } else {
      soundEngine.play('error');
      setProxyFeedback(res.error || 'Format proxy tidak valid.');
    }
  };

  const splitBanner = (() => {
    if (splitStatus === 'verified_app_only') {
      return {
        tone: 'emerald',
        text: 'Split Tunneling Aktif: Hanya Multi Muse yang lewat VPN, Windows Anda tetap koneksi normal.',
      };
    }
    if (splitStatus === 'all_windows_vpn') {
      return {
        tone: 'amber',
        text: 'Windows ikut kena VPN! Di Proton VPN buka Settings → Split Tunneling → Include only lalu masukkan electron.exe.',
      };
    }
    if (splitStatus === 'app_not_in_tunnel') {
      return {
        tone: 'rose',
        text: 'Proton VPN aktif, tapi Multi Muse belum masuk daftar Include only! Tambahkan electron.exe di Split Tunneling.',
      };
    }
    if (splitStatus === 'proxy_only') {
      return {
        tone: 'emerald',
        text: 'Multi Muse memakai Proxy Global khusus aplikasi; Windows tetap koneksi normal.',
      };
    }
    return {
      tone: 'slate',
      text: `Sambungkan Proton VPN ke server ${vpnGuard.requiredCountryCode === 'ANY' ? 'pilihan Anda' : 'United States (US)'} dengan Split Tunneling → Include only.`,
    };
  })();

  const bannerStyles: Record<string, { bg: string; border: string; text: string }> = {
    emerald: {
      bg: 'rgba(16, 185, 129, 0.14)',
      border: 'rgba(16, 185, 129, 0.35)',
      text: '#34d399',
    },
    amber: {
      bg: 'rgba(245, 158, 11, 0.14)',
      border: 'rgba(245, 158, 11, 0.38)',
      text: '#fbbf24',
    },
    rose: {
      bg: 'rgba(239, 68, 68, 0.15)',
      border: 'rgba(239, 68, 68, 0.4)',
      text: '#f87171',
    },
    slate: {
      bg: 'var(--accent-violet-soft)',
      border: 'rgba(139, 92, 246, 0.28)',
      text: 'var(--text-secondary)',
    },
  };
  const activeBannerStyle = bannerStyles[splitBanner.tone] ?? bannerStyles.slate!;

  return (
    <div className="relative">
      {/* Compact Dynamic Pill in TopBar */}
      <button
        type="button"
        onClick={() => {
          soundEngine.play(expanded ? 'modalClose' : 'modalOpen');
          setExpanded((v) => !v);
        }}
        data-no-sfx
        title="Status Proton VPN Khusus Multi Muse & Kill-Switch"
        className="h-8 px-2.5 rounded-full border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer pill-studio btn-apple"
        style={{
          backgroundColor: isBlocked
            ? 'rgba(239, 68, 68, 0.16)'
            : isProtected && !isMismatch
              ? 'var(--badge-live-bg)'
              : 'var(--bg-elevated)',
          borderColor: isBlocked
            ? 'rgba(239, 68, 68, 0.5)'
            : isProtected && !isMismatch
              ? 'rgba(16, 185, 129, 0.45)'
              : 'var(--border-subtle)',
          color: isBlocked
            ? '#f87171'
            : isProtected && !isMismatch
              ? 'var(--badge-live-text)'
              : 'var(--text-secondary)',
        }}
      >
        {isBlocked ? (
          <ShieldAlert className="w-3.5 h-3.5 animate-pulse" />
        ) : isProtected ? (
          <ShieldCheck className="w-3.5 h-3.5" />
        ) : (
          <ShieldOff className="w-3.5 h-3.5" />
        )}
        <span className="hidden md:inline">{pillLabel}</span>
        <ChevronDown
          className={`w-3 h-3 opacity-75 transition-transform duration-300 ${
            expanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Expandable 3D Proton VPN Studio Control Deck */}
      {expanded && (
        <div className="fixed right-4 top-14 z-50 w-[392px] max-h-[85vh] overflow-y-auto animate-modal-enter">
          <Tilt3DCard
            intensity={5.5}
            liftPx={7}
            swipeSfx
            className="rounded-[24px] p-4 border shadow-2xl studio-glass space-y-3"
            style={{
              backgroundColor: 'var(--bg-surface-solid)',
              borderColor: 'var(--border-strong)',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div
                  className="w-8 h-8 rounded-2xl flex items-center justify-center text-white shadow-md"
                  style={{
                    background: isBlocked
                      ? 'linear-gradient(135deg, #ef4444, #f97316)'
                      : isProtected
                        ? 'linear-gradient(135deg, #10b981, #059669)'
                        : 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                  }}
                >
                  {isBlocked ? (
                    <ShieldAlert className="w-4 h-4" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <div className="text-xs font-extrabold tracking-tight">
                    Proton VPN US · Khusus Multi Muse
                  </div>
                  <div
                    className="text-[10px] font-semibold"
                    style={{
                      color: isBlocked
                        ? '#f87171'
                        : isProtected
                          ? '#10b981'
                          : 'var(--text-secondary)',
                    }}
                  >
                    {isBlocked
                      ? isMismatch && isProtected
                        ? `Target Wajib ${vpnGuard.requiredCountryCode} (Sekarang ${vpnStatus?.countryCode ?? '?'})`
                        : 'Kill-Switch Menahan Koneksi Muse'
                      : splitStatus === 'verified_app_only'
                        ? 'Split Tunneling Aktif (Hanya Multi Muse)'
                        : isProtected
                          ? 'Terlindungi VPN'
                          : 'VPN Belum Tersambung'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.play('modalClose');
                  setExpanded(false);
                }}
                data-no-sfx
                className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer btn-apple"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Split-Tunnel Verification Banner */}
            <div
              className="rounded-xl px-3 py-2 text-[11px] leading-snug border flex items-start gap-2"
              style={{
                backgroundColor: activeBannerStyle.bg,
                borderColor: activeBannerStyle.border,
                color: activeBannerStyle.text,
              }}
            >
              <Split className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{splitBanner.text}</span>
            </div>

            {/* Dual Route Telemetry: Multi Muse vs Windows */}
            <div
              className="rounded-2xl border p-3 space-y-2 text-[11px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="flex items-center gap-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <Globe className="w-3 h-3 text-orange-400" />
                  <span>IP Multi Muse</span>
                </span>
                <span className="font-mono font-bold text-right truncate max-w-[225px]">
                  {vpnStatus?.publicIp
                    ? `${vpnStatus.countryCode ?? '?'} · ${vpnStatus.publicIp}`
                    : checking
                      ? 'Memeriksa...'
                      : 'Tidak diketahui'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span
                  className="flex items-center gap-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <Laptop className="w-3 h-3 text-sky-400" />
                  <span>IP Windows Biasa</span>
                </span>
                <span className="font-mono font-semibold text-right truncate max-w-[225px]">
                  {vpnStatus?.windowsIp
                    ? `${vpnStatus.windowsCountryCode ?? '?'} · ${vpnStatus.windowsIp}`
                    : '-'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span style={{ color: 'var(--text-secondary)' }}>ISP Multi Muse</span>
                <span className="font-semibold truncate max-w-[225px] text-right">
                  {vpnStatus?.isp || vpnStatus?.lookupError || '-'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span style={{ color: 'var(--text-secondary)' }}>Klien Proton</span>
                <span
                  className={`font-bold ${
                    vpnStatus?.protonRunning
                      ? 'text-emerald-500'
                      : vpnStatus?.protonInstalled
                        ? 'text-amber-500'
                        : 'text-rose-400'
                  }`}
                >
                  {vpnStatus?.protonRunning
                    ? 'Aktif Berjalan'
                    : vpnStatus?.protonInstalled
                      ? 'Terpasang (Belum Dibuka)'
                      : 'Belum Terpasang'}
                </span>
              </div>
            </div>

            {/* 1-Click Copy electron.exe Path for Proton Split Tunneling */}
            <div
              className="rounded-2xl border p-2.5 space-y-1.5 text-[10px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold" style={{ color: 'var(--text-secondary)' }}>
                  Path untuk Split Tunneling (Include only):
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyElectronPath()}
                  data-no-sfx
                  className="px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-400 font-bold flex items-center gap-1 cursor-pointer btn-apple"
                >
                  {copiedPath ? (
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
              <div
                className="font-mono break-all px-2 py-1 rounded-lg border select-all"
                style={{
                  backgroundColor: 'var(--bg-surface-solid)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {electronPath}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void onLaunchProton()}
                data-sfx="primary"
                className="flex-1 h-9 px-3 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer btn-apple shadow-md"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>
                  {vpnStatus?.protonInstalled
                    ? vpnStatus.protonRunning
                      ? 'Fokuskan Proton VPN'
                      : 'Buka Proton VPN'
                    : 'Unduh Proton VPN'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void onRefreshVpn(true)}
                disabled={checking}
                data-sfx="tab"
                className="h-9 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer pill-studio btn-apple disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                <span>Cek IP</span>
              </button>
            </div>

            {/* Guard & Target Country Controls */}
            <div
              className="rounded-2xl border p-3 space-y-2.5 text-xs"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold">Target Negara VPN</span>
                <select
                  value={vpnGuard.requiredCountryCode}
                  onChange={(e) =>
                    onUpdateVpnGuard({ requiredCountryCode: e.target.value })
                  }
                  className="h-7 px-2.5 rounded-full border text-[11px] font-bold outline-none cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface-solid)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="US">Wajib US (United States)</option>
                  <option value="ANY">Bebas (Semua Server VPN)</option>
                </select>
              </div>

              <label className="flex items-start justify-between gap-3 cursor-pointer pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <div>
                  <div className="font-bold flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-orange-400" />
                    <span>Kill-Switch (VPN Guard)</span>
                  </div>
                  <div
                    className="text-[11px] mt-0.5 leading-snug"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Tahan semua sesi <code>muse.ai</code> jika Multi Muse tidak memakai VPN{' '}
                    {vpnGuard.requiredCountryCode === 'ANY'
                      ? 'aktif'
                      : vpnGuard.requiredCountryCode}
                    .
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={vpnGuard.killSwitchEnabled}
                  onChange={(e) =>
                    onUpdateVpnGuard({ killSwitchEnabled: e.target.checked })
                  }
                  className="accent-orange-500 w-4 h-4 mt-0.5 cursor-pointer shrink-0"
                />
              </label>

              <label
                className="flex items-center justify-between gap-3 cursor-pointer pt-1 border-t"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <span className="text-[11px] font-semibold">
                  Auto-buka Proton VPN saat Multi Muse start
                </span>
                <input
                  type="checkbox"
                  checked={vpnGuard.autoLaunchProton}
                  onChange={(e) =>
                    onUpdateVpnGuard({ autoLaunchProton: e.target.checked })
                  }
                  className="accent-violet-600 w-4 h-4 cursor-pointer shrink-0"
                />
              </label>
            </div>

            {/* Optional Global Proxy Override */}
            <form onSubmit={(e) => void handleSaveProxy(e)} className="space-y-1.5 text-[11px]">
              <label className="font-bold block" style={{ color: 'var(--text-secondary)' }}>
                Alternatif Proxy Khusus Multi Muse (Opsional)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={proxyInput}
                  onChange={(e) => setProxyInput(e.target.value)}
                  placeholder="socks5://127.0.0.1:1080 atau kosongkan"
                  className="flex-1 h-8 px-2.5 rounded-xl border text-[11px] outline-none"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
                <button
                  type="submit"
                  data-sfx="primary"
                  className="h-8 px-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold cursor-pointer btn-apple"
                >
                  Pakai
                </button>
              </div>
              {proxyFeedback && (
                <div className="text-[10px] text-emerald-500 font-medium">
                  {proxyFeedback}
                </div>
              )}
            </form>
          </Tilt3DCard>
        </div>
      )}
    </div>
  );
}
