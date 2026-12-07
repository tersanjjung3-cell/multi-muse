import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  RefreshCw,
  Shield,
  Smartphone,
  Wifi,
  X,
} from 'lucide-react';
import { soundEngine } from '../audio/sound-engine';
import type { MobileRemoteSettings, MobileRemoteStatus } from '../types/app';
import { Tilt3DCard } from './Tilt3DCard';

interface MobileAccessControlProps {
  mobileSettings: MobileRemoteSettings;
  mobileStatus: MobileRemoteStatus | null;
  onUpdateMobileSettings: (patch: Partial<MobileRemoteSettings>) => void;
  onRefreshStatus: () => Promise<void>;
  onEnableTailscaleServe: () => Promise<{
    ok: boolean;
    url?: string;
    enableUrl?: string;
    error?: string;
  }>;
  onOpenExternalUrl: (url: string) => void;
}

export function MobileAccessControl({
  mobileSettings,
  mobileStatus,
  onUpdateMobileSettings,
  onRefreshStatus,
  onEnableTailscaleServe,
  onOpenExternalUrl,
}: MobileAccessControlProps) {
  const [expanded, setExpanded] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [serveMsg, setServeMsg] = useState<string | null>(null);
  const [serveEnableUrl, setServeEnableUrl] = useState<string | null>(null);
  const [enablingServe, setEnablingServe] = useState(false);

  const primaryUrl = mobileStatus?.endpoints[0]?.url ?? '';
  const activePin = mobileStatus?.pin || mobileSettings.pin || '------';

  useEffect(() => {
    if (!expanded || !primaryUrl) {
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(primaryUrl, {
      width: 170,
      margin: 1,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [expanded, primaryUrl]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      soundEngine.play('success');
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1600);
    } catch {
      soundEngine.play('error');
    }
  };

  const handleRegeneratePin = () => {
    const nextPin = String(Math.floor(100000 + Math.random() * 900000));
    soundEngine.play('primary');
    onUpdateMobileSettings({ pin: nextPin });
  };

  const handleActivateServe = async () => {
    setEnablingServe(true);
    setServeMsg(null);
    setServeEnableUrl(null);
    try {
      const res = await onEnableTailscaleServe();
      if (res.ok && res.url) {
        soundEngine.play('success');
        setServeMsg(`HTTPS aktif: ${res.url}`);
        await onRefreshStatus();
      } else {
        soundEngine.play('tab');
        setServeMsg(res.error || 'Perlu aktivasi Tailscale Serve sekali.');
        if (res.enableUrl) {
          setServeEnableUrl(res.enableUrl);
        }
      }
    } finally {
      setEnablingServe(false);
    }
  };

  const isRunning = Boolean(mobileSettings.enabled && mobileStatus?.running);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          soundEngine.play(expanded ? 'modalClose' : 'modalOpen');
          setExpanded((v) => !v);
        }}
        data-no-sfx
        title="Akses Multi Muse dari iPhone (Safari + Tailscale)"
        className="h-8 px-2.5 rounded-full border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer pill-studio btn-apple"
        style={{
          backgroundColor: isRunning ? 'var(--accent-violet-soft)' : 'var(--bg-elevated)',
          borderColor: isRunning ? 'rgba(139, 92, 246, 0.45)' : 'var(--border-subtle)',
          color: isRunning ? 'var(--accent-violet)' : 'var(--text-secondary)',
        }}
      >
        <Smartphone className="w-3.5 h-3.5" />
        <span className="hidden md:inline">iPhone</span>
        {isRunning && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
        <ChevronDown
          className={`w-3 h-3 opacity-75 transition-transform duration-300 ${
            expanded ? 'rotate-180' : ''
          }`}
        />
      </button>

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
                    background: 'linear-gradient(135deg, #8b5cf6, #ec4899 60%, #f97316)',
                  }}
                >
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-extrabold tracking-tight">
                    Akses iPhone (Mobile Companion)
                  </div>
                  <div
                    className="text-[10px] font-semibold"
                    style={{ color: isRunning ? '#10b981' : 'var(--text-secondary)' }}
                  >
                    {isRunning
                      ? `Aktif di port ${mobileStatus?.port ?? mobileSettings.port}`
                      : 'Nonaktif'}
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

            {/* Enable Toggle + Refresh */}
            <div
              className="rounded-2xl border p-3 flex items-center justify-between gap-3 text-xs"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <label className="flex items-center gap-2 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={mobileSettings.enabled}
                  onChange={(e) =>
                    onUpdateMobileSettings({ enabled: e.target.checked })
                  }
                  className="accent-violet-600 w-4 h-4 cursor-pointer"
                />
                <span>Aktifkan Server Remote iPhone</span>
              </label>
              <button
                type="button"
                onClick={() => void onRefreshStatus()}
                data-sfx="tab"
                className="h-7 px-2.5 rounded-full border text-[11px] font-semibold flex items-center gap-1 cursor-pointer btn-apple"
                style={{
                  backgroundColor: 'var(--bg-surface-solid)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <RefreshCw className="w-3 h-3" />
                <span>Refresh</span>
              </button>
            </div>

            {mobileStatus?.error && (
              <div className="rounded-xl px-3 py-2 text-[11px] bg-rose-500/15 border border-rose-500/35 text-rose-400">
                Server error: {mobileStatus.error}
              </div>
            )}

            {/* QR Code + PIN Card */}
            {isRunning && (
              <div
                className="rounded-2xl border p-3 flex items-center gap-3.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {qrDataUrl ? (
                  <div className="p-1.5 rounded-xl bg-white shrink-0 shadow-md">
                    <img
                      src={qrDataUrl}
                      alt="QR Code Multi Muse iPhone"
                      className="w-[104px] h-[104px] block"
                    />
                  </div>
                ) : (
                  <div className="w-[116px] h-[116px] rounded-xl bg-black/20 flex items-center justify-center text-[10px] text-slate-400 shrink-0">
                    Scan URL
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <div
                      className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <Shield className="w-3 h-3 text-orange-400" />
                      <span>PIN Akses iPhone</span>
                    </div>
                    <div className="text-xl font-black font-mono tracking-[0.2em] mt-0.5">
                      {activePin}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => void copyText('pin', activePin)}
                      data-no-sfx
                      className="h-7 px-2.5 rounded-full border text-[10px] font-bold flex items-center gap-1 cursor-pointer btn-apple"
                      style={{
                        backgroundColor: 'var(--bg-surface-solid)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      {copiedKey === 'pin' ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span>Disalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Salin PIN</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleRegeneratePin}
                      data-no-sfx
                      className="h-7 px-2.5 rounded-full border text-[10px] font-bold cursor-pointer btn-apple"
                      style={{
                        backgroundColor: 'var(--bg-surface-solid)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      Acak PIN
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Endpoints List */}
            {isRunning && mobileStatus && mobileStatus.endpoints.length > 0 && (
              <div className="space-y-1.5">
                <div
                  className="text-[11px] font-bold flex items-center gap-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <Wifi className="w-3.5 h-3.5 text-violet-400" />
                  <span>Link untuk dibuka di Safari iPhone:</span>
                </div>

                {mobileStatus.endpoints.map((ep) => (
                  <div
                    key={ep.url}
                    className="rounded-xl border p-2.5 flex items-center justify-between gap-2 text-[11px]"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="min-w-0">
                      <div
                        className="text-[10px] font-semibold"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {ep.label}
                      </div>
                      <div className="font-mono font-bold truncate select-all">
                        {ep.url}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText(ep.url, ep.url)}
                      data-no-sfx
                      className="h-7 px-2.5 rounded-full bg-orange-500/20 text-orange-400 font-bold flex items-center gap-1 shrink-0 cursor-pointer btn-apple"
                    >
                      {copiedKey === ep.url ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span>Disalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Tailscale Serve HTTPS helper */}
            {isRunning && !mobileStatus?.tailscaleServeActive && mobileStatus?.tailscaleIp && (
              <div
                className="rounded-2xl border p-3 space-y-2 text-[11px]"
                style={{
                  backgroundColor: 'var(--accent-violet-soft)',
                  borderColor: 'rgba(139, 92, 246, 0.3)',
                }}
              >
                <div className="font-bold">
                  Tips Anti-Firewall &amp; HTTPS via Tailscale Serve
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  Kalau link IP langsung terhalang Windows Firewall atau Proton Split
                  Tunneling, aktifkan <strong>Tailscale Serve (HTTPS)</strong> agar
                  iPhone mengakses lewat <code>https://{mobileStatus.tailscaleDns || '...ts.net'}</code>.
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={enablingServe}
                    onClick={() => void handleActivateServe()}
                    data-sfx="primary"
                    className="h-8 px-3 rounded-full bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold cursor-pointer btn-apple disabled:opacity-50"
                  >
                    {enablingServe ? 'Mengaktifkan...' : 'Aktifkan Tailscale HTTPS'}
                  </button>
                  {serveEnableUrl && (
                    <button
                      type="button"
                      onClick={() => onOpenExternalUrl(serveEnableUrl)}
                      data-sfx="tab"
                      className="h-8 px-3 rounded-full bg-white text-black text-[11px] font-bold flex items-center gap-1 cursor-pointer btn-apple"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Buka Aktivasi Tailscale</span>
                    </button>
                  )}
                </div>
                {serveMsg && (
                  <div className="text-[10px] font-semibold text-amber-300">{serveMsg}</div>
                )}
              </div>
            )}

            <div
              className="rounded-xl px-3 py-2 text-[10px] leading-relaxed border"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <strong>Cara pasang jadi App di iPhone:</strong> Nyalakan app{' '}
              <strong>Tailscale</strong> di iPhone → buka link di{' '}
              <strong>Safari</strong> → tekan tombol <strong>Share (kotak panah atas)</strong> →{' '}
              <strong>Add to Home Screen</strong>.
            </div>
          </Tilt3DCard>
        </div>
      )}
    </div>
  );
}
