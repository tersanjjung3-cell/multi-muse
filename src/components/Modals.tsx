import { useState } from 'react';
import { Bug, RotateCcw, ScanSearch, Trash2, X } from 'lucide-react';
import { AVATAR_PALETTE, DEFAULT_BRIDGE_SELECTORS } from '../core/sample-data';
import type {
  BridgeCalibrationSample,
  BridgeSelectors,
  KruTask,
  MuseAccount,
  TaskColumnStatus,
  TaskPriority,
} from '../types/app';

interface AccountModalProps {
  initial?: MuseAccount;
  onClose: () => void;
  onSave: (data: {
    name: string;
    role: string;
    color: string;
    url: string;
    jobdesk: string;
    proxyUrl: string;
    includeInGroup: boolean;
    autoAccEnabled: boolean;
  }) => void;
}

export function AccountModal({ initial, onClose, onSave }: AccountModalProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [role, setRole] = useState(initial?.role ?? 'Editor');
  const [color, setColor] = useState(initial?.color ?? AVATAR_PALETTE[0] ?? '#7c3aed');
  const [url, setUrl] = useState(initial?.url ?? 'https://muse.ai/');
  const [jobdesk, setJobdesk] = useState(initial?.jobdesk ?? '');
  const [proxyUrl, setProxyUrl] = useState(initial?.proxyUrl ?? '');
  const [includeInGroup, setIncludeInGroup] = useState(initial?.includeInGroup ?? true);
  const [autoAccEnabled, setAutoAccEnabled] = useState(initial?.autoAccEnabled ?? true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      role: role.trim() || 'Kru',
      color,
      url: url.trim() || 'https://muse.ai/',
      jobdesk: jobdesk.trim(),
      proxyUrl: proxyUrl.trim(),
      includeInGroup,
      autoAccEnabled,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4">
      <div
        className="w-full max-w-md rounded-[24px] border shadow-2xl overflow-hidden studio-glass animate-modal-enter"
        style={{
          borderColor: 'var(--border-strong)',
        }}
      >
        <div
          className="px-4 py-3 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <h3 className="text-sm font-bold">
            {initial ? `Edit Akun ${initial.name}` : 'Tambah Akun Muse Baru'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:opacity-80 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold mb-1">Nama Akun / Kru</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mis. MuseAlpha"
                className="w-full h-9 px-3 rounded-xl border outline-none"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Peran / Role</label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Mis. Editor FB Pro"
                className="w-full h-9 px-3 rounded-xl border outline-none"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1.5">Warna Avatar</label>
            <div className="flex items-center gap-2 flex-wrap">
              {AVATAR_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                    color === hex ? 'ring-2 ring-white scale-110' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">URL Muse</label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://muse.ai/"
              className="w-full h-9 px-3 rounded-xl border outline-none"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Jobdesk & Konteks Agen</label>
            <textarea
              rows={2}
              value={jobdesk}
              onChange={(e) => setJobdesk(e.target.value)}
              placeholder="Jelaskan tanggung jawab akun ini saat diskusi grup..."
              className="w-full p-2.5 rounded-xl border outline-none resize-none"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">
              Proxy Khusus Akun (Opsional)
            </label>
            <input
              type="text"
              value={proxyUrl}
              onChange={(e) => setProxyUrl(e.target.value)}
              placeholder="http://user:pass@ip:port atau socks5://ip:port"
              className="w-full h-9 px-3 rounded-xl border outline-none"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div className="flex items-center gap-4 pt-1">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeInGroup}
                onChange={(e) => setIncludeInGroup(e.target.checked)}
                className="accent-violet-600"
              />
              <span>Ikut Grup Semua Muse</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={autoAccEnabled}
                onChange={(e) => setAutoAccEnabled(e.target.checked)}
                className="accent-emerald-600"
              />
              <span>Izinkan Auto-ACC</span>
            </label>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3.5 rounded-xl border font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              Batal
            </button>
            <button
              type="submit"
              className="h-9 px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-semibold cursor-pointer"
            >
              Simpan Akun
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface TaskModalProps {
  initial?: KruTask;
  defaultStatus?: TaskColumnStatus;
  accounts: readonly MuseAccount[];
  onClose: () => void;
  onSave: (data: {
    title: string;
    description: string;
    status: TaskColumnStatus;
    priority: TaskPriority;
    assigneeId: string;
    dueDate: string;
  }) => void;
  onDelete?: (taskId: string) => void;
}

export function TaskModal({
  initial,
  defaultStatus = 'todo',
  accounts,
  onClose,
  onSave,
  onDelete,
}: TaskModalProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [status, setStatus] = useState<TaskColumnStatus>(
    initial?.status ?? defaultStatus
  );
  const [priority, setPriority] = useState<TaskPriority>(initial?.priority ?? 'Normal');
  const [assigneeId, setAssigneeId] = useState(
    initial?.assigneeId ?? accounts[0]?.id ?? ''
  );
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
      assigneeId,
      dueDate: dueDate.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4">
      <div
        className="w-full max-w-md rounded-[24px] border shadow-2xl overflow-hidden studio-glass animate-modal-enter"
        style={{
          borderColor: 'var(--border-strong)',
        }}
      >
        <div
          className="px-4 py-3 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <h3 className="text-sm font-bold">
            {initial ? 'Edit Tugas Kru' : 'Tambah Tugas Baru'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:opacity-80 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Judul Tugas</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mis. QC EP07 Drama AI"
              className="w-full h-9 px-3 rounded-xl border outline-none"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Deskripsi</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Catatan atau kriteria selesai..."
              className="w-full p-2.5 rounded-xl border outline-none resize-none"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold mb-1">Kolom Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskColumnStatus)}
                className="w-full h-9 px-2.5 rounded-xl border outline-none"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="todo">TO DO</option>
                <option value="proses">PROSES</option>
                <option value="tunggu_acc">TUNGGU ACC</option>
                <option value="selesai">SELESAI</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Prioritas</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full h-9 px-2.5 rounded-xl border outline-none"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="Normal">Normal</option>
                <option value="Tinggi">Tinggi</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold mb-1">Penanggung Jawab</label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl border outline-none"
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
            </div>
            <div>
              <label className="block font-semibold mb-1">Target Tanggal</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl border outline-none"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between gap-2">
            {initial && onDelete ? (
              <button
                type="button"
                onClick={() => onDelete(initial.id)}
                className="h-9 px-3 rounded-xl text-rose-500 border border-rose-500/30 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-3.5 rounded-xl border font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-semibold cursor-pointer"
              >
                Simpan Tugas
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

interface BridgeCalibratorModalProps {
  accounts: readonly MuseAccount[];
  selectors: BridgeSelectors;
  onClose: () => void;
  onSave: (selectors: BridgeSelectors) => void;
  onScanAccountDom: (accountId: string) => Promise<BridgeCalibrationSample | null>;
  onOpenDevTools: (accountId: string) => void;
}

export function BridgeCalibratorModal({
  accounts,
  selectors,
  onClose,
  onSave,
  onScanAccountDom,
  onOpenDevTools,
}: BridgeCalibratorModalProps) {
  const [form, setForm] = useState<BridgeSelectors>({ ...selectors });
  const [selectedAccountId, setSelectedAccountId] = useState(accounts[0]?.id ?? '');
  const [scanResult, setScanResult] = useState<BridgeCalibrationSample | null>(null);
  const [scanning, setScanning] = useState(false);

  const handleScan = async () => {
    if (!selectedAccountId) return;
    setScanning(true);
    try {
      const sample = await onScanAccountDom(selectedAccountId);
      setScanResult(sample);
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-4">
      <div
        className="w-full max-w-2xl rounded-[24px] border shadow-2xl overflow-hidden max-h-[90vh] flex flex-col studio-glass animate-modal-enter"
        style={{
          borderColor: 'var(--border-strong)',
        }}
      >
        <div
          className="px-4 py-3 border-b flex items-center justify-between shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h3 className="text-sm font-bold">Kalibrasi DOM Bridge Muse.ai</h3>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Sesuaikan selektor CSS jika UI web muse.ai berubah di masa mendatang.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:opacity-80 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {/* Live DOM Scanner */}
          <div
            className="rounded-xl border p-3 space-y-2.5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className="h-8 px-2.5 rounded-lg border outline-none flex-1"
                style={{
                  backgroundColor: 'var(--bg-surface)',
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
              <button
                type="button"
                onClick={() => void handleScan()}
                disabled={scanning || !selectedAccountId}
                className="h-8 px-3 rounded-lg bg-violet-600 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <ScanSearch className="w-3.5 h-3.5" />
                <span>{scanning ? 'Memindai...' : 'Scan DOM Akun'}</span>
              </button>
              <button
                type="button"
                onClick={() => selectedAccountId && onOpenDevTools(selectedAccountId)}
                disabled={!selectedAccountId}
                className="h-8 px-3 rounded-lg border font-semibold flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <Bug className="w-3.5 h-3.5" />
                <span>DevTools</span>
              </button>
            </div>

            {scanResult && (
              <div className="space-y-1.5 text-[11px] pt-1">
                <div>
                  <strong>URL:</strong> {scanResult.url}{' '}
                  {scanResult.needsLogin ? '(Masih di layar login)' : '(Terautentikasi)'}
                </div>
                <div>
                  <strong>Input terdeteksi:</strong>{' '}
                  {scanResult.inputsFound.join(', ') || '-'}
                </div>
                <div>
                  <strong>Tombol terdeteksi:</strong>{' '}
                  {scanResult.sendButtonsFound.join(', ') || '-'}
                </div>
                <div>
                  <strong>Elemen pesan terdeteksi:</strong>{' '}
                  {scanResult.messageCandidatesFound.join(', ') || '-'}
                </div>
              </div>
            )}
          </div>

          {/* Selector Form */}
          <div className="space-y-2.5">
            <div>
              <label className="block font-semibold mb-1">
                Selektor Input Chat (dipisah koma)
              </label>
              <textarea
                rows={2}
                value={form.inputSelector}
                onChange={(e) =>
                  setForm((f) => ({ ...f, inputSelector: e.target.value }))
                }
                className="w-full p-2 rounded-xl border font-mono text-[11px] outline-none"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Selektor Tombol Kirim</label>
              <input
                type="text"
                value={form.sendButtonSelector}
                onChange={(e) =>
                  setForm((f) => ({ ...f, sendButtonSelector: e.target.value }))
                }
                className="w-full h-9 px-3 rounded-xl border font-mono text-[11px] outline-none"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">
                Selektor Balasan Asisten
              </label>
              <input
                type="text"
                value={form.assistantMessageSelector}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    assistantMessageSelector: e.target.value,
                  }))
                }
                className="w-full h-9 px-3 rounded-xl border font-mono text-[11px] outline-none"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold mb-1">
                  Timeout Balasan (ms)
                </label>
                <input
                  type="number"
                  min={15000}
                  step={5000}
                  value={form.replyTimeoutMs}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      replyTimeoutMs: Number(e.target.value) || 90000,
                    }))
                  }
                  className="w-full h-9 px-3 rounded-xl border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  Jeda Stabil Streaming (ms)
                </label>
                <input
                  type="number"
                  min={800}
                  step={200}
                  value={form.settleMs}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      settleMs: Number(e.target.value) || 1800,
                    }))
                  }
                  className="w-full h-9 px-3 rounded-xl border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <div
          className="px-4 py-3 border-t flex items-center justify-between shrink-0 text-xs"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => setForm({ ...DEFAULT_BRIDGE_SELECTORS })}
            className="h-9 px-3 rounded-xl border font-semibold flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3.5 rounded-xl border font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => onSave(form)}
              className="h-9 px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-semibold cursor-pointer"
            >
              Simpan Bridge
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
