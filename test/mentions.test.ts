import { describe, expect, it } from 'vitest';
import { buildGroupPromptEnvelope, resolveTargetAccounts } from '../src/core/mentions';
import type { GroupMessage, MuseAccount } from '../src/types/app';

const TEST_ACCOUNTS: MuseAccount[] = [
  {
    id: 'acc-alpha',
    name: 'AgentAlpha',
    role: 'Coordinator',
    color: '#f43f5e',
    url: 'https://muse.ai/',
    jobdesk: 'Koordinator produksi.',
    includeInGroup: true,
    autoAccEnabled: true,
    activeSession: true,
    replyCount: 0,
    unreadCount: 0,
  },
  {
    id: 'acc-beta',
    name: 'AgentBeta',
    role: 'Editor',
    color: '#10b981',
    url: 'https://muse.ai/',
    jobdesk: 'Editing & publish.',
    includeInGroup: true,
    autoAccEnabled: true,
    activeSession: true,
    replyCount: 0,
    unreadCount: 0,
  },
  {
    id: 'acc-gamma',
    name: 'AgentGamma',
    role: 'QC',
    color: '#3b82f6',
    url: 'https://muse.ai/',
    jobdesk: 'Audit hasil akhir.',
    includeInGroup: true,
    autoAccEnabled: true,
    activeSession: true,
    replyCount: 0,
    unreadCount: 0,
  },
];

describe('resolveTargetAccounts', () => {
  it('targets all group-included accounts when no explicit @mention is present', () => {
    const accounts = TEST_ACCOUNTS.map((a) =>
      a.id === 'acc-gamma' ? { ...a, includeInGroup: false } : a
    );
    const res = resolveTargetAccounts('cek status drive masing-masing', accounts);
    expect(res.targets.map((a) => a.id)).not.toContain('acc-gamma');
    expect(res.targets).toHaveLength(2);
    expect(res.explicitMentions).toEqual([]);
  });

  it('targets only specifically mentioned accounts case-insensitively', () => {
    const res = resolveTargetAccounts('@agentalpha dan @AgentBeta tolong cek folder FINAL', TEST_ACCOUNTS);
    expect(res.targets.map((a) => a.id)).toEqual(['acc-alpha', 'acc-beta']);
    expect(res.explicitMentions).toEqual(['@AgentAlpha', '@AgentBeta']);
  });

  it('expands @Semua to all active group members', () => {
    const res = resolveTargetAccounts('@Semua laporan sekarang', TEST_ACCOUNTS);
    expect(res.targets).toHaveLength(TEST_ACCOUNTS.length);
    expect(res.explicitMentions).toEqual(['@Semua']);
  });
});

describe('buildGroupPromptEnvelope', () => {
  it('includes group identity, active-only member rule, transcript, and auto-ACC guidance', () => {
    const alpha = TEST_ACCOUNTS[0]!;
    const messages: GroupMessage[] = [
      {
        id: 'm1',
        senderType: 'user',
        senderId: 'owner',
        senderName: 'Owner',
        content: 'Cek progres hari ini',
        timestamp: 1000,
      },
    ];

    const envelope = buildGroupPromptEnvelope({
      account: alpha,
      groupName: 'Studio Muse',
      captainName: 'Owner',
      round: 2,
      maxRounds: 3,
      recentMessages: messages,
      activeCrewNames: ['AgentAlpha', 'AgentBeta'],
      autoAccSleepMode: true,
    });

    expect(envelope).toContain('Studio Muse');
    expect(envelope).toContain('AgentAlpha');
    expect(envelope).toContain('Anggota grup aktif SAAT INI (HANYA daftar ini): AgentAlpha, AgentBeta');
    expect(envelope).toContain('Jangan menyebut, mencari, atau menanyakan akun lama/contoh');
    expect(envelope).toContain('Ronde 2 dari 3');
    expect(envelope).toContain('Mode Auto-ACC aktif');
    expect(envelope).toContain('Cek progres hari ini');
  });
});
