import type {
  AppSettings,
  BridgeSelectors,
  KruFileLink,
  KruInboxItem,
  KruSchedule,
  KruTask,
  MuseAccount,
  PersistedAppState,
} from '../types/app';

export const DEFAULT_BRIDGE_SELECTORS: BridgeSelectors = {
  inputSelector:
    '.muse-sz-wrap textarea, .muse-sz-wrap [contenteditable="true"], main textarea:not([disabled]), main [contenteditable="true"][role="textbox"], form textarea:not([disabled]), textarea:not([disabled]), [contenteditable="true"][role="textbox"]',
  sendButtonSelector:
    'button[type="submit"], button[aria-label*="Send" i], button[aria-label*="Kirim" i], button[data-testid*="send" i]',
  assistantMessageSelector:
    '[data-message-author-role="assistant"], [data-testid*="assistant" i], [data-role="assistant"], main article, main [role="article"]',
  stopButtonSelector:
    'button[aria-label*="Stop" i], button[aria-label*="Hentikan" i], button[data-testid*="stop" i]',
  replyTimeoutMs: 90_000,
  settleMs: 1_800,
};

export const DEFAULT_VPN_GUARD_SETTINGS = {
  killSwitchEnabled: true,
  autoLaunchProton: true,
  requiredCountryCode: 'US',
  splitTunnelOnlyMode: true,
  globalProxyUrl: '',
  pollIntervalSec: 12,
};

export const DEFAULT_MOBILE_REMOTE_SETTINGS = {
  enabled: true,
  port: 3847,
  pin: '',
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'dark',
  captainName: 'Owner',
  badgeLabel: 'Studio',
  groupName: 'Studio Muse',
  discussionMode: true,
  maxRounds: 3,
  dispatchMode: 'live',
  enterNewline: false,
  autoAccSleepMode: false,
  soundEffectsEnabled: true,
  soundVolume: 0.7,
  animations3dEnabled: true,
  vpnGuard: { ...DEFAULT_VPN_GUARD_SETTINGS },
  mobileRemote: { ...DEFAULT_MOBILE_REMOTE_SETTINGS },
  bridge: DEFAULT_BRIDGE_SELECTORS,
};

export const AVATAR_PALETTE = [
  '#f43f5e',
  '#10b981',
  '#8b5cf6',
  '#f59e0b',
  '#3b82f6',
  '#ec4899',
  '#06b6d4',
  '#6366f1',
];

/**
 * Clean slate by default: users add their own Muse accounts without pre-seeded persona leftovers.
 */
export const DEFAULT_ACCOUNTS: MuseAccount[] = [];

export function createInitialAppState(): PersistedAppState {
  return {
    version: 1,
    accounts: [],
    messages: [],
    tasks: [],
    inbox: [],
    files: [],
    schedules: [],
    settings: {
      ...DEFAULT_APP_SETTINGS,
      vpnGuard: { ...DEFAULT_VPN_GUARD_SETTINGS },
      mobileRemote: { ...DEFAULT_MOBILE_REMOTE_SETTINGS },
      bridge: { ...DEFAULT_BRIDGE_SELECTORS },
    },
  };
}

/**
 * Populate Workspace Kru with example tasks, files, and schedules mapped to the user's current accounts.
 */
export function buildSampleWorkspaceSeed(accounts: readonly MuseAccount[]): {
  tasks: KruTask[];
  inbox: KruInboxItem[];
  files: KruFileLink[];
  schedules: KruSchedule[];
} {
  const now = Date.now();
  const pickAcc = (idx: number) =>
    accounts.length > 0 ? accounts[idx % accounts.length]!.id : '';

  const tasks: KruTask[] = [
    {
      id: `task-sample-1-${now}`,
      title: 'Finalisasi EP24 Produksi Video',
      description: 'Cek sinkronisasi audio dan render final MP4 HD.',
      status: 'proses',
      priority: 'Normal',
      assigneeId: pickAcc(0),
      createdAt: now - 3_600_000,
      updatedAt: now - 1_800_000,
    },
    {
      id: `task-sample-2-${now}`,
      title: 'Finishing EP1 Hybrid',
      description: 'Gabungkan klip final dan cek transisi antar adegan.',
      status: 'proses',
      priority: 'Normal',
      assigneeId: pickAcc(1),
      createdAt: now - 3_200_000,
      updatedAt: now - 1_200_000,
    },
    {
      id: `task-sample-3-${now}`,
      title: 'Watcher Drive 5 menit',
      description: 'Pantau folder FINAL untuk antrean upload otomatis.',
      status: 'proses',
      priority: 'Normal',
      assigneeId: pickAcc(0),
      createdAt: now - 2_900_000,
      updatedAt: now - 900_000,
    },
    {
      id: `task-sample-4-${now}`,
      title: 'QC EP05 v3',
      description: 'Audit visual dan konsistensi karakter sebelum masuk FINAL.',
      status: 'proses',
      priority: 'Tinggi',
      assigneeId: pickAcc(1),
      createdAt: now - 2_600_000,
      updatedAt: now - 600_000,
    },
    {
      id: `task-sample-5-${now}`,
      title: 'Naskah Episode Baru — Review Standar Kru',
      description: 'Menunggu ACC Owner atau Auto-ACC sesuai pedoman.',
      status: 'tunggu_acc',
      priority: 'Normal',
      assigneeId: pickAcc(0),
      createdAt: now - 2_200_000,
      updatedAt: now - 500_000,
    },
    {
      id: `task-sample-6-${now}`,
      title: 'Refit + re-post 22 episode IG',
      description: 'Sesuaikan rasio vertikal 9:16 tanpa memotong subtitle.',
      status: 'tunggu_acc',
      priority: 'Normal',
      assigneeId: pickAcc(1),
      createdAt: now - 1_900_000,
      updatedAt: now - 400_000,
    },
    {
      id: `task-sample-7-${now}`,
      title: 'Audit subtitle IG & render final',
      description: 'Semua subtitle sudah terbaca bersih di area aman.',
      status: 'selesai',
      priority: 'Normal',
      assigneeId: pickAcc(1),
      createdAt: now - 5_000_000,
      updatedAt: now - 300_000,
    },
    {
      id: `task-sample-8-${now}`,
      title: 'EP06 naskah disetujui',
      description: 'Siap masuk pipeline voice over dan generasi visual.',
      status: 'selesai',
      priority: 'Normal',
      assigneeId: pickAcc(0),
      createdAt: now - 4_500_000,
      updatedAt: now - 200_000,
    },
  ];

  const inbox: KruInboxItem[] = [
    {
      id: `inbox-sample-1-${now}`,
      kind: 'acc_request',
      title: 'Permintaan ACC: Naskah Episode Baru',
      detail: 'Siap untuk ACC sebelum lanjut ke folder VO_MASUK.',
      accountId: pickAcc(0),
      taskId: tasks[4]?.id,
      resolved: false,
      createdAt: now - 500_000,
    },
    {
      id: `inbox-sample-2-${now}`,
      kind: 'acc_request',
      title: 'Permintaan ACC: Refit + re-post 22 episode IG',
      detail: 'Preview aman tanpa overlay menutupi teks.',
      accountId: pickAcc(1),
      taskId: tasks[5]?.id,
      resolved: false,
      createdAt: now - 400_000,
    },
  ];

  const files: KruFileLink[] = [
    {
      id: `file-sample-1-${now}`,
      name: 'Folder Produksi Utama (IDE / NASKAH / RENDER_HD)',
      url: 'https://drive.google.com',
      folderTag: 'FINAL',
      ownerId: pickAcc(0),
      notes: 'Folder sinkronisasi antar seluruh akun kru.',
      updatedAt: now,
    },
    {
      id: `file-sample-2-${now}`,
      name: 'Bank SFX & Voice Over',
      url: 'https://drive.google.com',
      folderTag: 'VO_MASUK',
      ownerId: pickAcc(1),
      notes: 'Asset suara masuk sebelum proses editing.',
      updatedAt: now,
    },
  ];

  const schedules: KruSchedule[] = [
    {
      id: `sched-sample-1-${now}`,
      title: 'Cek Drive & Antrean Upload',
      accountId: pickAcc(0),
      prompt: 'Cek status folder FINAL dan laporkan apakah ada file baru yang perlu QC.',
      intervalLabel: 'Setiap 5 menit',
      intervalMinutes: 5,
      enabled: false,
      nextRunAt: now + 5 * 60_000,
    },
    {
      id: `sched-sample-2-${now}`,
      title: 'Laporan Standup Harian Kru',
      accountId: pickAcc(1),
      prompt: 'Rangkum progres terbaru seluruh kru untuk laporan harian Owner.',
      intervalLabel: 'Setiap 60 menit',
      intervalMinutes: 60,
      enabled: false,
      nextRunAt: now + 60 * 60_000,
    },
  ];

  return { tasks, inbox, files, schedules };
}
