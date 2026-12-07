import type { GroupMessage, MuseAccount } from '../types/app';

const ALL_MENTION_TOKENS = new Set(['semua', 'all', 'everyone', 'kru']);

/**
 * Extract @mention targets from a user prompt.
 * Returns matched accounts if specific @AccountName tags are present;
 * otherwise returns all accounts with `includeInGroup === true`.
 */
export function resolveTargetAccounts(
  promptText: string,
  accounts: readonly MuseAccount[]
): { targets: MuseAccount[]; explicitMentions: string[] } {
  const groupMembers = accounts.filter((acc) => acc.includeInGroup);
  const mentionMatches = [...promptText.matchAll(/@([a-zA-Z0-9_-]+)/g)].map((m) =>
    (m[1] ?? '').toLowerCase()
  );

  if (mentionMatches.length === 0) {
    return { targets: groupMembers, explicitMentions: [] };
  }

  if (mentionMatches.some((token) => ALL_MENTION_TOKENS.has(token))) {
    return {
      targets: groupMembers,
      explicitMentions: ['@Semua'],
    };
  }

  const matchedIds = new Set<string>();
  const explicitMentions: string[] = [];

  for (const token of mentionMatches) {
    const matched = accounts.find(
      (acc) =>
        acc.name.toLowerCase() === token ||
        acc.name.toLowerCase().replace(/\s+/g, '') === token
    );
    if (matched && !matchedIds.has(matched.id)) {
      matchedIds.add(matched.id);
      explicitMentions.push(`@${matched.name}`);
    }
  }

  if (matchedIds.size === 0) {
    return { targets: groupMembers, explicitMentions: [] };
  }

  const targets = accounts.filter((acc) => matchedIds.has(acc.id));
  return { targets, explicitMentions };
}

export interface GroupPromptEnvelopeInput {
  account: MuseAccount;
  groupName: string;
  captainName: string;
  round: number;
  maxRounds: number;
  recentMessages: readonly GroupMessage[];
  activeCrewNames: readonly string[];
  autoAccSleepMode: boolean;
}

/**
 * Construct a clear contextual prompt envelope sent to an individual Muse webview
 * so it responds in-character inside the shared group discussion.
 */
export function buildGroupPromptEnvelope(input: GroupPromptEnvelopeInput): string {
  const {
    account,
    groupName,
    captainName,
    round,
    maxRounds,
    recentMessages,
    activeCrewNames,
    autoAccSleepMode,
  } = input;

  const historyWindow = recentMessages.slice(-14);
  const formattedTranscript = historyWindow
    .map((msg) => {
      const label =
        msg.senderType === 'user'
          ? `${captainName} (User)`
          : msg.senderType === 'agent'
            ? `${msg.senderName}${msg.senderRole ? ` (${msg.senderRole})` : ''}`
            : 'Sistem';
      const roundTag = msg.round ? ` [Ronde ${msg.round}]` : '';
      return `- ${label}${roundTag}: ${msg.content}`;
    })
    .join('\n');

  const lines = [
    `[GRUP DISKUSI MULTI MUSE: "${groupName}"]`,
    `Identitas kamu: ${account.name} | Peran: ${account.role}`,
    account.jobdesk.trim() ? `Jobdesk kamu: ${account.jobdesk.trim()}` : '',
    `Anggota grup aktif SAAT INI (HANYA daftar ini): ${activeCrewNames.join(', ') || account.name}.`,
    `Aturan keanggotaan: Jangan menyebut, mencari, atau menanyakan akun lama/contoh yang sudah tidak ada di daftar anggota aktif di atas.`,
    `Posisi diskusi: Ronde ${round} dari ${maxRounds}.`,
    autoAccSleepMode
      ? 'Catatan Workspace: Mode Auto-ACC aktif — kamu boleh memverifikasi dan menyetujui (ACC) item yang sesuai standar sebelumnya.'
      : '',
    '',
    'Transkrip terbaru di grup:',
    formattedTranscript || `(Belum ada pesan sebelumnya)`,
    '',
    round === 1
      ? `Instruksi: Jawab pesan terbaru dari ${captainName} sebagai ${account.name} (${account.role}). Berikan status/tindakan konkret sesuai jobdesk kamu secara ringkas dan jelas.`
      : `Instruksi (Ronde ${round}/${maxRounds}): Tanggapi laporan kru lain pada ronde sebelumnya, tutup celah koordinasi jika ada, atau konfirmasi langkah berikutnya secara ringkas. Jangan mengulang poin yang sudah disepakati.`,
  ];

  return lines.filter((line, idx, arr) => {
    if (line !== '') return true;
    return idx > 0 && arr[idx - 1] !== '';
  }).join('\n');
}
