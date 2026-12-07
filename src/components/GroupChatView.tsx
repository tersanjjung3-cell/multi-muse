import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  ListPlus,
  Loader2,
  Send,
  Square,
  Trash2,
  Users,
} from 'lucide-react';
import { soundEngine } from '../audio/sound-engine';
import type {
  ActiveView,
  AppSettings,
  DispatchMode,
  GroupMessage,
  MuseAccount,
} from '../types/app';
import { Tilt3DCard } from './Tilt3DCard';

interface GroupChatViewProps {
  accounts: readonly MuseAccount[];
  messages: readonly GroupMessage[];
  settings: AppSettings;
  isRunning: boolean;
  progressText: string | null;
  onSendMessage: (promptText: string) => void;
  onStopDiscussion: () => void;
  onClearMessages: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onCreateTaskFromMessage: (msg: GroupMessage) => void;
  onSelectView: (view: ActiveView) => void;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function GroupChatView({
  accounts,
  messages,
  settings,
  isRunning,
  progressText,
  onSendMessage,
  onStopDiscussion,
  onClearMessages,
  onUpdateSettings,
  onCreateTaskFromMessage,
  onSelectView,
}: GroupChatViewProps) {
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingGroupName, setEditingGroupName] = useState(false);
  const [groupNameInput, setGroupNameInput] = useState(settings.groupName);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const activeGroupAccounts = accounts.filter((a) => a.includeInGroup);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, progressText]);

  useEffect(() => {
    setGroupNameInput(settings.groupName);
  }, [settings.groupName]);

  const handleSubmit = () => {
    const trimmed = draft.trim();
    if (!trimmed || isRunning) return;
    soundEngine.play('send');
    setDraft('');
    onSendMessage(trimmed);
  };

  const appendMention = (mention: string) => {
    soundEngine.play('tab');
    setDraft((prev) => {
      const prefix = prev && !prev.endsWith(' ') && !prev.endsWith('\n') ? `${prev} ` : prev;
      return `${prefix}${mention} `;
    });
  };

  const copyMessage = async (msg: GroupMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      soundEngine.play('success');
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId((cur) => (cur === msg.id ? null : cur)), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const quickPrompts = [
    `oke, nama group ini adalah "${settings.groupName}" dan kalian adalah kru nya. cek kru ${settings.groupName.toLowerCase()} ini`,
    'Laporkan progres tugas masing-masing saat ini dan cek apakah ada folder atau akses yang bermasalah.',
    'Sekarang udah ada Workspace Kru, koordinasikan item yang menunggu ACC dan siapkan langkah berikutnya.',
  ];

  return (
    <div className="h-full w-full flex flex-col studio-ambient-stage animate-view-enter">
      {/* Group Header */}
      <div
        className="shrink-0 px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 studio-glass"
        style={{
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-2xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            <Users className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-extrabold tracking-tight">
                Grup Semua Muse ({activeGroupAccounts.length} akun aktif)
              </span>
              {editingGroupName ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const cleaned = groupNameInput.trim() || 'Studio Muse';
                    onUpdateSettings({ groupName: cleaned });
                    setEditingGroupName(false);
                  }}
                  className="inline-flex items-center gap-1"
                >
                  <input
                    type="text"
                    value={groupNameInput}
                    onChange={(e) => setGroupNameInput(e.target.value)}
                    onBlur={() => {
                      const cleaned = groupNameInput.trim() || 'Studio Muse';
                      onUpdateSettings({ groupName: cleaned });
                      setEditingGroupName(false);
                    }}
                    autoFocus
                    className="h-6 px-2.5 rounded-full border text-xs outline-none w-32"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-active)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingGroupName(true)}
                  title="Klik untuk ubah nama grup"
                  data-sfx="tab"
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer pill-studio btn-apple"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--border-active)',
                    color: 'var(--accent)',
                  }}
                >
                  {settings.groupName}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <label
            className="h-8 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer pill-studio"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <input
              type="checkbox"
              checked={settings.discussionMode}
              onChange={(e) =>
                onUpdateSettings({ discussionMode: e.target.checked })
              }
              className="accent-orange-500 cursor-pointer"
            />
            <span>Mode Diskusi</span>
          </label>

          {settings.discussionMode && (
            <select
              value={settings.maxRounds}
              onChange={(e) =>
                onUpdateSettings({ maxRounds: Number(e.target.value) })
              }
              className="h-8 px-3 rounded-full border text-xs font-semibold outline-none cursor-pointer pill-studio"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {[1, 2, 3, 4, 5].map((r) => (
                <option key={r} value={r}>
                  Maks {r} Ronde
                </option>
              ))}
            </select>
          )}

          <select
            value={settings.dispatchMode}
            onChange={(e) =>
              onUpdateSettings({ dispatchMode: e.target.value as DispatchMode })
            }
            title="Live memakai webview muse.ai yang sudah login; Simulasi untuk uji coba offline"
            className="h-8 px-3 rounded-full border text-xs font-bold outline-none cursor-pointer pill-studio"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color:
                settings.dispatchMode === 'live' ? '#10b981' : '#f59e0b',
            }}
          >
            <option value="live">Live Muse.ai Webview</option>
            <option value="simulation">Mode Simulasi Offline</option>
          </select>

          <button
            type="button"
            onClick={onClearMessages}
            disabled={messages.length === 0 || isRunning}
            className="h-8 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-default pill-studio btn-apple"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Bersihkan</span>
          </button>
        </div>
      </div>

      {/* Live Round Banner */}
      {isRunning && (
        <div className="shrink-0 px-4 py-2 bg-orange-500/15 border-b border-orange-500/35 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-orange-400 font-semibold">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{progressText || 'Menjalankan giliran diskusi kru...'}</span>
          </div>
          <button
            type="button"
            onClick={onStopDiscussion}
            data-sfx="error"
            className="px-3 py-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center gap-1 cursor-pointer btn-apple"
          >
            <Square className="w-3 h-3 fill-current" />
            <span>Stop</span>
          </button>
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3" data-sfx-swipe="true">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center max-w-xl mx-auto text-center gap-4">
            <Tilt3DCard
              intensity={10}
              liftPx={8}
              className="w-14 h-14 rounded-3xl flex items-center justify-center text-white shadow-xl animate-float-3d"
              style={{
                background: 'linear-gradient(135deg, #f97316 0%, #ec4899 55%, #7c3aed 100%)',
              }}
            >
              <Users className="w-7 h-7" />
            </Tilt3DCard>
            <div>
              <h2 className="text-lg font-extrabold tracking-tight">
                Ruang Diskusi Grup "{settings.groupName}"
              </h2>
              <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Kirim satu perintah ke seluruh akun Muse yang dicentang. Dalam{' '}
                <strong>Mode Diskusi</strong>, para agen akan saling membaca dan
                merespons secara berurutan hingga {settings.maxRounds} ronde.
              </p>
            </div>
            <div className="w-full space-y-2.5">
              {quickPrompts.map((qp) => (
                <Tilt3DCard
                  key={qp}
                  intensity={4.5}
                  liftPx={4}
                  swipeSfx
                  onClick={() => {
                    soundEngine.play('tab');
                    setDraft(qp);
                  }}
                  className="w-full text-left px-4 py-3 rounded-2xl border text-xs cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  "{qp}"
                </Tilt3DCard>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.senderType === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div
                    className="max-w-[78%] rounded-2xl rounded-tr-sm px-4 py-2.5 text-white shadow-lg"
                    style={{
                      background: 'linear-gradient(135deg, #f97316 0%, #ea580c 55%, #db2777 100%)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-3 text-[11px] opacity-85 mb-1">
                      <span className="font-bold">{msg.senderName}</span>
                      <span>{formatTime(msg.timestamp)}</span>
                    </div>
                    <div className="text-xs whitespace-pre-wrap leading-relaxed">
                      {msg.content}
                    </div>
                  </div>
                </div>
              );
            }

            if (msg.senderType === 'system') {
              return (
                <div key={msg.id} className="flex justify-center">
                  <div
                    className="max-w-[88%] px-3.5 py-2 rounded-full border text-[11px]"
                    style={{
                      backgroundColor: 'rgba(245, 158, 11, 0.1)',
                      borderColor: 'rgba(245, 158, 11, 0.35)',
                      color: '#f59e0b',
                    }}
                  >
                    <strong>{msg.senderName}:</strong> {msg.content}
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex items-start gap-2.5 group">
                <div
                  className="w-8 h-8 rounded-2xl text-xs font-extrabold text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm ring-1 ring-white/20"
                  style={{ backgroundColor: msg.senderColor || '#f97316' }}
                >
                  {msg.senderName.slice(0, 1).toUpperCase()}
                </div>
                <Tilt3DCard
                  intensity={3.5}
                  liftPx={3}
                  className="max-w-[82%] rounded-2xl rounded-tl-sm border px-4 py-3"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center flex-wrap gap-2 mb-1.5">
                    <span className="text-xs font-extrabold tracking-tight">{msg.senderName}</span>
                    {msg.senderRole && (
                      <span
                        className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {msg.senderRole}
                      </span>
                    )}
                    {msg.round && (
                      <span
                        className="text-[10px] px-2 py-0.5 rounded-full font-bold"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent)',
                        }}
                      >
                        Ronde {msg.round}/{msg.maxRounds ?? settings.maxRounds}
                      </span>
                    )}
                    {msg.mode === 'simulation' && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 font-semibold">
                        Simulasi
                      </span>
                    )}
                    <span
                      className="text-[10px] ml-auto"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {formatTime(msg.timestamp)}
                    </span>
                  </div>

                  <div className="text-xs whitespace-pre-wrap leading-relaxed">
                    {msg.content}
                  </div>

                  <div
                    className="mt-2.5 pt-2 border-t flex items-center gap-3 opacity-80 group-hover:opacity-100"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <button
                      type="button"
                      onClick={() => void copyMessage(msg)}
                      data-no-sfx
                      className="text-[11px] flex items-center gap-1 cursor-pointer btn-apple"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-500" />
                          <span>Disalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.play('success');
                        onCreateTaskFromMessage(msg);
                      }}
                      data-no-sfx
                      className="text-[11px] flex items-center gap-1 cursor-pointer btn-apple"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <ListPlus className="w-3 h-3 text-orange-500" />
                      <span>+ Jadikan Tugas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectView({ kind: 'account', accountId: msg.senderId })}
                      data-sfx="tab"
                      className="text-[11px] flex items-center gap-1 ml-auto cursor-pointer btn-apple"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Buka Akun</span>
                    </button>
                  </div>
                </Tilt3DCard>
              </div>
            );
          })
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Bottom Mention Bar & Composer */}
      <div
        className="shrink-0 p-3 border-t space-y-2 studio-glass"
        style={{
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-1.5 flex-wrap" data-sfx-swipe="true">
          <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
            Panggil:
          </span>
          <button
            type="button"
            onClick={() => appendMention('@Semua')}
            data-no-sfx
            className="px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer pill-studio btn-apple"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--border-active)',
              color: 'var(--accent)',
            }}
          >
            @Semua
          </button>
          {accounts.map((acc) => (
            <button
              key={acc.id}
              type="button"
              onClick={() => appendMention(`@${acc.name}`)}
              data-no-sfx
              className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer pill-studio btn-apple"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: acc.includeInGroup
                  ? 'var(--text-primary)'
                  : 'var(--text-muted)',
              }}
            >
              @{acc.name}
            </button>
          ))}
        </div>

        <div className="flex items-end gap-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              if (settings.enterNewline) {
                if (e.ctrlKey || e.metaKey) {
                  e.preventDefault();
                  handleSubmit();
                }
                return;
              }
              if (!e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            rows={2}
            placeholder={
              settings.enterNewline
                ? 'Tulis perintah ke kru... (Ctrl+Enter untuk kirim, Enter = baris baru)'
                : 'Tulis perintah ke kru... (Enter untuk kirim, Shift+Enter = baris baru)'
            }
            className="flex-1 rounded-2xl border px-3.5 py-2.5 text-xs outline-none resize-none max-h-36"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          {isRunning ? (
            <button
              type="button"
              onClick={onStopDiscussion}
              data-sfx="error"
              className="h-10 px-4 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer btn-apple shadow-md"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!draft.trim()}
              data-no-sfx
              className="h-10 px-5 rounded-full bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-400 hover:to-rose-400 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:cursor-default btn-apple shadow-lg"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Kirim</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
