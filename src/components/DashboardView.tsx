import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  AccountRuntimeState,
  ActiveView,
  AppSettings,
  KruTask,
  MuseAccount,
} from '../types/app';
import { Tilt3DCard } from './Tilt3DCard';

interface DashboardViewProps {
  accounts: readonly MuseAccount[];
  runtimeMap: Record<string, AccountRuntimeState>;
  tasks: readonly KruTask[];
  settings: AppSettings;
  onSelectView: (view: ActiveView) => void;
  onAddAccount: () => void;
  onEditAccount: (account: MuseAccount) => void;
  onReloadAccount: (accountId: string) => void;
  onLoadSampleWorkspace: () => void;
  onOpenBridgeCalibrator: () => void;
}

export function DashboardView({
  accounts,
  runtimeMap,
  tasks,
  settings,
  onSelectView,
  onAddAccount,
  onEditAccount,
  onReloadAccount,
  onLoadSampleWorkspace,
  onOpenBridgeCalibrator,
}: DashboardViewProps) {
  const onlineCount = accounts.filter(
    (a) => a.activeSession && runtimeMap[a.id]?.status === 'online'
  ).length;
  const needsLoginCount = accounts.filter(
    (a) => a.activeSession && runtimeMap[a.id]?.status === 'needs_login'
  ).length;
  const totalReplies = accounts.reduce((sum, a) => sum + a.replyCount, 0);
  const waitingAccCount = tasks.filter((t) => t.status === 'tunggu_acc').length;
  const activeTaskCount = tasks.filter((t) => t.status !== 'selesai').length;

  const marqueeAccounts =
    accounts.length > 0 ? [...accounts, ...accounts] : [];

  return (
    <div className="h-full w-full overflow-y-auto p-5 md:p-7 studio-ambient-stage relative">
      {/* Subtle 3D Studio Perspective Grid Backdrop */}
      <div className="pointer-events-none fixed inset-0 studio-perspective-grid opacity-80" />

      <div className="relative max-w-6xl mx-auto space-y-6 animate-view-enter">
        {/* Prompt-Motion Inspired Split Studio Hero */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Studio Intro Card */}
          <Tilt3DCard
            intensity={4.5}
            liftPx={5}
            swipeSfx
            className="lg:col-span-5 rounded-[26px] border p-6 flex flex-col justify-between gap-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold tracking-tight"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
                <span>Multi Muse Studio · {settings.groupName}</span>
              </div>

              <h1 className="text-2xl md:text-3xl font-extrabold tracking-[-0.03em] mt-3 leading-tight">
                Orkestrasi Multi-Akun & Kru AI.
              </h1>
              <p
                className="text-xs md:text-[13px] mt-2 leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                Jalankan banyak sesi <code>muse.ai</code> secara terisolasi, gelar
                diskusi otonom hingga {settings.maxRounds} ronde, dan kelola Workspace
                Kru dalam satu studio interaktif.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onAddAccount}
                data-sfx="primary"
                className="h-9 px-4 rounded-full text-xs font-bold text-white bg-[#111111] hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 flex items-center gap-1.5 cursor-pointer btn-apple shadow-md"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Akun</span>
              </button>
              <button
                type="button"
                onClick={onOpenBridgeCalibrator}
                data-sfx="modalOpen"
                className="h-9 px-3.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer pill-studio btn-apple"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-orange-500" />
                <span>Kalibrasi Bridge</span>
              </button>
              {tasks.length === 0 && (
                <button
                  type="button"
                  onClick={onLoadSampleWorkspace}
                  data-sfx="success"
                  className="h-9 px-3.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer pill-studio btn-apple"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Isi Contoh Kru</span>
                </button>
              )}
            </div>
          </Tilt3DCard>

          {/* Right Vivid Prompt-Motion Orange Hero Card with Marquee Crew Wall */}
          <Tilt3DCard
            intensity={5.5}
            liftPx={7}
            swipeSfx
            className="lg:col-span-7 rounded-[26px] p-6 text-white relative overflow-hidden flex flex-col justify-between gap-4 min-h-[235px]"
            style={{
              background: 'linear-gradient(135deg, #f97316 0%, #ea580c 58%, #db2777 100%)',
              boxShadow: '0 24px 50px -16px rgba(249, 115, 22, 0.45)',
            }}
          >
            {/* Floating miniature crew marquee wall on right side */}
            {marqueeAccounts.length > 0 && (
              <div
                className="hidden sm:block pointer-events-none absolute right-4 top-0 bottom-0 w-52 overflow-hidden opacity-90"
                style={{
                  maskImage:
                    'linear-gradient(to bottom, transparent, #000 16%, #000 84%, transparent)',
                  WebkitMaskImage:
                    'linear-gradient(to bottom, transparent, #000 16%, #000 84%, transparent)',
                }}
              >
                <div className="grid grid-cols-2 gap-2 py-2 animate-marquee-y">
                  {marqueeAccounts.map((acc, idx) => (
                    <div
                      key={`${acc.id}-${idx}`}
                      className="rounded-xl bg-black/25 backdrop-blur-md border border-white/20 p-2.5 shadow-lg"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-5 h-5 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0"
                          style={{ backgroundColor: acc.color }}
                        >
                          {acc.name.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="text-[11px] font-bold truncate text-white">
                          {acc.name}
                        </span>
                      </div>
                      <div className="text-[9px] text-white/75 truncate mt-1">
                        {acc.role}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="relative max-w-sm z-10">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/20 border border-white/20 text-[10px] font-black tracking-widest uppercase">
                <span>▶ STUDIO LIVE</span>
              </div>
              <h2 className="text-2xl font-extrabold tracking-[-0.025em] mt-3 leading-tight">
                Grup Diskusi Otonom & Workspace Kru
              </h2>
              <p className="text-xs text-white/90 mt-2 leading-relaxed">
                Kirim 1 instruksi ke {accounts.filter((a) => a.includeInGroup).length} akun
                aktif, pantau Papan Kanban, dan aktifkan Auto-ACC saat Anda istirahat.
              </p>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onSelectView({ kind: 'group' })}
                data-sfx="primary"
                className="h-9 px-4 rounded-full bg-[#111111] hover:bg-neutral-900 text-white text-xs font-bold flex items-center gap-2 cursor-pointer btn-apple shadow-lg"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Masuk Grup Semua Muse</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onSelectView({ kind: 'workspace', tab: 'tugas' })}
                data-sfx="tab"
                className="h-9 px-4 rounded-full bg-white text-[#111111] hover:bg-orange-50 text-xs font-bold flex items-center gap-1.5 cursor-pointer btn-apple shadow-md"
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Workspace Kru →</span>
              </button>
            </div>
          </Tilt3DCard>
        </div>

        {/* Summary KPI 3D Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Tilt3DCard
            intensity={7}
            liftPx={6}
            swipeSfx
            className="rounded-2xl border p-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Total Akun Muse
            </div>
            <div className="text-3xl font-extrabold tracking-[-0.03em] mt-1">
              {accounts.length}
            </div>
            <div className="text-[11px] mt-1.5 font-medium text-emerald-500">
              {onlineCount} online · {needsLoginCount} perlu login
            </div>
          </Tilt3DCard>

          <Tilt3DCard
            intensity={7}
            liftPx={6}
            swipeSfx
            className="rounded-2xl border p-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Total Balasan Grup
            </div>
            <div className="text-3xl font-extrabold tracking-[-0.03em] mt-1">
              {totalReplies}
            </div>
            <div className="text-[11px] mt-1.5" style={{ color: 'var(--text-muted)' }}>
              Mode: {settings.dispatchMode === 'live' ? 'Live Webview' : 'Simulasi'}
            </div>
          </Tilt3DCard>

          <Tilt3DCard
            intensity={7}
            liftPx={6}
            swipeSfx
            className="rounded-2xl border p-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Tugas Aktif Kru
            </div>
            <div className="text-3xl font-extrabold tracking-[-0.03em] mt-1">
              {activeTaskCount}
            </div>
            <div className="text-[11px] mt-1.5 font-medium text-orange-500">
              {waitingAccCount} menunggu ACC
            </div>
          </Tilt3DCard>

          <Tilt3DCard
            intensity={7}
            liftPx={6}
            swipeSfx
            onClick={() => onSelectView({ kind: 'workspace', tab: 'isi_kru' })}
            dataSfx="tab"
            className="rounded-2xl border p-4 cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Auto-ACC Kru
            </div>
            <div className="text-xl font-extrabold tracking-tight mt-2 flex items-center gap-2">
              <CheckCircle2
                className={`w-5 h-5 ${
                  settings.autoAccSleepMode ? 'text-emerald-500' : 'text-slate-400'
                }`}
              />
              <span>{settings.autoAccSleepMode ? 'Aktif' : 'Manual'}</span>
            </div>
            <div className="text-[11px] mt-2" style={{ color: 'var(--text-muted)' }}>
              Klik untuk atur di Isi Kru
            </div>
          </Tilt3DCard>
        </div>

        {/* Account Studio Showcase Grid */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-extrabold tracking-tight">
              Galeri Sesi Akun Terisolasi
            </h2>
            <span
              className="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {accounts.length} Node Aktif
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {accounts.map((account) => {
              const runtime = runtimeMap[account.id];
              const status = !account.activeSession
                ? 'offline'
                : runtime?.status ?? 'loading';

              const badgeMap: Record<string, { label: string; cls: string }> = {
                online: {
                  label: 'Online & Siap',
                  cls: 'bg-emerald-500/15 text-emerald-500',
                },
                busy: {
                  label: 'Sedang Menjawab',
                  cls: 'bg-blue-500/15 text-blue-400',
                },
                needs_login: {
                  label: 'Perlu Login Muse',
                  cls: 'bg-amber-500/15 text-amber-500',
                },
                loading: {
                  label: 'Memuat Sesi...',
                  cls: 'bg-orange-500/15 text-orange-400',
                },
                error: {
                  label: 'Gagal Muat',
                  cls: 'bg-rose-500/15 text-rose-500',
                },
                offline: {
                  label: 'Sesi Tidur',
                  cls: 'bg-slate-500/15 text-slate-400',
                },
              };
              const badge = badgeMap[status] ?? {
                label: 'Memuat...',
                cls: 'bg-slate-500/15 text-slate-400',
              };

              return (
                <Tilt3DCard
                  key={account.id}
                  intensity={7.5}
                  liftPx={7}
                  swipeSfx
                  className="rounded-2xl border p-4 flex flex-col justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-10 h-10 rounded-2xl text-sm font-extrabold text-white flex items-center justify-center shrink-0 shadow-md ring-1 ring-white/20"
                          style={{ backgroundColor: account.color }}
                        >
                          {account.name.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold tracking-tight truncate">
                            {account.name}
                          </div>
                          <div
                            className="text-xs truncate"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {account.role}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <p
                      className="text-xs mt-3 line-clamp-2 min-h-[32px] leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {account.jobdesk || 'Belum ada deskripsi jobdesk.'}
                    </p>

                    <div
                      className="mt-2.5 text-[11px] flex items-center gap-2 flex-wrap"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)' }}>
                        persist:muse-{account.id}
                      </span>
                      {account.proxyUrl && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-medium">
                          Proxy aktif
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-2 pt-2.5 border-t"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onSelectView({ kind: 'account', accountId: account.id })
                      }
                      data-sfx="primary"
                      className="flex-1 h-8 rounded-full text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-400 hover:to-rose-400 cursor-pointer btn-apple shadow-sm"
                    >
                      Buka Sesi Muse
                    </button>
                    <button
                      type="button"
                      onClick={() => onReloadAccount(account.id)}
                      title="Muat ulang sesi"
                      data-sfx="tab"
                      className="h-8 w-8 rounded-full border flex items-center justify-center cursor-pointer pill-studio btn-apple"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditAccount(account)}
                      data-sfx="modalOpen"
                      className="h-8 px-3 rounded-full border text-xs font-semibold cursor-pointer pill-studio btn-apple"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      Edit
                    </button>
                  </div>
                </Tilt3DCard>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
