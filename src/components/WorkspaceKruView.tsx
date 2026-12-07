import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FolderOpen,
  Inbox,
  LayoutList,
  Play,
  Plus,
  Search,
  Sparkles,
  SquareKanban,
  Trash2,
  UsersRound,
} from 'lucide-react';
import { soundEngine } from '../audio/sound-engine';
import {
  computeCrewReports,
  filterTasks,
  getAdjacentColumn,
  groupTasksByColumn,
  searchWorkspace,
} from '../core/kru-logic';
import type {
  ActiveView,
  AppSettings,
  GroupMessage,
  KruFileLink,
  KruInboxItem,
  KruSchedule,
  KruTask,
  MuseAccount,
  TaskColumnStatus,
  WorkspaceTab,
} from '../types/app';
import { Tilt3DCard } from './Tilt3DCard';

interface WorkspaceKruViewProps {
  activeTab: WorkspaceTab;
  accounts: readonly MuseAccount[];
  tasks: readonly KruTask[];
  inbox: readonly KruInboxItem[];
  files: readonly KruFileLink[];
  schedules: readonly KruSchedule[];
  messages: readonly GroupMessage[];
  settings: AppSettings;
  onChangeTab: (tab: WorkspaceTab) => void;
  onOpenNewTaskModal: (defaultStatus?: TaskColumnStatus) => void;
  onEditTask: (task: KruTask) => void;
  onMoveTask: (taskId: string, nextStatus: TaskColumnStatus) => void;
  onApproveTask: (taskId: string) => void;
  onRunAutoAcc: () => void;
  onResolveInboxItem: (inboxId: string) => void;
  onAddFileLink: (file: Omit<KruFileLink, 'id' | 'updatedAt'>) => void;
  onDeleteFileLink: (fileId: string) => void;
  onAddSchedule: (sched: Omit<KruSchedule, 'id'>) => void;
  onToggleSchedule: (schedId: string) => void;
  onDeleteSchedule: (schedId: string) => void;
  onRunScheduleNow: (sched: KruSchedule) => void;
  onUpdateAccount: (accountId: string, patch: Partial<MuseAccount>) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSelectView: (view: ActiveView) => void;
  onRequestCrewReport: () => void;
  onLoadSampleWorkspace: () => void;
  onOpenExternalUrl: (url: string) => void;
}

const COLUMNS: Array<{
  key: TaskColumnStatus;
  label: string;
  accent: string;
}> = [
  { key: 'todo', label: 'TO DO', accent: '#94a3b8' },
  { key: 'proses', label: 'PROSES', accent: '#7c3aed' },
  { key: 'tunggu_acc', label: 'TUNGGU ACC', accent: '#f59e0b' },
  { key: 'selesai', label: 'SELESAI', accent: '#10b981' },
];

const FOLDER_TAGS = ['IDE', 'NASKAH', 'VO_MASUK', 'RENDER_HD', 'SFX', 'FINAL'];

export function WorkspaceKruView({
  activeTab,
  accounts,
  tasks,
  inbox,
  files,
  schedules,
  messages,
  settings,
  onChangeTab,
  onOpenNewTaskModal,
  onEditTask,
  onMoveTask,
  onApproveTask,
  onRunAutoAcc,
  onResolveInboxItem,
  onAddFileLink,
  onDeleteFileLink,
  onAddSchedule,
  onToggleSchedule,
  onDeleteSchedule,
  onRunScheduleNow,
  onUpdateAccount,
  onUpdateSettings,
  onSelectView,
  onRequestCrewReport,
  onLoadSampleWorkspace,
  onOpenExternalUrl,
}: WorkspaceKruViewProps) {
  const [boardLayout, setBoardLayout] = useState<'board' | 'list'>('board');
  const [crewFilter, setCrewFilter] = useState('all');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Inline File form
  const [fileName, setFileName] = useState('');
  const [fileUrl, setFileUrl] = useState('https://drive.google.com');
  const [fileTag, setFileTag] = useState('FINAL');
  const [fileOwnerId, setFileOwnerId] = useState(accounts[0]?.id ?? '');
  const [fileNotes, setFileNotes] = useState('');

  // Inline Schedule form
  const [schedTitle, setSchedTitle] = useState('');
  const [schedAccountId, setSchedAccountId] = useState(accounts[0]?.id ?? '');
  const [schedIntervalMin, setSchedIntervalMin] = useState(5);
  const [schedPrompt, setSchedPrompt] = useState('');

  const unresolvedInboxCount = inbox.filter((i) => !i.resolved).length;
  const filteredTasks = filterTasks(tasks, crewFilter);
  const grouped = groupTasksByColumn(filteredTasks);
  const reports = computeCrewReports(accounts, tasks, messages);
  const searchResults = searchWorkspace(searchQuery, { tasks, messages, files });

  const findAccount = (id: string) => accounts.find((a) => a.id === id);

  const tabs: Array<{
    id: WorkspaceTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'tugas', label: 'Tugas', icon: <ClipboardList className="w-3.5 h-3.5" /> },
    {
      id: 'masuk',
      label: 'Masuk',
      icon: <Inbox className="w-3.5 h-3.5" />,
      badge: unresolvedInboxCount > 0 ? unresolvedInboxCount : undefined,
    },
    { id: 'file', label: 'File', icon: <FolderOpen className="w-3.5 h-3.5" /> },
    {
      id: 'kalender',
      label: 'Kalender',
      icon: <CalendarClock className="w-3.5 h-3.5" />,
    },
    { id: 'cari', label: 'Cari', icon: <Search className="w-3.5 h-3.5" /> },
    { id: 'laporan', label: 'Laporan', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'isi_kru', label: 'Isi Kru', icon: <UsersRound className="w-3.5 h-3.5" /> },
  ];

  const handleCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileName.trim() || !fileUrl.trim()) return;
    onAddFileLink({
      name: fileName.trim(),
      url: fileUrl.trim(),
      folderTag: fileTag,
      ownerId: fileOwnerId || accounts[0]?.id || '',
      notes: fileNotes.trim(),
    });
    setFileName('');
    setFileNotes('');
  };

  const handleCreateSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedTitle.trim() || !schedPrompt.trim()) return;
    const mins = Math.max(1, Number(schedIntervalMin) || 5);
    const intervalLabel =
      mins >= 1440
        ? `Setiap ${Math.round(mins / 1440)} hari`
        : mins >= 60
          ? `Setiap ${Math.round(mins / 60)} jam`
          : `Setiap ${mins} menit`;

    onAddSchedule({
      title: schedTitle.trim(),
      accountId: schedAccountId || accounts[0]?.id || '',
      prompt: schedPrompt.trim(),
      intervalLabel,
      intervalMinutes: mins,
      enabled: true,
      nextRunAt: Date.now() + mins * 60_000,
    });
    setSchedTitle('');
    setSchedPrompt('');
  };

  return (
    <div className="h-full w-full flex flex-col studio-ambient-stage animate-view-enter">
      {/* Top Sub-Navigation Bar */}
      <div
        className="shrink-0 px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 studio-glass"
        style={{
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-1.5 flex-wrap" data-sfx-swipe="true">
          {tabs.slice(0, 6).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                data-sfx="tab"
                className="h-8 px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer pill-studio btn-apple"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg-elevated)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  color: active ? '#ffffff' : 'var(--text-secondary)',
                }}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-500 text-white">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onChangeTab('isi_kru')}
          data-sfx="tab"
          className="h-8 px-3.5 rounded-full border text-xs font-bold flex items-center gap-1.5 cursor-pointer pill-studio btn-apple"
          style={{
            backgroundColor:
              activeTab === 'isi_kru' ? 'var(--accent)' : 'var(--bg-elevated)',
            borderColor:
              activeTab === 'isi_kru' ? 'var(--accent)' : 'var(--border-subtle)',
            color: activeTab === 'isi_kru' ? '#ffffff' : 'var(--text-primary)',
          }}
        >
          <UsersRound className="w-3.5 h-3.5" />
          <span>Isi Kru</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'tugas' && (
          <div className="h-full flex flex-col">
            {/* Kanban Toolbar */}
            <div className="shrink-0 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold mr-1">Papan Tugas Kru</h2>

                <div
                  className="inline-flex rounded-lg border p-0.5"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setBoardLayout('list')}
                    className="h-7 px-2.5 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer"
                    style={{
                      backgroundColor:
                        boardLayout === 'list' ? 'var(--accent)' : 'transparent',
                      color:
                        boardLayout === 'list' ? '#ffffff' : 'var(--text-secondary)',
                    }}
                  >
                    <LayoutList className="w-3.5 h-3.5" />
                    <span>List</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoardLayout('board')}
                    className="h-7 px-2.5 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer"
                    style={{
                      backgroundColor:
                        boardLayout === 'board' ? 'var(--accent)' : 'transparent',
                      color:
                        boardLayout === 'board' ? '#ffffff' : 'var(--text-secondary)',
                    }}
                  >
                    <SquareKanban className="w-3.5 h-3.5" />
                    <span>Board</span>
                  </button>
                </div>

                <select
                  value={crewFilter}
                  onChange={(e) => setCrewFilter(e.target.value)}
                  className="h-8 px-2.5 rounded-lg border text-xs font-medium outline-none cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="all">Semua Kru</option>
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.role})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                {tasks.length === 0 && (
                  <button
                    type="button"
                    onClick={onLoadSampleWorkspace}
                    className="h-8 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Muat Contoh Data</span>
                  </button>
                )}

                {grouped.tunggu_acc.length > 0 && (
                  <button
                    type="button"
                    onClick={onRunAutoAcc}
                    className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Auto-ACC ({grouped.tunggu_acc.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onOpenNewTaskModal('todo')}
                  data-sfx="primary"
                  className="h-8 px-4 rounded-full bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-400 hover:to-rose-400 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer btn-apple shadow-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tugas</span>
                </button>
              </div>
            </div>

            {boardLayout === 'board' ? (
              <div className="flex-1 overflow-x-auto px-4 pb-4">
                <div className="grid grid-cols-4 gap-3.5 min-w-[920px] h-full">
                  {COLUMNS.map((col) => {
                    const colTasks = grouped[col.key];
                    return (
                      <div
                        key={col.key}
                        data-sfx-dropzone="true"
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (draggedTaskId) {
                            soundEngine.play('success');
                            onMoveTask(draggedTaskId, col.key);
                            setDraggedTaskId(null);
                          }
                        }}
                        className="rounded-2xl border flex flex-col h-full overflow-hidden studio-glass"
                        style={{
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div
                          className="h-1 w-full shrink-0"
                          style={{ backgroundColor: col.accent }}
                        />
                        <div className="px-3 py-2.5 flex items-center justify-between border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                          <span className="text-xs font-extrabold tracking-wide">
                            {col.label} ({colTasks.length})
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenNewTaskModal(col.key)}
                            data-sfx="modalOpen"
                            className="p-1 rounded-full hover:bg-white/10 cursor-pointer btn-apple"
                            style={{ color: 'var(--text-secondary)' }}
                            title={`Tambah tugas di ${col.label}`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
                          {colTasks.length === 0 ? (
                            <div
                              className="text-xs text-center py-6"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              Kosong
                            </div>
                          ) : (
                            colTasks.map((task) => {
                              const assignee = findAccount(task.assigneeId);
                              const priorityColor =
                                task.priority === 'Urgent'
                                  ? 'text-rose-500'
                                  : task.priority === 'Tinggi'
                                    ? 'text-amber-500'
                                    : 'text-sky-500';

                              return (
                                <Tilt3DCard
                                  key={task.id}
                                  intensity={5.5}
                                  liftPx={4}
                                  swipeSfx
                                  draggable
                                  onDragStart={() => {
                                    soundEngine.play('tab');
                                    setDraggedTaskId(task.id);
                                  }}
                                  className="rounded-2xl border p-3 space-y-2 cursor-grab active:cursor-grabbing"
                                  style={{
                                    backgroundColor: 'var(--bg-elevated)',
                                    borderColor: 'var(--border-subtle)',
                                  }}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`text-[10px] font-semibold flex items-center gap-1 ${priorityColor}`}
                                    >
                                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                                      {task.priority}
                                    </span>
                                    {task.dueDate && (
                                      <span
                                        className="text-[10px]"
                                        style={{ color: 'var(--text-muted)' }}
                                      >
                                        {task.dueDate}
                                      </span>
                                    )}
                                  </div>

                                  <div className="text-xs font-bold leading-snug">
                                    {task.title}
                                  </div>

                                  {task.description && (
                                    <div
                                      className="text-[11px] line-clamp-2"
                                      style={{ color: 'var(--text-secondary)' }}
                                    >
                                      {task.description}
                                    </div>
                                  )}

                                  <div className="pt-1 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <span
                                        className="w-5 h-5 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0"
                                        style={{
                                          backgroundColor:
                                            assignee?.color ?? '#64748b',
                                        }}
                                      >
                                        {(assignee?.name ?? '?')
                                          .slice(0, 1)
                                          .toUpperCase()}
                                      </span>
                                      <span
                                        className="text-[11px] truncate"
                                        style={{ color: 'var(--text-secondary)' }}
                                      >
                                        {assignee?.name ?? 'Belum ditugaskan'}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0">
                                      {task.status === 'tunggu_acc' && (
                                        <button
                                          type="button"
                                          onClick={() => onApproveTask(task.id)}
                                          data-sfx="success"
                                          className="h-6 px-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer btn-apple"
                                        >
                                          ACC
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => onEditTask(task)}
                                        data-sfx="modalOpen"
                                        className="h-6 px-2.5 rounded-full border text-[10px] font-semibold cursor-pointer btn-apple"
                                        style={{
                                          backgroundColor: 'var(--bg-surface)',
                                          borderColor: 'var(--border-subtle)',
                                          color: 'var(--text-primary)',
                                        }}
                                      >
                                        Edit
                                      </button>
                                      {col.key !== 'todo' && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onMoveTask(
                                              task.id,
                                              getAdjacentColumn(col.key, 'prev')
                                            )
                                          }
                                          title="Mundur kolom"
                                          data-sfx="swipe"
                                          className="h-6 w-6 rounded-full border flex items-center justify-center cursor-pointer btn-apple"
                                          style={{
                                            backgroundColor: 'var(--bg-surface)',
                                            borderColor: 'var(--border-subtle)',
                                            color: 'var(--text-secondary)',
                                          }}
                                        >
                                          <ArrowLeft className="w-3 h-3" />
                                        </button>
                                      )}
                                      {col.key !== 'selesai' && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onMoveTask(
                                              task.id,
                                              getAdjacentColumn(col.key, 'next')
                                            )
                                          }
                                          title="Maju kolom"
                                          data-sfx="swipe"
                                          className="h-6 w-6 rounded-full flex items-center justify-center cursor-pointer btn-apple"
                                          style={{
                                            backgroundColor: 'var(--accent-soft)',
                                            color: 'var(--accent)',
                                          }}
                                        >
                                          <ArrowRight className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </Tilt3DCard>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto px-4 pb-4">
                <div
                  className="rounded-2xl border overflow-hidden"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr
                        className="border-b"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        <th className="py-2.5 px-3">Judul Tugas</th>
                        <th className="py-2.5 px-3">Kru</th>
                        <th className="py-2.5 px-3">Prioritas</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTasks.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-8 text-center"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            Belum ada tugas. Klik "+ Tugas" untuk membuat.
                          </td>
                        </tr>
                      ) : (
                        filteredTasks.map((task) => {
                          const assignee = findAccount(task.assigneeId);
                          return (
                            <tr
                              key={task.id}
                              className="border-b last:border-none"
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              <td className="py-2.5 px-3 font-semibold">{task.title}</td>
                              <td className="py-2.5 px-3">
                                {assignee?.name ?? 'Belum ditugaskan'}
                              </td>
                              <td className="py-2.5 px-3">{task.priority}</td>
                              <td className="py-2.5 px-3">
                                <select
                                  value={task.status}
                                  onChange={(e) =>
                                    onMoveTask(
                                      task.id,
                                      e.target.value as TaskColumnStatus
                                    )
                                  }
                                  className="h-7 px-2 rounded border text-xs outline-none"
                                  style={{
                                    backgroundColor: 'var(--bg-elevated)',
                                    borderColor: 'var(--border-subtle)',
                                    color: 'var(--text-primary)',
                                  }}
                                >
                                  {COLUMNS.map((c) => (
                                    <option key={c.key} value={c.key}>
                                      {c.label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-2.5 px-3 text-right space-x-1.5">
                                {task.status === 'tunggu_acc' && (
                                  <button
                                    type="button"
                                    onClick={() => onApproveTask(task.id)}
                                    className="px-2 py-1 rounded bg-emerald-600 text-white font-semibold cursor-pointer"
                                  >
                                    ACC
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onEditTask(task)}
                                  className="px-2 py-1 rounded border cursor-pointer"
                                  style={{ borderColor: 'var(--border-subtle)' }}
                                >
                                  Edit
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'masuk' && (
          <div className="h-full overflow-y-auto p-5 max-w-4xl mx-auto space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">
                Kotak Masuk & Persetujuan ({unresolvedInboxCount} belum selesai)
              </h2>
              {grouped.tunggu_acc.length > 0 && (
                <button
                  type="button"
                  onClick={onRunAutoAcc}
                  className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Auto-ACC Semua Kru Diizinkan
                </button>
              )}
            </div>

            {inbox.length === 0 && grouped.tunggu_acc.length === 0 ? (
              <div
                className="rounded-2xl border p-8 text-center text-xs"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                Tidak ada antrean persetujuan atau notifikasi masuk.
              </div>
            ) : (
              <>
                {inbox.map((item) => {
                  const acc = findAccount(item.accountId);
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border p-4 flex items-center justify-between gap-3"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        opacity: item.resolved ? 0.6 : 1,
                      }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold">{item.title}</span>
                          {acc && (
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-semibold text-white"
                              style={{ backgroundColor: acc.color }}
                            >
                              {acc.name}
                            </span>
                          )}
                          {item.resolved && (
                            <span className="text-[10px] text-emerald-500 font-semibold">
                              Selesai
                            </span>
                          )}
                        </div>
                        <p
                          className="text-xs mt-1"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {item.detail}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!item.resolved && item.taskId && (
                          <button
                            type="button"
                            onClick={() => onApproveTask(item.taskId!)}
                            className="h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>ACC</span>
                          </button>
                        )}
                        {!item.resolved && !item.taskId && (
                          <button
                            type="button"
                            onClick={() => onResolveInboxItem(item.id)}
                            className="h-8 px-3 rounded-lg bg-violet-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            Tandai Selesai
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}

        {activeTab === 'file' && (
          <div className="h-full overflow-y-auto p-5 max-w-5xl mx-auto space-y-4">
            <h2 className="text-base font-bold">Direktori File & Folder Drive Kru</h2>

            <form
              onSubmit={handleCreateFile}
              className="rounded-2xl border p-4 grid grid-cols-1 md:grid-cols-5 gap-2.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <input
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="Nama folder / aset..."
                className="h-9 px-3 rounded-lg border text-xs outline-none md:col-span-2"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <input
                type="url"
                value={fileUrl}
                onChange={(e) => setFileUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="h-9 px-3 rounded-lg border text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <select
                value={fileTag}
                onChange={(e) => setFileTag(e.target.value)}
                className="h-9 px-2.5 rounded-lg border text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {FOLDER_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="h-9 px-3 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold cursor-pointer"
              >
                + Tambah File
              </button>
              <select
                value={fileOwnerId}
                onChange={(e) => setFileOwnerId(e.target.value)}
                className="h-9 px-2.5 rounded-lg border text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    PJ: {acc.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={fileNotes}
                onChange={(e) => setFileNotes(e.target.value)}
                placeholder="Catatan folder (opsional)..."
                className="h-9 px-3 rounded-lg border text-xs outline-none md:col-span-4"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {files.map((file) => {
                const owner = findAccount(file.ownerId);
                return (
                  <div
                    key={file.id}
                    className="rounded-2xl border p-4 flex items-start justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent)',
                          }}
                        >
                          {file.folderTag}
                        </span>
                        <span className="text-xs font-bold truncate">{file.name}</span>
                      </div>
                      {file.notes && (
                        <p
                          className="text-xs mt-1.5"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {file.notes}
                        </p>
                      )}
                      <div
                        className="text-[11px] mt-2"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        PJ: {owner?.name ?? '-'} · {file.url}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenExternalUrl(file.url)}
                        className="h-8 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Buka</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFileLink(file.id)}
                        className="h-8 w-8 rounded-lg border flex items-center justify-center text-rose-500 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'kalender' && (
          <div className="h-full overflow-y-auto p-5 max-w-5xl mx-auto space-y-4">
            <div>
              <h2 className="text-base font-bold">Kalender & Tugas Terjadwal Kru</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Kirim prompt otomatis secara berkala ke akun Muse tertentu saat aplikasi aktif.
              </p>
            </div>

            <form
              onSubmit={handleCreateSchedule}
              className="rounded-2xl border p-4 grid grid-cols-1 md:grid-cols-4 gap-2.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <input
                type="text"
                value={schedTitle}
                onChange={(e) => setSchedTitle(e.target.value)}
                placeholder="Nama jadwal (mis. Cek Drive 5 menit)"
                className="h-9 px-3 rounded-lg border text-xs outline-none md:col-span-2"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <select
                value={schedAccountId}
                onChange={(e) => setSchedAccountId(e.target.value)}
                className="h-9 px-2.5 rounded-lg border text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.role})
                  </option>
                ))}
              </select>
              <select
                value={schedIntervalMin}
                onChange={(e) => setSchedIntervalMin(Number(e.target.value))}
                className="h-9 px-2.5 rounded-lg border text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value={5}>Setiap 5 menit</option>
                <option value={15}>Setiap 15 menit</option>
                <option value={30}>Setiap 30 menit</option>
                <option value={60}>Setiap 1 jam</option>
                <option value={1440}>Harian (24 jam)</option>
              </select>
              <input
                type="text"
                value={schedPrompt}
                onChange={(e) => setSchedPrompt(e.target.value)}
                placeholder="Isi perintah yang dikirim ke akun Muse..."
                className="h-9 px-3 rounded-lg border text-xs outline-none md:col-span-3"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="submit"
                className="h-9 px-3 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold cursor-pointer"
              >
                + Tambah Jadwal
              </button>
            </form>

            <div className="space-y-2.5">
              {schedules.map((sched) => {
                const acc = findAccount(sched.accountId);
                return (
                  <div
                    key={sched.id}
                    className="rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold">{sched.title}</span>
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-semibold text-white"
                          style={{ backgroundColor: acc?.color ?? '#64748b' }}
                        >
                          {acc?.name ?? 'Unknown'}
                        </span>
                        <span
                          className="text-[11px]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {sched.intervalLabel}
                        </span>
                      </div>
                      <p
                        className="text-xs mt-1"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {sched.prompt}
                      </p>
                      {sched.lastRunAt && (
                        <div
                          className="text-[10px] mt-1"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Terakhir jalan:{' '}
                          {new Date(sched.lastRunAt).toLocaleString('id-ID')}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sched.enabled}
                          onChange={() => onToggleSchedule(sched.id)}
                          className="accent-violet-600 cursor-pointer"
                        />
                        <span>{sched.enabled ? 'Aktif' : 'Jeda'}</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => onRunScheduleNow(sched)}
                        className="h-8 px-2.5 rounded-lg bg-violet-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        <span>Jalankan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSchedule(sched.id)}
                        className="h-8 w-8 rounded-lg border flex items-center justify-center text-rose-500 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'cari' && (
          <div className="h-full overflow-y-auto p-5 max-w-4xl mx-auto space-y-4">
            <h2 className="text-base font-bold">Pencarian Global Workspace</h2>
            <div className="relative">
              <Search
                className="w-4 h-4 absolute left-3 top-2.5"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari tugas kru, pesan grup, atau file Drive..."
                className="w-full h-10 pl-9 pr-4 rounded-xl border text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            {searchQuery.trim() && (
              <div className="space-y-4 text-xs">
                <div>
                  <h3 className="font-bold mb-2">
                    Tugas ({searchResults.tasks.length})
                  </h3>
                  <div className="space-y-1.5">
                    {searchResults.tasks.map((t) => (
                      <div
                        key={t.id}
                        onClick={() => onEditTask(t)}
                        className="rounded-xl border p-3 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="font-bold">{t.title}</div>
                        <div style={{ color: 'var(--text-secondary)' }}>
                          Status: {t.status} · {t.description}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-bold mb-2">
                    Pesan Grup ({searchResults.messages.length})
                  </h3>
                  <div className="space-y-1.5">
                    {searchResults.messages.map((m) => (
                      <div
                        key={m.id}
                        onClick={() => onSelectView({ kind: 'group' })}
                        className="rounded-xl border p-3 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="font-bold">{m.senderName}</div>
                        <div style={{ color: 'var(--text-secondary)' }}>
                          {m.content}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-bold mb-2">
                    File Drive ({searchResults.files.length})
                  </h3>
                  <div className="space-y-1.5">
                    {searchResults.files.map((f) => (
                      <div
                        key={f.id}
                        className="rounded-xl border p-3 flex items-center justify-between"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div>
                          <div className="font-bold">
                            [{f.folderTag}] {f.name}
                          </div>
                          <div style={{ color: 'var(--text-secondary)' }}>{f.url}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenExternalUrl(f.url)}
                          className="px-2.5 py-1 rounded border cursor-pointer"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          Buka
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'laporan' && (
          <div className="h-full overflow-y-auto p-5 max-w-5xl mx-auto space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">Laporan Produktivitas Kru</h2>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Ringkasan beban kerja & aktivitas balasan seluruh akun.
                </p>
              </div>
              <button
                type="button"
                onClick={onRequestCrewReport}
                className="h-9 px-3.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold cursor-pointer"
              >
                Minta Laporan Standup ke Semua Kru
              </button>
            </div>

            <div
              className="rounded-2xl border overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <table className="w-full text-left text-xs">
                <thead>
                  <tr
                    className="border-b"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <th className="py-2.5 px-3">Kru</th>
                    <th className="py-2.5 px-3">Peran</th>
                    <th className="py-2.5 px-3 text-center">TO DO</th>
                    <th className="py-2.5 px-3 text-center">PROSES</th>
                    <th className="py-2.5 px-3 text-center">TUNGGU ACC</th>
                    <th className="py-2.5 px-3 text-center">SELESAI</th>
                    <th className="py-2.5 px-3 text-center">Balasan Grup</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((row) => (
                    <tr
                      key={row.account.id}
                      className="border-b last:border-none"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <td className="py-2.5 px-3 font-bold flex items-center gap-2">
                        <span
                          className="w-5 h-5 rounded-full text-[10px] text-white flex items-center justify-center"
                          style={{ backgroundColor: row.account.color }}
                        >
                          {row.account.name.slice(0, 1).toUpperCase()}
                        </span>
                        <span>{row.account.name}</span>
                      </td>
                      <td className="py-2.5 px-3">{row.account.role}</td>
                      <td className="py-2.5 px-3 text-center">{row.todoCount}</td>
                      <td className="py-2.5 px-3 text-center">{row.inProgressCount}</td>
                      <td className="py-2.5 px-3 text-center text-amber-500 font-semibold">
                        {row.waitingAccCount}
                      </td>
                      <td className="py-2.5 px-3 text-center text-emerald-500 font-semibold">
                        {row.doneCount}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {row.groupMessageCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'isi_kru' && (
          <div className="h-full overflow-y-auto p-5 max-w-5xl mx-auto space-y-4">
            <div
              className="rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3"
              style={{
                backgroundColor: 'var(--bg-active-card)',
                borderColor: 'var(--border-active)',
              }}
            >
              <div>
                <div className="text-sm font-bold">
                  Mode Auto-ACC Kru (Saat {settings.captainName} Tidur)
                </div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  Jika diaktifkan, kru yang diberi izin boleh langsung menyetujui (ACC) tugas
                  yang sesuai standar sebelumnya tanpa menunggu input manual.
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoAccSleepMode}
                  onChange={(e) =>
                    onUpdateSettings({ autoAccSleepMode: e.target.checked })
                  }
                  className="accent-violet-600 w-4 h-4 cursor-pointer"
                />
                <span>{settings.autoAccSleepMode ? 'Aktif' : 'Nonaktif'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="rounded-2xl border p-4 space-y-2.5"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-7 h-7 rounded-full text-xs font-bold text-white flex items-center justify-center"
                        style={{ backgroundColor: acc.color }}
                      >
                        {acc.name.slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <div className="text-xs font-bold">{acc.name}</div>
                        <div
                          className="text-[11px]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {acc.role}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-[11px]">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={acc.includeInGroup}
                          onChange={(e) =>
                            onUpdateAccount(acc.id, {
                              includeInGroup: e.target.checked,
                            })
                          }
                          className="accent-violet-600"
                        />
                        <span>Ikut Grup</span>
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={acc.autoAccEnabled}
                          onChange={(e) =>
                            onUpdateAccount(acc.id, {
                              autoAccEnabled: e.target.checked,
                            })
                          }
                          className="accent-emerald-600"
                        />
                        <span>Auto-ACC</span>
                      </label>
                    </div>
                  </div>

                  <textarea
                    value={acc.jobdesk}
                    onChange={(e) =>
                      onUpdateAccount(acc.id, { jobdesk: e.target.value })
                    }
                    rows={2}
                    placeholder="Tulis jobdesk spesifik kru ini..."
                    className="w-full rounded-xl border p-2 text-xs outline-none resize-none"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
