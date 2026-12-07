import type { AppSettings, DispatchMode, GroupMessage, MuseAccount } from '../types/app';
import { buildGroupPromptEnvelope, resolveTargetAccounts } from './mentions';

export interface DiscussionRunCallbacks {
  onProgress?: (progress: {
    round: number;
    maxRounds: number;
    accountId: string;
    accountName: string;
  }) => void;
  onMessage?: (message: GroupMessage) => void;
  onAccountReply?: (accountId: string) => void;
}

export interface DispatchAccountResult {
  replyText: string;
  mode: DispatchMode;
}

export type AccountPromptDispatcher = (
  account: MuseAccount,
  promptEnvelope: string,
  signal: AbortSignal
) => Promise<DispatchAccountResult>;

/**
 * Create a lightweight deterministic local simulation response for offline testing
 * when the user switches the group composer from Live Webview to Simulasi Offline.
 */
export function buildSimulatedCrewReply(
  account: MuseAccount,
  round: number,
  maxRounds: number,
  recentMessages: readonly GroupMessage[]
): string {
  const latestUserMsg = [...recentMessages]
    .reverse()
    .find((m) => m.senderType === 'user');
  const promptSnippet = latestUserMsg
    ? latestUserMsg.content.slice(0, 90)
    : 'koordinasi grup';

  if (round === 1) {
    const job = account.jobdesk.trim() || `tugas peran ${account.role}`;
    return `[Simulasi] Siap! ${account.name} (${account.role}) hadir. Memproses "${promptSnippet}" sesuai fokus: ${job}. Status koneksi siap koordinasi dengan kru lain.`;
  }

  return `[Simulasi Ronde ${round}/${maxRounds}] ${account.name} sudah meninjau update kru di ronde sebelumnya dan siap melanjutkan eksekusi bagian ${account.role}.`;
}

/**
 * Orchestrate a single user message across participating Muse accounts
 * and optional autonomous multi-round follow-up turns.
 */
export async function runGroupDiscussion(params: {
  promptText: string;
  accounts: readonly MuseAccount[];
  initialMessages: readonly GroupMessage[];
  settings: AppSettings;
  dispatch: AccountPromptDispatcher;
  signal: AbortSignal;
  callbacks?: DiscussionRunCallbacks;
}): Promise<{
  userMessage: GroupMessage;
  generatedMessages: GroupMessage[];
  aborted: boolean;
}> {
  const {
    promptText,
    accounts,
    initialMessages,
    settings,
    dispatch,
    signal,
    callbacks,
  } = params;

  const { targets, explicitMentions } = resolveTargetAccounts(promptText, accounts);
  const userMessage: GroupMessage = {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    senderType: 'user',
    senderId: 'kapten',
    senderName: settings.captainName || 'Kapten',
    content: promptText,
    timestamp: Date.now(),
    mentions: explicitMentions,
    mode: settings.dispatchMode,
  };

  callbacks?.onMessage?.(userMessage);

  const generatedMessages: GroupMessage[] = [];
  const runningHistory: GroupMessage[] = [...initialMessages, userMessage];

  const totalRounds = settings.discussionMode
    ? Math.max(1, Math.min(5, Math.floor(settings.maxRounds || 3)))
    : 1;

  const groupMembers = accounts.filter((a) => a.includeInGroup);
  const activeCrewNames = (targets.length > 0 ? targets : groupMembers).map((a) => a.name);

  if (targets.length === 0) {
    const notice: GroupMessage = {
      id: `sys-${Date.now()}`,
      senderType: 'system',
      senderId: 'system',
      senderName: 'Sistem',
      content: 'Tidak ada akun Muse yang dicentang untuk ikut grup. Centang minimal 1 akun di sidebar.',
      timestamp: Date.now(),
    };
    generatedMessages.push(notice);
    callbacks?.onMessage?.(notice);
    return { userMessage, generatedMessages, aborted: false };
  }

  for (let round = 1; round <= totalRounds; round += 1) {
    if (signal.aborted) {
      return { userMessage, generatedMessages, aborted: true };
    }

    const roundTargets = round === 1 ? targets : groupMembers.length > 0 ? groupMembers : targets;
    let roundHadAgentReply = false;

    for (const account of roundTargets) {
      if (signal.aborted) {
        return { userMessage, generatedMessages, aborted: true };
      }

      callbacks?.onProgress?.({
        round,
        maxRounds: totalRounds,
        accountId: account.id,
        accountName: account.name,
      });

      const envelope = buildGroupPromptEnvelope({
        account,
        groupName: settings.groupName || 'Studio Muse',
        captainName: settings.captainName || 'Owner',
        round,
        maxRounds: totalRounds,
        recentMessages: runningHistory,
        activeCrewNames,
        autoAccSleepMode: settings.autoAccSleepMode,
      });

      try {
        const result = await dispatch(account, envelope, signal);
        const trimmed = result.replyText.trim();
        if (!trimmed) {
          continue;
        }

        const agentMessage: GroupMessage = {
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          senderType: 'agent',
          senderId: account.id,
          senderName: account.name,
          senderRole: account.role,
          senderColor: account.color,
          content: trimmed,
          timestamp: Date.now(),
          round,
          maxRounds: totalRounds,
          mode: result.mode,
        };

        roundHadAgentReply = true;
        runningHistory.push(agentMessage);
        generatedMessages.push(agentMessage);
        callbacks?.onMessage?.(agentMessage);
        callbacks?.onAccountReply?.(account.id);
      } catch (err) {
        if (signal.aborted) {
          return { userMessage, generatedMessages, aborted: true };
        }
        const errMessage = err instanceof Error ? err.message : 'Gagal menghubungi sesi akun';
        const sysNotice: GroupMessage = {
          id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderType: 'system',
          senderId: account.id,
          senderName: `${account.name} (Bridge)`,
          content: `Gagal mengambil balasan dari ${account.name}: ${errMessage}`,
          timestamp: Date.now(),
          round,
          maxRounds: totalRounds,
        };
        runningHistory.push(sysNotice);
        generatedMessages.push(sysNotice);
        callbacks?.onMessage?.(sysNotice);
      }
    }

    if (!roundHadAgentReply) {
      break;
    }
  }

  return { userMessage, generatedMessages, aborted: false };
}
