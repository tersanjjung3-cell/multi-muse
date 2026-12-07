import { describe, expect, it } from 'vitest';
import { runGroupDiscussion } from '../src/core/discussion-engine';
import { DEFAULT_APP_SETTINGS } from '../src/core/sample-data';
import type { MuseAccount } from '../src/types/app';

const TEST_ACCOUNTS: MuseAccount[] = [
  {
    id: 'acc-1',
    name: 'AgentAlpha',
    role: 'Coordinator',
    color: '#f43f5e',
    url: 'https://muse.ai/',
    jobdesk: 'Koordinator.',
    includeInGroup: true,
    autoAccEnabled: true,
    activeSession: true,
    replyCount: 0,
    unreadCount: 0,
  },
  {
    id: 'acc-2',
    name: 'AgentBeta',
    role: 'Editor',
    color: '#10b981',
    url: 'https://muse.ai/',
    jobdesk: 'Editor.',
    includeInGroup: true,
    autoAccEnabled: true,
    activeSession: true,
    replyCount: 0,
    unreadCount: 0,
  },
  {
    id: 'acc-3',
    name: 'AgentGamma',
    role: 'QC',
    color: '#3b82f6',
    url: 'https://muse.ai/',
    jobdesk: 'QC.',
    includeInGroup: true,
    autoAccEnabled: true,
    activeSession: true,
    replyCount: 0,
    unreadCount: 0,
  },
];

describe('runGroupDiscussion', () => {
  it('runs sequential multi-round discussion across included accounts', async () => {
    const accounts = TEST_ACCOUNTS.slice(0, 2);
    const seenEnvelopes: Array<{ id: string; text: string }> = [];
    const controller = new AbortController();

    const res = await runGroupDiscussion({
      promptText: 'Cek kesiapan kru',
      accounts,
      initialMessages: [],
      settings: {
        ...DEFAULT_APP_SETTINGS,
        discussionMode: true,
        maxRounds: 2,
        dispatchMode: 'live',
      },
      signal: controller.signal,
      dispatch: async (account, envelope) => {
        seenEnvelopes.push({ id: account.id, text: envelope });
        return {
          replyText: `Siap dari ${account.name}`,
          mode: 'live',
        };
      },
    });

    expect(res.aborted).toBe(false);
    expect(res.generatedMessages).toHaveLength(4);
    expect(seenEnvelopes.map((s) => s.id)).toEqual(['acc-1', 'acc-2', 'acc-1', 'acc-2']);
    expect(seenEnvelopes[2]?.text).toContain('Siap dari AgentBeta');
  });

  it('continues gracefully and logs system notice if one account throws', async () => {
    const accounts = TEST_ACCOUNTS.slice(0, 2);
    const controller = new AbortController();

    const res = await runGroupDiscussion({
      promptText: 'Status?',
      accounts,
      initialMessages: [],
      settings: {
        ...DEFAULT_APP_SETTINGS,
        discussionMode: false,
        maxRounds: 1,
      },
      signal: controller.signal,
      dispatch: async (account) => {
        if (account.id === 'acc-1') {
          throw new Error('Belum login');
        }
        return { replyText: 'AgentBeta siap!', mode: 'live' };
      },
    });

    expect(res.generatedMessages).toHaveLength(2);
    expect(res.generatedMessages[0]?.senderType).toBe('system');
    expect(res.generatedMessages[0]?.content).toContain('Belum login');
    expect(res.generatedMessages[1]?.senderType).toBe('agent');
    expect(res.generatedMessages[1]?.content).toBe('AgentBeta siap!');
  });

  it('stops cleanly when AbortController aborts mid-discussion', async () => {
    const accounts = TEST_ACCOUNTS.slice(0, 3);
    const controller = new AbortController();

    const res = await runGroupDiscussion({
      promptText: 'Mulai',
      accounts,
      initialMessages: [],
      settings: { ...DEFAULT_APP_SETTINGS, discussionMode: true, maxRounds: 3 },
      signal: controller.signal,
      dispatch: async (account) => {
        if (account.id === 'acc-2') {
          controller.abort();
        }
        return { replyText: `Balasan ${account.name}`, mode: 'live' };
      },
    });

    expect(res.aborted).toBe(true);
    expect(res.generatedMessages).toHaveLength(2);
  });
});
