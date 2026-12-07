import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio/sound-engine';
import { WebviewManager } from './bridge/webview-manager';
import { DashboardView } from './components/DashboardView';
import { GroupChatView } from './components/GroupChatView';
import {
  AccountModal,
  BridgeCalibratorModal,
  TaskModal,
} from './components/Modals';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { WebviewStage } from './components/WebviewStage';
import { WorkspaceKruView } from './components/WorkspaceKruView';
import {
  buildSimulatedCrewReply,
  runGroupDiscussion,
} from './core/discussion-engine';
import {
  approveTaskAndInbox,
  getDueSchedules,
  runAutoAccPass,
} from './core/kru-logic';
import {
  buildSampleWorkspaceSeed,
  createInitialAppState,
  DEFAULT_APP_SETTINGS,
  DEFAULT_BRIDGE_SELECTORS,
  DEFAULT_MOBILE_REMOTE_SETTINGS,
  DEFAULT_VPN_GUARD_SETTINGS,
} from './core/sample-data';
import type {
  AccountRuntimeState,
  ActiveView,
  AppSettings,
  BridgeSelectors,
  GroupMessage,
  KruFileLink,
  KruSchedule,
  KruTask,
  MobileRemoteCommand,
  MobileRemoteSettings,
  MobileRemoteStatus,
  MuseAccount,
  PersistedAppState,
  TaskColumnStatus,
  TaskPriority,
  VpnGuardSettings,
  VpnStatusSnapshot,
} from './types/app';

const LOCAL_STORAGE_FALLBACK_KEY = 'multi-muse-state-v1';

function sanitizeAccountId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  return `${base || 'muse'}-${Math.random().toString(36).slice(2, 6)}`;
}

function hydrateState(raw: PersistedAppState | null): PersistedAppState {
  const base = createInitialAppState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    version: 1,
    accounts: Array.isArray(raw.accounts) ? raw.accounts : base.accounts,
    messages: Array.isArray(raw.messages) ? raw.messages : [],
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    inbox: Array.isArray(raw.inbox) ? raw.inbox : [],
    files: Array.isArray(raw.files) ? raw.files : [],
    schedules: Array.isArray(raw.schedules) ? raw.schedules : [],
    settings: {
      ...DEFAULT_APP_SETTINGS,
      ...(raw.settings ?? {}),
      vpnGuard: {
        ...DEFAULT_VPN_GUARD_SETTINGS,
        ...(raw.settings?.vpnGuard ?? {}),
      },
      mobileRemote: {
        ...DEFAULT_MOBILE_REMOTE_SETTINGS,
        ...(raw.settings?.mobileRemote ?? {}),
      },
      bridge: {
        ...DEFAULT_BRIDGE_SELECTORS,
        ...(raw.settings?.bridge ?? {}),
      },
    },
  };
}

export function App() {
  const [state, setState] = useState<PersistedAppState>(() => createInitialAppState());
  const [hydrated, setHydrated] = useState(false);
  const [activeView, setActiveView] = useState<ActiveView>({ kind: 'group' });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [runtimeMap, setRuntimeMap] = useState<Record<string, AccountRuntimeState>>({});
  const [vpnStatus, setVpnStatus] = useState<VpnStatusSnapshot | null>(null);
  const [vpnChecking, setVpnChecking] = useState(false);
  const [mobileStatus, setMobileStatus] = useState<MobileRemoteStatus | null>(null);
  const autoLaunchedProtonRef = useRef(false);
  const prevKillSwitchBlockingRef = useRef(false);

  // Group discussion state
  const [isRunningDiscussion, setIsRunningDiscussion] = useState(false);
  const [discussionProgress, setDiscussionProgress] = useState<string | null>(null);
  const discussionAbortRef = useRef<AbortController | null>(null);

  // Modals
  const [accountModalState, setAccountModalState] = useState<
    { open: false } | { open: true; account?: MuseAccount }
  >({ open: false });
  const [taskModalState, setTaskModalState] = useState<
    | { open: false }
    | { open: true; task?: KruTask; defaultStatus?: TaskColumnStatus }
  >({ open: false });
  const [bridgeModalOpen, setBridgeModalOpen] = useState(false);

  const webviewManager = useMemo(() => new WebviewManager(), []);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Initial load from Electron userData (or localStorage fallback)
  useEffect(() => {
    let cancelled = false;
    async function load() {
      let loaded: PersistedAppState | null = null;
      if (window.multiMuse) {
        loaded = await window.multiMuse.loadState();
      } else {
        try {
          const raw = localStorage.getItem(LOCAL_STORAGE_FALLBACK_KEY);
          loaded = raw ? (JSON.parse(raw) as PersistedAppState) : null;
        } catch {
          loaded = null;
        }
      }
      if (cancelled) return;
      const next = hydrateState(loaded);
      if (!next.settings.mobileRemote.pin.trim()) {
        next.settings.mobileRemote.pin = String(
          Math.floor(100000 + Math.random() * 900000)
        );
      }
      setState(next);
      setHydrated(true);

      if (window.multiMuse) {
        if (next.settings.vpnGuard.globalProxyUrl.trim()) {
          void window.multiMuse.applyGlobalProxy(next.settings.vpnGuard.globalProxyUrl);
        }
        for (const acc of next.accounts) {
          void window.multiMuse.configureAccountSession(acc.id, acc.proxyUrl);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced persistence
  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      if (window.multiMuse) {
        void window.multiMuse.saveState(state);
      } else {
        try {
          localStorage.setItem(LOCAL_STORAGE_FALLBACK_KEY, JSON.stringify(state));
        } catch {
          // Ignore storage quota error
        }
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [state, hydrated]);

  // Apply theme & 3D animation attributes
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.settings.theme);
  }, [state.settings.theme]);

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-animations-3d',
      state.settings.animations3dEnabled ? 'on' : 'off'
    );
  }, [state.settings.animations3dEnabled]);

  // Sync Apple-style sound engine settings and install delegated tactile listeners
  useEffect(() => {
    soundEngine.setConfig(state.settings.soundEffectsEnabled, state.settings.soundVolume);
  }, [state.settings.soundEffectsEnabled, state.settings.soundVolume]);

  useEffect(() => {
    return soundEngine.installGlobalListeners();
  }, []);

  const refreshVpnStatus = useCallback(async (checkPublicIp = false) => {
    if (!window.multiMuse) return;
    setVpnChecking(true);
    try {
      const guard = stateRef.current.settings.vpnGuard;
      const snap = await window.multiMuse.getVpnStatus({
        checkPublicIp,
        killSwitchEnabled: guard.killSwitchEnabled,
        requiredCountryCode: guard.requiredCountryCode,
        globalProxyUrl: guard.globalProxyUrl,
      });
      setVpnStatus(snap);

      const wasBlocking = prevKillSwitchBlockingRef.current;
      prevKillSwitchBlockingRef.current = snap.killSwitchBlocking;

      if (!wasBlocking && snap.killSwitchBlocking) {
        soundEngine.play('error');
        void window.multiMuse.notify(
          'Multi Muse VPN Guard',
          'Proton VPN terputus — Kill-Switch menahan koneksi Muse.'
        );
      } else if (wasBlocking && !snap.killSwitchBlocking) {
        soundEngine.play('success');
        for (const acc of stateRef.current.accounts) {
          if (acc.activeSession) {
            webviewManager.get(acc.id)?.reload();
          }
        }
      }

      if (
        !autoLaunchedProtonRef.current &&
        guard.autoLaunchProton &&
        snap.protonInstalled &&
        !snap.protonRunning &&
        !snap.tunnelActive
      ) {
        autoLaunchedProtonRef.current = true;
        void window.multiMuse.launchProtonVpn();
      }
    } finally {
      setVpnChecking(false);
    }
  }, [webviewManager]);

  useEffect(() => {
    if (!hydrated || !window.multiMuse) return;
    void refreshVpnStatus(true);
    const intervalMs = Math.max(5, state.settings.vpnGuard.pollIntervalSec) * 1000;
    const timer = setInterval(() => {
      void refreshVpnStatus(false);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [
    hydrated,
    refreshVpnStatus,
    state.settings.vpnGuard.killSwitchEnabled,
    state.settings.vpnGuard.requiredCountryCode,
    state.settings.vpnGuard.globalProxyUrl,
    state.settings.vpnGuard.pollIntervalSec,
  ]);

  const handleLaunchProton = useCallback(async () => {
    if (!window.multiMuse) return;
    const res = await window.multiMuse.launchProtonVpn();
    if (res.ok) {
      soundEngine.play('primary');
      setTimeout(() => void refreshVpnStatus(true), 2500);
    } else {
      soundEngine.play('tab');
      void window.multiMuse.openExternalUrl('https://protonvpn.com/download-windows');
    }
  }, [refreshVpnStatus]);

  const handleUpdateVpnGuard = useCallback((patch: Partial<VpnGuardSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        vpnGuard: {
          ...prev.settings.vpnGuard,
          ...patch,
        },
      },
    }));
  }, []);

  const handleApplyGlobalProxy = useCallback(
    async (proxyUrl: string): Promise<{ ok: boolean; error?: string }> => {
      if (!window.multiMuse) {
        return { ok: false, error: 'Proxy global hanya berjalan di aplikasi Desktop.' };
      }
      const res = await window.multiMuse.applyGlobalProxy(proxyUrl);
      if (res.ok) {
        handleUpdateVpnGuard({ globalProxyUrl: proxyUrl });
        await refreshVpnStatus(true);
      }
      return res;
    },
    [handleUpdateVpnGuard, refreshVpnStatus]
  );

  const updateRuntime = useCallback(
    (accountId: string, patch: Partial<AccountRuntimeState>) => {
      setRuntimeMap((prev) => {
        const cur: AccountRuntimeState = prev[accountId] ?? {
          status: 'loading',
          currentUrl: '',
          pageTitle: '',
          canGoBack: false,
          canGoForward: false,
        };
        return {
          ...prev,
          [accountId]: { ...cur, ...patch },
        };
      });
    },
    []
  );

  const probeAccount = useCallback(
    async (accountId: string) => {
      const probe = await webviewManager.probe(accountId, stateRef.current.settings.bridge);
      if (!probe) return;
      updateRuntime(accountId, {
        status: probe.needsLogin ? 'needs_login' : probe.busy ? 'busy' : 'online',
        currentUrl: probe.url,
        pageTitle: probe.title,
      });
    },
    [updateRuntime, webviewManager]
  );

  // Periodic lightweight probe of mounted webviews
  useEffect(() => {
    const interval = setInterval(() => {
      for (const acc of stateRef.current.accounts) {
        if (acc.activeSession) {
          void probeAccount(acc.id);
        }
      }
    }, 12_000);
    return () => clearInterval(interval);
  }, [probeAccount]);

  const selectView = useCallback((view: ActiveView) => {
    setActiveView(view);
    if (view.kind === 'account') {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((acc) =>
          acc.id === view.accountId && acc.unreadCount > 0
            ? { ...acc, unreadCount: 0 }
            : acc
        ),
      }));
    }
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const updateAccount = useCallback(
    (accountId: string, patch: Partial<MuseAccount>) => {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((acc) =>
          acc.id === accountId ? { ...acc, ...patch } : acc
        ),
      }));
    },
    []
  );

  const reloadAccount = useCallback(
    (accountId: string) => {
      const view = webviewManager.get(accountId);
      if (view) {
        updateRuntime(accountId, { status: 'loading' });
        view.reload();
      }
    },
    [updateRuntime, webviewManager]
  );

  const openAccountDevTools = useCallback(
    (accountId: string) => {
      const view = webviewManager.get(accountId);
      if (!view) return;
      try {
        const wcId = view.getWebContentsId();
        if (window.multiMuse) {
          void window.multiMuse.openWebviewDevTools(wcId);
        } else {
          view.openDevTools();
        }
      } catch {
        view.openDevTools();
      }
    },
    [webviewManager]
  );

  const resetAccountSession = useCallback(
    async (accountId: string) => {
      if (window.multiMuse) {
        await window.multiMuse.clearAccountSession(accountId);
      }
      reloadAccount(accountId);
    },
    [reloadAccount]
  );

  const dispatchToAccount = useCallback(
    async (
      account: MuseAccount,
      envelope: string,
      signal: AbortSignal
    ): Promise<{ replyText: string; mode: 'live' | 'simulation' }> => {
      const currentSettings = stateRef.current.settings;
      if (currentSettings.dispatchMode === 'simulation') {
        await new Promise((resolve) => setTimeout(resolve, 420));
        return {
          replyText: buildSimulatedCrewReply(
            account,
            1,
            currentSettings.maxRounds,
            stateRef.current.messages
          ),
          mode: 'simulation',
        };
      }

      updateRuntime(account.id, { status: 'busy' });
      try {
        const replyText = await webviewManager.dispatchPrompt(
          account,
          envelope,
          currentSettings.bridge,
          signal
        );
        updateRuntime(account.id, { status: 'online' });
        return { replyText, mode: 'live' };
      } catch (err) {
        void probeAccount(account.id);
        throw err;
      }
    },
    [probeAccount, updateRuntime, webviewManager]
  );

  const handleSendGroupMessage = useCallback(
    async (promptText: string) => {
      if (isRunningDiscussion) return;
      const snapshot = stateRef.current;
      if (snapshot.settings.dispatchMode === 'live' && vpnStatus?.killSwitchBlocking) {
        soundEngine.play('error');
        setState((prev) => ({
          ...prev,
          messages: [
            ...prev.messages,
            {
              id: `sys-vpn-${Date.now()}`,
              senderType: 'system',
              senderId: 'vpn-guard',
              senderName: 'VPN Guard (Kill-Switch)',
              content:
                'Proton VPN terputus saat Kill-Switch aktif. Sambungkan Proton VPN terlebih dahulu sebelum mengirim instruksi ke Live Webview.',
              timestamp: Date.now(),
            },
          ],
        }));
        return;
      }

      const controller = new AbortController();
      discussionAbortRef.current = controller;
      setIsRunningDiscussion(true);
      setDiscussionProgress('Menyiapkan ronde diskusi...');

      let latestRound = 1;

      try {
        const result = await runGroupDiscussion({
          promptText,
          accounts: snapshot.accounts,
          initialMessages: snapshot.messages,
          settings: snapshot.settings,
          signal: controller.signal,
          dispatch: async (account, envelope, signal) => {
            if (snapshot.settings.dispatchMode === 'simulation') {
              await new Promise((resolve) => setTimeout(resolve, 420));
              return {
                replyText: buildSimulatedCrewReply(
                  account,
                  latestRound,
                  snapshot.settings.maxRounds,
                  stateRef.current.messages
                ),
                mode: 'simulation',
              };
            }
            return dispatchToAccount(account, envelope, signal);
          },
          callbacks: {
            onProgress: (progress) => {
              latestRound = progress.round;
              setDiscussionProgress(
                `Ronde ${progress.round}/${progress.maxRounds} — Menunggu balasan ${progress.accountName}...`
              );
            },
            onMessage: (msg) => {
              setState((prev) => ({
                ...prev,
                messages: [...prev.messages, msg],
              }));
            },
            onAccountReply: (accountId) => {
              soundEngine.play('notify');
              setState((prev) => ({
                ...prev,
                accounts: prev.accounts.map((acc) => {
                  if (acc.id !== accountId) return acc;
                  const viewingThisAccount =
                    activeView.kind === 'account' && activeView.accountId === accountId;
                  return {
                    ...acc,
                    replyCount: acc.replyCount + 1,
                    unreadCount: viewingThisAccount
                      ? acc.unreadCount
                      : acc.unreadCount + 1,
                  };
                }),
              }));
            },
          },
        });

        if (!result.aborted && result.generatedMessages.length > 0) {
          soundEngine.play('success');
          if (window.multiMuse) {
            void window.multiMuse.notify(
              `Multi Muse (${snapshot.settings.groupName})`,
              `Diskusi selesai dengan ${result.generatedMessages.length} balasan baru.`
            );
          }
        }
      } finally {
        discussionAbortRef.current = null;
        setIsRunningDiscussion(false);
        setDiscussionProgress(null);
      }
    },
    [activeView, dispatchToAccount, isRunningDiscussion, vpnStatus?.killSwitchBlocking]
  );

  // Periodic background scheduler check (every 15 seconds)
  useEffect(() => {
    const timer = setInterval(() => {
      if (isRunningDiscussion) return;
      const now = Date.now();
      const due = getDueSchedules(stateRef.current.schedules, now);
      if (due.length === 0) return;

      for (const sched of due) {
        const account = stateRef.current.accounts.find((a) => a.id === sched.accountId);
        if (!account) continue;

        setState((prev) => ({
          ...prev,
          schedules: prev.schedules.map((s) =>
            s.id === sched.id
              ? {
                  ...s,
                  lastRunAt: now,
                  nextRunAt: now + s.intervalMinutes * 60_000,
                }
              : s
          ),
        }));

        const controller = new AbortController();
        void dispatchToAccount(account, sched.prompt, controller.signal)
          .then((res) => {
            setState((prev) => ({
              ...prev,
              accounts: prev.accounts.map((a) =>
                a.id === account.id
                  ? { ...a, replyCount: a.replyCount + 1, unreadCount: a.unreadCount + 1 }
                  : a
              ),
              inbox: [
                {
                  id: `inbox-sched-${Date.now()}`,
                  kind: 'alert',
                  title: `Jadwal Selesai: ${sched.title}`,
                  detail: res.replyText.slice(0, 260),
                  accountId: account.id,
                  resolved: false,
                  createdAt: Date.now(),
                },
                ...prev.inbox,
              ],
            }));
          })
          .catch(() => {
            // Keep scheduler resilient without crashing app
          });
      }
    }, 15_000);
    return () => clearInterval(timer);
  }, [dispatchToAccount, isRunningDiscussion]);

  const handleRunScheduleNow = useCallback(
    async (sched: KruSchedule) => {
      const account = stateRef.current.accounts.find((a) => a.id === sched.accountId);
      if (!account) return;
      const now = Date.now();
      setState((prev) => ({
        ...prev,
        schedules: prev.schedules.map((s) =>
          s.id === sched.id
            ? { ...s, lastRunAt: now, nextRunAt: now + s.intervalMinutes * 60_000 }
            : s
        ),
      }));

      const controller = new AbortController();
      try {
        const res = await dispatchToAccount(account, sched.prompt, controller.signal);
        setState((prev) => ({
          ...prev,
          accounts: prev.accounts.map((a) =>
            a.id === account.id
              ? { ...a, replyCount: a.replyCount + 1, unreadCount: a.unreadCount + 1 }
              : a
          ),
          inbox: [
            {
              id: `inbox-run-${Date.now()}`,
              kind: 'alert',
              title: `Hasil Jadwal: ${sched.title}`,
              detail: res.replyText.slice(0, 280),
              accountId: account.id,
              resolved: false,
              createdAt: Date.now(),
            },
            ...prev.inbox,
          ],
        }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menjalankan jadwal';
        setState((prev) => ({
          ...prev,
          inbox: [
            {
              id: `inbox-err-${Date.now()}`,
              kind: 'alert',
              title: `Gagal Jadwal: ${sched.title}`,
              detail: msg,
              accountId: account.id,
              resolved: false,
              createdAt: Date.now(),
            },
            ...prev.inbox,
          ],
        }));
      }
    },
    [dispatchToAccount]
  );

  const handleSaveAccount = useCallback(
    async (data: {
      name: string;
      role: string;
      color: string;
      url: string;
      jobdesk: string;
      proxyUrl: string;
      includeInGroup: boolean;
      autoAccEnabled: boolean;
    }) => {
      if (accountModalState.open && accountModalState.account) {
        const targetId = accountModalState.account.id;
        setState((prev) => ({
          ...prev,
          accounts: prev.accounts.map((acc) =>
            acc.id === targetId
              ? {
                  ...acc,
                  name: data.name,
                  role: data.role,
                  color: data.color,
                  url: data.url,
                  jobdesk: data.jobdesk,
                  proxyUrl: data.proxyUrl || undefined,
                  includeInGroup: data.includeInGroup,
                  autoAccEnabled: data.autoAccEnabled,
                }
              : acc
          ),
        }));
        if (window.multiMuse) {
          await window.multiMuse.configureAccountSession(targetId, data.proxyUrl || undefined);
        }
      } else {
        const newId = sanitizeAccountId(data.name);
        const newAcc: MuseAccount = {
          id: newId,
          name: data.name,
          role: data.role,
          color: data.color,
          url: data.url,
          jobdesk: data.jobdesk,
          proxyUrl: data.proxyUrl || undefined,
          includeInGroup: data.includeInGroup,
          autoAccEnabled: data.autoAccEnabled,
          activeSession: true,
          replyCount: 0,
          unreadCount: 0,
        };
        if (window.multiMuse) {
          await window.multiMuse.configureAccountSession(newId, newAcc.proxyUrl);
        }
        setState((prev) => ({
          ...prev,
          accounts: [...prev.accounts, newAcc],
        }));
        setActiveView({ kind: 'account', accountId: newId });
      }
      setAccountModalState({ open: false });
    },
    [accountModalState]
  );

  const handleDeleteAccount = useCallback(
    (accountId: string) => {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== accountId),
        inbox: prev.inbox.filter((item) => item.accountId !== accountId),
        schedules: prev.schedules.filter((sched) => sched.accountId !== accountId),
        messages: prev.messages.filter(
          (msg) => !(msg.senderType === 'system' && msg.senderId === accountId)
        ),
      }));
      if (window.multiMuse) {
        void window.multiMuse.deleteAccountSession(accountId);
      }
      if (activeView.kind === 'account' && activeView.accountId === accountId) {
        setActiveView({ kind: 'group' });
      }
    },
    [activeView]
  );

  const handleSaveTask = useCallback(
    (data: {
      title: string;
      description: string;
      status: TaskColumnStatus;
      priority: TaskPriority;
      assigneeId: string;
      dueDate: string;
    }) => {
      const now = Date.now();
      if (taskModalState.open && taskModalState.task) {
        const taskId = taskModalState.task.id;
        setState((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  ...data,
                  dueDate: data.dueDate || undefined,
                  updatedAt: now,
                }
              : t
          ),
        }));
      } else {
        const newTask: KruTask = {
          id: `task-${now}-${Math.random().toString(36).slice(2, 6)}`,
          title: data.title,
          description: data.description,
          status: data.status,
          priority: data.priority,
          assigneeId: data.assigneeId,
          dueDate: data.dueDate || undefined,
          createdAt: now,
          updatedAt: now,
        };
        setState((prev) => ({
          ...prev,
          tasks: [newTask, ...prev.tasks],
        }));
      }
      setTaskModalState({ open: false });
    },
    [taskModalState]
  );

  const handleCreateTaskFromMessage = useCallback((msg: GroupMessage) => {
    const now = Date.now();
    const newTask: KruTask = {
      id: `task-msg-${now}`,
      title: msg.content.slice(0, 72) + (msg.content.length > 72 ? '...' : ''),
      description: msg.content,
      status: 'todo',
      priority: 'Normal',
      assigneeId: msg.senderId,
      sourceMessageId: msg.id,
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({
      ...prev,
      tasks: [newTask, ...prev.tasks],
    }));
    setActiveView({ kind: 'workspace', tab: 'tugas' });
  }, []);

  const handleLoadSampleWorkspace = useCallback(() => {
    setState((prev) => {
      const seed = buildSampleWorkspaceSeed(prev.accounts);
      return {
        ...prev,
        tasks: seed.tasks,
        inbox: seed.inbox,
        files: seed.files,
        schedules: seed.schedules,
      };
    });
  }, []);

  const handleRequestCrewReport = useCallback(() => {
    setActiveView({ kind: 'group' });
    void handleSendGroupMessage(
      '@Semua Laporkan ringkasan progres tugas masing-masing untuk Laporan Workspace Kru.'
    );
  }, [handleSendGroupMessage]);

  const handleUpdateMobileSettings = useCallback((patch: Partial<MobileRemoteSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        mobileRemote: {
          ...prev.settings.mobileRemote,
          ...patch,
        },
      },
    }));
  }, []);

  const refreshMobileStatus = useCallback(async () => {
    if (!window.multiMuse) return;
    const status = await window.multiMuse.getMobileServerStatus();
    setMobileStatus(status);
  }, []);

  // Configure & run Mobile Web Companion Server when hydrated or settings change
  useEffect(() => {
    if (!hydrated || !window.multiMuse) return;
    let cancelled = false;
    void window.multiMuse
      .configureMobileServer(state.settings.mobileRemote)
      .then((status) => {
        if (!cancelled) setMobileStatus(status);
      });
    return () => {
      cancelled = true;
    };
  }, [
    hydrated,
    state.settings.mobileRemote.enabled,
    state.settings.mobileRemote.port,
    state.settings.mobileRemote.pin,
  ]);

  // Sync live snapshot to connected iPhone Safari clients
  useEffect(() => {
    if (!hydrated || !window.multiMuse) return;
    window.multiMuse.syncMobileSnapshot({
      groupName: state.settings.groupName,
      captainName: state.settings.captainName,
      dispatchMode: state.settings.dispatchMode,
      discussionMode: state.settings.discussionMode,
      maxRounds: state.settings.maxRounds,
      isRunningDiscussion,
      discussionProgress,
      accounts: state.accounts,
      runtimeMap,
      messages: state.messages,
      tasks: state.tasks,
      inbox: state.inbox,
      vpnStatus,
    });
  }, [
    hydrated,
    state.accounts,
    state.messages,
    state.tasks,
    state.inbox,
    state.settings.groupName,
    state.settings.captainName,
    state.settings.dispatchMode,
    state.settings.discussionMode,
    state.settings.maxRounds,
    runtimeMap,
    vpnStatus,
    isRunningDiscussion,
    discussionProgress,
  ]);

  // Execute commands sent from iPhone Mobile Companion
  useEffect(() => {
    if (!window.multiMuse) return;
    return window.multiMuse.onMobileCommand((cmd: MobileRemoteCommand) => {
      switch (cmd.type) {
        case 'send_group_message':
          void handleSendGroupMessage(cmd.promptText);
          break;
        case 'stop_discussion':
          discussionAbortRef.current?.abort();
          break;
        case 'clear_messages':
          setState((prev) => ({ ...prev, messages: [] }));
          break;
        case 'approve_task':
          setState((prev) => {
            const res = approveTaskAndInbox(prev.tasks, prev.inbox, cmd.taskId);
            return { ...prev, tasks: res.tasks, inbox: res.inbox };
          });
          soundEngine.play('success');
          break;
        case 'move_task':
          setState((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === cmd.taskId
                ? { ...t, status: cmd.status, updatedAt: Date.now() }
                : t
            ),
          }));
          break;
        case 'run_auto_acc':
          setState((prev) => {
            const res = runAutoAccPass(prev.tasks, prev.accounts, prev.inbox);
            return { ...prev, tasks: res.tasks, inbox: res.inbox };
          });
          soundEngine.play('success');
          break;
        case 'create_task': {
          const now = Date.now();
          const newTask: KruTask = {
            id: `task-mob-${now}`,
            title: cmd.title,
            description: cmd.description,
            status: 'todo',
            priority: cmd.priority,
            assigneeId: cmd.assigneeId || stateRef.current.accounts[0]?.id || '',
            createdAt: now,
            updatedAt: now,
          };
          setState((prev) => ({
            ...prev,
            tasks: [newTask, ...prev.tasks],
          }));
          soundEngine.play('success');
          break;
        }
        case 'toggle_include_in_group':
          setState((prev) => ({
            ...prev,
            accounts: prev.accounts.map((acc) =>
              acc.id === cmd.accountId
                ? { ...acc, includeInGroup: !acc.includeInGroup }
                : acc
            ),
          }));
          break;
      }
    });
  }, [handleSendGroupMessage]);

  const activeWebview =
    activeView.kind === 'account' ? webviewManager.get(activeView.accountId) : undefined;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden">
      <TopBar
        activeView={activeView}
        accounts={state.accounts}
        runtimeMap={runtimeMap}
        settings={state.settings}
        vpnStatus={vpnStatus}
        vpnChecking={vpnChecking}
        mobileStatus={mobileStatus}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
        onSelectView={selectView}
        onNavBack={() => activeWebview?.goBack()}
        onNavForward={() => activeWebview?.goForward()}
        onNavReload={() =>
          activeView.kind === 'account' && reloadAccount(activeView.accountId)
        }
        onToggleTheme={() =>
          updateSettings({
            theme: state.settings.theme === 'dark' ? 'light' : 'dark',
          })
        }
        onToggleSoundEffects={() =>
          updateSettings({
            soundEffectsEnabled: !state.settings.soundEffectsEnabled,
          })
        }
        onToggleAnimations3d={() =>
          updateSettings({
            animations3dEnabled: !state.settings.animations3dEnabled,
          })
        }
        onToggleEnterNewline={() =>
          updateSettings({ enterNewline: !state.settings.enterNewline })
        }
        onOpenBridgeCalibrator={() => setBridgeModalOpen(true)}
        onUpdateVpnGuard={handleUpdateVpnGuard}
        onRefreshVpn={refreshVpnStatus}
        onLaunchProton={handleLaunchProton}
        onApplyGlobalProxy={handleApplyGlobalProxy}
        onUpdateMobileSettings={handleUpdateMobileSettings}
        onRefreshMobileStatus={refreshMobileStatus}
        onEnableTailscaleServe={() =>
          window.multiMuse
            ? window.multiMuse.enableTailscaleServe()
            : Promise.resolve({ ok: false, error: 'Hanya di aplikasi Desktop.' })
        }
        onOpenExternalUrl={(url) => {
          if (window.multiMuse) {
            void window.multiMuse.openExternalUrl(url);
          } else {
            window.open(url, '_blank', 'noopener,noreferrer');
          }
        }}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {!sidebarCollapsed && (
          <Sidebar
            accounts={state.accounts}
            runtimeMap={runtimeMap}
            activeView={activeView}
            dispatchMode={state.settings.dispatchMode}
            tasks={state.tasks}
            schedules={state.schedules}
            onSelectView={selectView}
            onToggleIncludeInGroup={(accountId) =>
              setState((prev) => ({
                ...prev,
                accounts: prev.accounts.map((acc) =>
                  acc.id === accountId
                    ? { ...acc, includeInGroup: !acc.includeInGroup }
                    : acc
                ),
              }))
            }
            onAddAccount={() => setAccountModalState({ open: true })}
            onEditAccount={(account) =>
              setAccountModalState({ open: true, account })
            }
            onReloadAccount={reloadAccount}
            onToggleSleepAccount={(accountId) =>
              updateAccount(accountId, {
                activeSession: !(
                  state.accounts.find((a) => a.id === accountId)?.activeSession ?? true
                ),
              })
            }
            onResetAccountSession={(accountId) => void resetAccountSession(accountId)}
            onOpenAccountDevTools={openAccountDevTools}
            onDeleteAccount={handleDeleteAccount}
          />
        )}

        <main className="relative flex-1 min-w-0 h-full overflow-hidden">
          <WebviewStage
            accounts={state.accounts}
            activeView={activeView}
            runtimeMap={runtimeMap}
            bridgeSelectors={state.settings.bridge}
            webviewManager={webviewManager}
            vpnKillSwitchBlocking={Boolean(vpnStatus?.killSwitchBlocking)}
            vpnStatus={vpnStatus}
            requiredCountryCode={state.settings.vpnGuard.requiredCountryCode}
            onRuntimeUpdate={updateRuntime}
            onWakeAccount={(accountId) =>
              updateAccount(accountId, { activeSession: true })
            }
            onProbeAccount={(accountId) => void probeAccount(accountId)}
            onReloadAccount={reloadAccount}
            onLaunchProton={() => void handleLaunchProton()}
            onRefreshVpn={() => void refreshVpnStatus(true)}
            onDisableKillSwitch={() => handleUpdateVpnGuard({ killSwitchEnabled: false })}
          />

          {activeView.kind === 'dashboard' && (
            <div className="relative z-20 h-full w-full">
              <DashboardView
                accounts={state.accounts}
                runtimeMap={runtimeMap}
                tasks={state.tasks}
                settings={state.settings}
                onSelectView={selectView}
                onAddAccount={() => setAccountModalState({ open: true })}
                onEditAccount={(account) =>
                  setAccountModalState({ open: true, account })
                }
                onReloadAccount={reloadAccount}
                onLoadSampleWorkspace={handleLoadSampleWorkspace}
                onOpenBridgeCalibrator={() => setBridgeModalOpen(true)}
              />
            </div>
          )}

          {activeView.kind === 'group' && (
            <div className="relative z-20 h-full w-full">
              <GroupChatView
                accounts={state.accounts}
                messages={state.messages}
                settings={state.settings}
                isRunning={isRunningDiscussion}
                progressText={discussionProgress}
                onSendMessage={(txt) => void handleSendGroupMessage(txt)}
                onStopDiscussion={() => discussionAbortRef.current?.abort()}
                onClearMessages={() =>
                  setState((prev) => ({ ...prev, messages: [] }))
                }
                onUpdateSettings={updateSettings}
                onCreateTaskFromMessage={handleCreateTaskFromMessage}
                onSelectView={selectView}
              />
            </div>
          )}

          {activeView.kind === 'workspace' && (
            <div className="relative z-20 h-full w-full">
              <WorkspaceKruView
                activeTab={activeView.tab}
                accounts={state.accounts}
                tasks={state.tasks}
                inbox={state.inbox}
                files={state.files}
                schedules={state.schedules}
                messages={state.messages}
                settings={state.settings}
                onChangeTab={(tab) => setActiveView({ kind: 'workspace', tab })}
                onOpenNewTaskModal={(defaultStatus) =>
                  setTaskModalState({ open: true, defaultStatus })
                }
                onEditTask={(task) => setTaskModalState({ open: true, task })}
                onMoveTask={(taskId, nextStatus) =>
                  setState((prev) => ({
                    ...prev,
                    tasks: prev.tasks.map((t) =>
                      t.id === taskId
                        ? { ...t, status: nextStatus, updatedAt: Date.now() }
                        : t
                    ),
                  }))
                }
                onApproveTask={(taskId) =>
                  setState((prev) => {
                    const res = approveTaskAndInbox(prev.tasks, prev.inbox, taskId);
                    return { ...prev, tasks: res.tasks, inbox: res.inbox };
                  })
                }
                onRunAutoAcc={() =>
                  setState((prev) => {
                    const res = runAutoAccPass(
                      prev.tasks,
                      prev.accounts,
                      prev.inbox
                    );
                    return { ...prev, tasks: res.tasks, inbox: res.inbox };
                  })
                }
                onResolveInboxItem={(inboxId) =>
                  setState((prev) => ({
                    ...prev,
                    inbox: prev.inbox.map((i) =>
                      i.id === inboxId ? { ...i, resolved: true } : i
                    ),
                  }))
                }
                onAddFileLink={(fileData) => {
                  const newFile: KruFileLink = {
                    ...fileData,
                    id: `file-${Date.now()}`,
                    updatedAt: Date.now(),
                  };
                  setState((prev) => ({
                    ...prev,
                    files: [newFile, ...prev.files],
                  }));
                }}
                onDeleteFileLink={(fileId) =>
                  setState((prev) => ({
                    ...prev,
                    files: prev.files.filter((f) => f.id !== fileId),
                  }))
                }
                onAddSchedule={(schedData) =>
                  setState((prev) => ({
                    ...prev,
                    schedules: [
                      { ...schedData, id: `sched-${Date.now()}` },
                      ...prev.schedules,
                    ],
                  }))
                }
                onToggleSchedule={(schedId) =>
                  setState((prev) => ({
                    ...prev,
                    schedules: prev.schedules.map((s) =>
                      s.id === schedId ? { ...s, enabled: !s.enabled } : s
                    ),
                  }))
                }
                onDeleteSchedule={(schedId) =>
                  setState((prev) => ({
                    ...prev,
                    schedules: prev.schedules.filter((s) => s.id !== schedId),
                  }))
                }
                onRunScheduleNow={(sched) => void handleRunScheduleNow(sched)}
                onUpdateAccount={updateAccount}
                onUpdateSettings={updateSettings}
                onSelectView={selectView}
                onRequestCrewReport={handleRequestCrewReport}
                onLoadSampleWorkspace={handleLoadSampleWorkspace}
                onOpenExternalUrl={(url) => {
                  if (window.multiMuse) {
                    void window.multiMuse.openExternalUrl(url);
                  } else {
                    window.open(url, '_blank', 'noopener,noreferrer');
                  }
                }}
              />
            </div>
          )}
        </main>
      </div>

      {accountModalState.open && (
        <AccountModal
          initial={accountModalState.account}
          onClose={() => setAccountModalState({ open: false })}
          onSave={(data) => void handleSaveAccount(data)}
        />
      )}

      {taskModalState.open && (
        <TaskModal
          initial={taskModalState.task}
          defaultStatus={taskModalState.defaultStatus}
          accounts={state.accounts}
          onClose={() => setTaskModalState({ open: false })}
          onSave={handleSaveTask}
          onDelete={(taskId) => {
            setState((prev) => ({
              ...prev,
              tasks: prev.tasks.filter((t) => t.id !== taskId),
            }));
            setTaskModalState({ open: false });
          }}
        />
      )}

      {bridgeModalOpen && (
        <BridgeCalibratorModal
          accounts={state.accounts}
          selectors={state.settings.bridge}
          onClose={() => setBridgeModalOpen(false)}
          onSave={(selectors: BridgeSelectors) => {
            updateSettings({ bridge: selectors });
            setBridgeModalOpen(false);
          }}
          onScanAccountDom={(accountId) => webviewManager.calibrate(accountId)}
          onOpenDevTools={openAccountDevTools}
        />
      )}
    </div>
  );
}
