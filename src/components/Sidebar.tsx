import { useState } from 'react';
import {
  Briefcase,
  ChevronDown,
  ChevronUp,
  MoreHorizontal,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  AccountRuntimeState,
  ActiveView,
  DispatchMode,
  KruSchedule,
  KruTask,
  MuseAccount,
} from '../types/app';
import { Tilt3DCard } from './Tilt3DCard';

interface SidebarProps {
  accounts: readonly MuseAccount[];
  runtimeMap: Record<string, AccountRuntimeState>;
  activeView: ActiveView;
  dispatchMode: DispatchMode;
  tasks: readonly KruTask[];
  schedules: readonly KruSchedule[];
  onSelectView: (view: ActiveView) => void;
  onToggleIncludeInGroup: (accountId: string) => void;
  onAddAccount: () => void;
  onEditAccount: (account: MuseAccount) => void;
  onReloadAccount: (accountId: string) => void;
  onToggleSleepAccount: (accountId: string) => void;
  onResetAccountSession: (accountId: string) => void;
  onOpenAccountDevTools: (accountId: string) => void;
  onDeleteAccount: (accountId: string) => void;
}

function formatStatusLabel(
  account: MuseAccount,
  runtime?: AccountRuntimeState
): { label: string; dotColor: string; pulse?: boolean } {
  if (!account.activeSession) {
    return { label: 'Tidur', dotColor: '#64748b' };
  }
  const st = runtime?.status ?? 'loading';
  if (st === 'online') return { label: 'Online', dotColor: '#10b981', pulse: true };
  if (st === 'busy') return { label: 'Mengetik...', dotColor: '#3b82f6', pulse: true };
  if (st === 'needs_login') return { label: 'Perlu Login', dotColor: '#f59e0b' };
  if (st === 'error') return { label: 'Gangguan', dotColor: '#ef4444' };
  if (st === 'offline') return { label: 'Offline', dotColor: '#64748b' };
  return { label: 'Memuat...', dotColor: '#f97316' };
}

export function Sidebar({
  accounts,
  runtimeMap,
  activeView,
  dispatchMode,
  tasks,
  schedules,
  onSelectView,
  onToggleIncludeInGroup,
  onAddAccount,
  onEditAccount,
  onReloadAccount,
  onToggleSleepAccount,
  onResetAccountSession,
  onOpenAccountDevTools,
  onDeleteAccount,
}: SidebarProps) {
  const [groupChecklistOpen, setGroupChecklistOpen] = useState(true);
  const [menuAccountId, setMenuAccountId] = useState<string | null>(null);

  const onlineCount = accounts.filter((acc) => {
    const st = runtimeMap[acc.id]?.status;
    return acc.activeSession && (st === 'online' || st === 'busy');
  }).length;
  const totalReplies = accounts.reduce((sum, acc) => sum + acc.replyCount, 0);
  const totalUnread = accounts.reduce((sum, acc) => sum + acc.unreadCount, 0);
  const groupMembers = accounts.filter((acc) => acc.includeInGroup);
  const activeTaskCount = tasks.filter((t) => t.status !== 'selesai').length;
  const enabledSchedulesCount = schedules.filter((s) => s.enabled).length;

  return (
    <aside
      className="w-[294px] shrink-0 h-full flex flex-col border-r select-none studio-glass relative z-20"
      style={{
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Brand + live summary */}
      <div
        className="px-3.5 py-3 border-b"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-2xl text-white flex items-center justify-center shadow-lg shrink-0 animate-float-3d"
              style={{
                background: 'linear-gradient(135deg, #f97316 0%, #ec4899 55%, #7c3aed 100%)',
                boxShadow: '0 10px 22px -6px rgba(249, 115, 22, 0.5)',
              }}
            >
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold tracking-tight leading-tight truncate">
                  Multi Muse
                </span>
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black tracking-wider bg-orange-500 text-white">
                  3D
                </span>
              </div>
              <div
                className="text-[11px] truncate"
                style={{ color: 'var(--text-secondary)' }}
              >
                Studio Orchestrator Kru
              </div>
            </div>
          </div>
        </div>
        <div
          className="mt-2.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-medium flex items-center justify-between"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <span>{accounts.length} akun</span>
          <span className="text-emerald-400 font-semibold">{onlineCount} online</span>
          <span>{totalReplies} balasan</span>
          {totalUnread > 0 && (
            <span className="text-orange-400 font-bold">{totalUnread} baru</span>
          )}
        </div>
      </div>

      {/* Group & Workspace 3D cards */}
      <div className="p-2.5 space-y-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <Tilt3DCard
          intensity={5.5}
          liftPx={4}
          swipeSfx
          className="rounded-2xl border p-2.5"
          style={{
            backgroundColor:
              activeView.kind === 'group' ? 'var(--bg-active-card)' : 'var(--bg-elevated)',
            borderColor:
              activeView.kind === 'group' ? 'var(--border-active)' : 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onSelectView({ kind: 'group' })}
              data-sfx="tab"
              className="flex items-center gap-2 min-w-0 text-left cursor-pointer flex-1"
            >
              <div
                className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                <Users className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold tracking-tight truncate">
                  Grup Semua Muse
                </div>
                <div
                  className="text-[11px]"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {groupMembers.length}/{accounts.length} akun ikut grup
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1"
                style={{
                  backgroundColor:
                    dispatchMode === 'live'
                      ? 'var(--badge-live-bg)'
                      : 'rgba(245, 158, 11, 0.16)',
                  color:
                    dispatchMode === 'live' ? 'var(--badge-live-text)' : '#f59e0b',
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                {dispatchMode === 'live' ? 'Live' : 'Simulasi'}
              </span>
              <button
                type="button"
                onClick={() => setGroupChecklistOpen((v) => !v)}
                data-sfx="tab"
                className="p-1 rounded-full hover:bg-white/10 cursor-pointer btn-apple"
                style={{ color: 'var(--text-secondary)' }}
                title="Tampilkan/sembunyikan anggota grup"
              >
                {groupChecklistOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {groupMembers.length > 0 && (
            <div className="mt-2 flex items-center gap-1 flex-wrap">
              {groupMembers.slice(0, 7).map((member) => (
                <span
                  key={member.id}
                  title={member.name}
                  className="w-5 h-5 rounded-full text-[10px] font-bold text-white flex items-center justify-center shadow-sm ring-1 ring-white/20"
                  style={{ backgroundColor: member.color }}
                >
                  {member.name.slice(0, 1).toUpperCase()}
                </span>
              ))}
              {groupMembers.length > 7 && (
                <span
                  className="px-1.5 h-5 rounded-full text-[10px] font-semibold flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  +{groupMembers.length - 7}
                </span>
              )}
            </div>
          )}

          {groupChecklistOpen && accounts.length > 0 && (
            <div
              className="mt-2 pt-2 border-t grid grid-cols-2 gap-x-2 gap-y-1 max-h-28 overflow-y-auto"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {accounts.map((acc) => (
                <label
                  key={acc.id}
                  className="flex items-center gap-1.5 text-[11px] cursor-pointer truncate hover:opacity-90"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <input
                    type="checkbox"
                    checked={acc.includeInGroup}
                    onChange={() => onToggleIncludeInGroup(acc.id)}
                    className="accent-orange-500 cursor-pointer shrink-0"
                  />
                  <span className="truncate">{acc.name}</span>
                </label>
              ))}
            </div>
          )}
        </Tilt3DCard>

        <Tilt3DCard
          intensity={5.5}
          liftPx={4}
          swipeSfx
          onClick={() => onSelectView({ kind: 'workspace', tab: 'tugas' })}
          dataSfx="tab"
          className="w-full rounded-2xl border p-2.5 text-left cursor-pointer"
          style={{
            backgroundColor:
              activeView.kind === 'workspace' ? 'var(--bg-active-card)' : 'var(--bg-elevated)',
            borderColor:
              activeView.kind === 'workspace' ? 'var(--border-active)' : 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-violet-soft)',
                color: 'var(--accent-violet)',
              }}
            >
              <Briefcase className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold tracking-tight truncate">
                Workspace Kru
              </div>
              <div
                className="text-[11px] truncate"
                style={{ color: 'var(--text-secondary)' }}
              >
                {activeTaskCount} tugas aktif · {enabledSchedulesCount || schedules.length}{' '}
                jadwal · Laporan
              </div>
            </div>
          </div>
        </Tilt3DCard>
      </div>

      {/* Account sessions list */}
      <div
        className="flex-1 overflow-y-auto p-2.5 space-y-1.5"
        data-sfx-swipe="true"
      >
        {accounts.length === 0 ? (
          <div
            className="text-center py-8 px-3 text-xs rounded-2xl border border-dashed"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            Belum ada akun Muse. Klik tombol di bawah untuk menambah akun baru.
          </div>
        ) : (
          accounts.map((account) => {
            const runtime = runtimeMap[account.id];
            const { label, dotColor, pulse } = formatStatusLabel(account, runtime);
            const isSelected =
              activeView.kind === 'account' && activeView.accountId === account.id;
            const menuOpen = menuAccountId === account.id;

            return (
              <div key={account.id} className="relative">
                <Tilt3DCard
                  intensity={5}
                  liftPx={3}
                  dataSfx="tab"
                  className="group rounded-2xl border px-2.5 py-2 flex items-center gap-2.5 cursor-pointer"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--bg-active-card)'
                      : 'var(--bg-elevated)',
                    borderColor: isSelected
                      ? 'var(--border-active)'
                      : 'var(--border-subtle)',
                  }}
                  onClick={() => {
                    setMenuAccountId(null);
                    onSelectView({ kind: 'account', accountId: account.id });
                  }}
                >
                  <div className="relative shrink-0">
                    <div
                      className="w-8 h-8 rounded-full text-xs font-bold text-white flex items-center justify-center shadow-sm ring-1 ring-white/20"
                      style={{ backgroundColor: account.color }}
                    >
                      {account.name.slice(0, 1).toUpperCase()}
                    </div>
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 ${
                        pulse ? 'animate-pulse' : ''
                      }`}
                      style={{
                        backgroundColor: dotColor,
                        borderColor: 'var(--bg-surface-solid)',
                      }}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold truncate">{account.name}</span>
                      <span
                        className="text-[10px] truncate"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        · {account.role}
                      </span>
                    </div>
                    <div
                      className="text-[11px] truncate"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {label} · {account.replyCount} balasan
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {account.unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-orange-500 text-white min-w-[18px] text-center shadow-sm">
                        {account.unreadCount}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuAccountId(menuOpen ? null : account.id);
                      }}
                      data-sfx="click"
                      className="p-1 rounded-full opacity-70 hover:opacity-100 hover:bg-white/10 cursor-pointer btn-apple"
                      style={{ color: 'var(--text-secondary)' }}
                      title="Opsi akun"
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </Tilt3DCard>

                {menuOpen && (
                  <div
                    className="absolute right-2 top-11 z-40 w-46 rounded-2xl border shadow-2xl py-1.5 text-xs studio-glass animate-modal-enter"
                    style={{
                      borderColor: 'var(--border-strong)',
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="w-full px-3 py-1.5 text-left hover:bg-white/10 cursor-pointer"
                      onClick={() => {
                        setMenuAccountId(null);
                        onEditAccount(account);
                      }}
                    >
                      Edit Profil & Jobdesk
                    </button>
                    <button
                      type="button"
                      className="w-full px-3 py-1.5 text-left hover:bg-white/10 cursor-pointer"
                      onClick={() => {
                        setMenuAccountId(null);
                        onReloadAccount(account.id);
                      }}
                    >
                      Muat Ulang Halaman
                    </button>
                    <button
                      type="button"
                      className="w-full px-3 py-1.5 text-left hover:bg-white/10 cursor-pointer"
                      onClick={() => {
                        setMenuAccountId(null);
                        onOpenAccountDevTools(account.id);
                      }}
                    >
                      Buka DevTools Akun
                    </button>
                    <button
                      type="button"
                      className="w-full px-3 py-1.5 text-left hover:bg-white/10 cursor-pointer"
                      onClick={() => {
                        setMenuAccountId(null);
                        onToggleSleepAccount(account.id);
                      }}
                    >
                      {account.activeSession ? 'Tidurkan Sesi (Hemat RAM)' : 'Bangunkan Sesi'}
                    </button>
                    <button
                      type="button"
                      className="w-full px-3 py-1.5 text-left text-amber-400 hover:bg-white/10 cursor-pointer"
                      onClick={() => {
                        setMenuAccountId(null);
                        onResetAccountSession(account.id);
                      }}
                    >
                      Reset Cookie / Logout
                    </button>
                    <div
                      className="my-1 border-t"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    />
                    <button
                      type="button"
                      className="w-full px-3 py-1.5 text-left text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      onClick={() => {
                        setMenuAccountId(null);
                        onDeleteAccount(account.id);
                      }}
                    >
                      Hapus Akun
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add account button */}
      <div
        className="p-2.5 border-t"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <button
          type="button"
          onClick={onAddAccount}
          data-sfx="primary"
          className="w-full h-9 rounded-full border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer pill-studio btn-apple"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <Plus className="w-4 h-4 text-orange-500" />
          <span>Tambah Akun Muse</span>
        </button>
      </div>
    </aside>
  );
}
