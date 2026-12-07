export type AccountRuntimeStatus =
  | 'online'
  | 'needs_login'
  | 'loading'
  | 'busy'
  | 'offline'
  | 'error';

export type TaskColumnStatus = 'todo' | 'proses' | 'tunggu_acc' | 'selesai';
export type TaskPriority = 'Normal' | 'Tinggi' | 'Urgent';
export type DispatchMode = 'live' | 'simulation';
export type ActiveView =
  | { kind: 'dashboard' }
  | { kind: 'group' }
  | { kind: 'workspace'; tab: WorkspaceTab }
  | { kind: 'account'; accountId: string };

export type WorkspaceTab =
  | 'tugas'
  | 'masuk'
  | 'file'
  | 'kalender'
  | 'cari'
  | 'laporan'
  | 'isi_kru';

export interface MuseAccount {
  id: string;
  name: string;
  role: string;
  color: string;
  url: string;
  jobdesk: string;
  includeInGroup: boolean;
  autoAccEnabled: boolean;
  proxyUrl?: string;
  activeSession: boolean;
  replyCount: number;
  unreadCount: number;
}

export interface AccountRuntimeState {
  status: AccountRuntimeStatus;
  currentUrl: string;
  pageTitle: string;
  webContentsId?: number;
  lastError?: string;
  canGoBack: boolean;
  canGoForward: boolean;
}

export interface GroupMessage {
  id: string;
  senderType: 'user' | 'agent' | 'system';
  senderId: string;
  senderName: string;
  senderRole?: string;
  senderColor?: string;
  content: string;
  timestamp: number;
  round?: number;
  maxRounds?: number;
  mentions?: string[];
  mode?: DispatchMode;
}

export interface KruTask {
  id: string;
  title: string;
  description: string;
  status: TaskColumnStatus;
  priority: TaskPriority;
  assigneeId: string;
  dueDate?: string;
  sourceMessageId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface KruInboxItem {
  id: string;
  kind: 'acc_request' | 'alert' | 'mention';
  title: string;
  detail: string;
  accountId: string;
  taskId?: string;
  resolved: boolean;
  createdAt: number;
}

export interface KruFileLink {
  id: string;
  name: string;
  url: string;
  folderTag: string;
  ownerId: string;
  notes: string;
  updatedAt: number;
}

export interface KruSchedule {
  id: string;
  title: string;
  accountId: string;
  prompt: string;
  intervalLabel: string;
  intervalMinutes: number;
  enabled: boolean;
  lastRunAt?: number;
  nextRunAt?: number;
}

export interface BridgeSelectors {
  inputSelector: string;
  sendButtonSelector: string;
  assistantMessageSelector: string;
  stopButtonSelector: string;
  replyTimeoutMs: number;
  settleMs: number;
}

export type SplitTunnelStatus =
  | 'verified_app_only'
  | 'all_windows_vpn'
  | 'app_not_in_tunnel'
  | 'vpn_off'
  | 'proxy_only'
  | 'unknown';

export interface VpnGuardSettings {
  killSwitchEnabled: boolean;
  autoLaunchProton: boolean;
  requiredCountryCode: string; // 'US' | 'ANY'
  splitTunnelOnlyMode: boolean;
  globalProxyUrl: string;
  pollIntervalSec: number;
}

export interface MobileRemoteSettings {
  enabled: boolean;
  port: number;
  pin: string;
}

export interface MobileRemoteEndpoint {
  label: string;
  url: string;
  kind: 'tailscale' | 'tailscale-https' | 'wifi';
}

export interface MobileRemoteStatus {
  running: boolean;
  port: number;
  pin: string;
  endpoints: MobileRemoteEndpoint[];
  tailscaleIp?: string;
  tailscaleDns?: string;
  wifiIp?: string;
  tailscaleServeActive?: boolean;
  tailscaleServeEnableUrl?: string;
  error?: string;
}

export interface MobileLiveSnapshot {
  groupName: string;
  captainName: string;
  dispatchMode: DispatchMode;
  discussionMode: boolean;
  maxRounds: number;
  isRunningDiscussion: boolean;
  discussionProgress: string | null;
  accounts: MuseAccount[];
  runtimeMap: Record<string, AccountRuntimeState>;
  messages: GroupMessage[];
  tasks: KruTask[];
  inbox: KruInboxItem[];
  vpnStatus: VpnStatusSnapshot | null;
}

export type MobileRemoteCommand =
  | { type: 'send_group_message'; promptText: string }
  | { type: 'stop_discussion' }
  | { type: 'clear_messages' }
  | { type: 'approve_task'; taskId: string }
  | { type: 'move_task'; taskId: string; status: TaskColumnStatus }
  | { type: 'run_auto_acc' }
  | {
      type: 'create_task';
      title: string;
      description: string;
      assigneeId: string;
      priority: TaskPriority;
    }
  | { type: 'toggle_include_in_group'; accountId: string };

export interface VpnStatusSnapshot {
  checkedAt: number;
  protonInstalled: boolean;
  protonRunning: boolean;
  protonExecutablePath?: string;
  electronExePath?: string;
  tunnelActive: boolean;
  tunnelAdapters: string[];
  globalProxyActive: boolean;
  protected: boolean;
  countryMismatch: boolean;
  killSwitchBlocking: boolean;
  splitTunnelStatus: SplitTunnelStatus;
  publicIp?: string;
  countryCode?: string;
  countryName?: string;
  city?: string;
  isp?: string;
  windowsIp?: string;
  windowsCountryCode?: string;
  windowsIsp?: string;
  lookupError?: string;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  captainName: string;
  badgeLabel: string;
  groupName: string;
  discussionMode: boolean;
  maxRounds: number;
  dispatchMode: DispatchMode;
  enterNewline: boolean;
  autoAccSleepMode: boolean;
  soundEffectsEnabled: boolean;
  soundVolume: number;
  animations3dEnabled: boolean;
  vpnGuard: VpnGuardSettings;
  mobileRemote: MobileRemoteSettings;
  bridge: BridgeSelectors;
}

export interface LiveAudioTrackMeta {
  id: string;
  title: string;
  artist: string;
  fileName: string;
  mimeType: string;
  sourceKind: 'bundled' | 'custom' | 'ambient';
}

export interface PersistedAppState {
  version: number;
  accounts: MuseAccount[];
  messages: GroupMessage[];
  tasks: KruTask[];
  inbox: KruInboxItem[];
  files: KruFileLink[];
  schedules: KruSchedule[];
  settings: AppSettings;
}

export interface BridgeProbeResult {
  ready: boolean;
  needsLogin: boolean;
  busy: boolean;
  hasInput: boolean;
  hasSendButton: boolean;
  assistantCount: number;
  url: string;
  title: string;
  inputTag?: string;
  detectedInputHint?: string;
}

export interface BridgeCalibrationSample {
  url: string;
  title: string;
  needsLogin: boolean;
  inputsFound: string[];
  sendButtonsFound: string[];
  messageCandidatesFound: string[];
  stopButtonsFound: string[];
}
