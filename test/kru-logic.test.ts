import { describe, expect, it } from 'vitest';
import {
  approveTaskAndInbox,
  computeCrewReports,
  filterTasks,
  getAdjacentColumn,
  getDueSchedules,
  groupTasksByColumn,
  runAutoAccPass,
  searchWorkspace,
} from '../src/core/kru-logic';
import { buildSampleWorkspaceSeed, DEFAULT_ACCOUNTS } from '../src/core/sample-data';
import type { MuseAccount } from '../src/types/app';

const TEST_ACCOUNTS: MuseAccount[] = [
  {
    id: 'acc-alpha',
    name: 'AgentAlpha',
    role: 'Coordinator',
    color: '#f43f5e',
    url: 'https://muse.ai/',
    jobdesk: 'Koordinator produksi & approval.',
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
    jobdesk: 'Editing video & publish.',
    includeInGroup: true,
    autoAccEnabled: true,
    activeSession: true,
    replyCount: 0,
    unreadCount: 0,
  },
];

describe('kru-logic', () => {
  it('keeps DEFAULT_ACCOUNTS empty so no example persona accounts appear by default', () => {
    expect(DEFAULT_ACCOUNTS).toEqual([]);
  });

  it('groups and filters tasks accurately across Kanban columns', () => {
    const seed = buildSampleWorkspaceSeed(TEST_ACCOUNTS);
    const grouped = groupTasksByColumn(seed.tasks);

    expect(grouped.proses.length).toBe(4);
    expect(grouped.tunggu_acc.length).toBe(2);
    expect(grouped.selesai.length).toBe(2);

    const editorOnly = filterTasks(seed.tasks, 'acc-beta');
    expect(editorOnly.every((t) => t.assigneeId === 'acc-beta')).toBe(true);
  });

  it('moves columns safely and approves tasks + linked inbox items', () => {
    expect(getAdjacentColumn('todo', 'prev')).toBe('todo');
    expect(getAdjacentColumn('todo', 'next')).toBe('proses');
    expect(getAdjacentColumn('tunggu_acc', 'next')).toBe('selesai');
    expect(getAdjacentColumn('selesai', 'next')).toBe('selesai');

    const seed = buildSampleWorkspaceSeed(TEST_ACCOUNTS);
    const targetTask = seed.tasks.find((t) => t.status === 'tunggu_acc')!;
    const approved = approveTaskAndInbox(seed.tasks, seed.inbox, targetTask.id, 12345);

    expect(approved.approved).toBe(true);
    expect(approved.tasks.find((t) => t.id === targetTask.id)?.status).toBe('selesai');
    expect(approved.inbox.find((i) => i.taskId === targetTask.id)?.resolved).toBe(true);
  });

  it('runs auto-ACC pass only for accounts with autoAccEnabled', () => {
    const seed = buildSampleWorkspaceSeed(TEST_ACCOUNTS);
    const accounts = TEST_ACCOUNTS.map((a) =>
      a.id === 'acc-beta' ? { ...a, autoAccEnabled: false } : a
    );
    const res = runAutoAccPass(seed.tasks, accounts, seed.inbox, 99999);

    expect(res.approvedCount).toBe(1);
    const betaWaiting = res.tasks.filter(
      (t) => t.assigneeId === 'acc-beta' && t.status === 'tunggu_acc'
    );
    expect(betaWaiting).toHaveLength(1);
  });

  it('computes crew reports, search matches, and due schedules', () => {
    const seed = buildSampleWorkspaceSeed(TEST_ACCOUNTS);
    const reports = computeCrewReports(TEST_ACCOUNTS, seed.tasks, []);
    const alphaRow = reports.find((r) => r.account.id === 'acc-alpha')!;
    expect(alphaRow.inProgressCount).toBe(2);

    const searchRes = searchWorkspace('subtitle', {
      tasks: seed.tasks,
      messages: [],
      files: seed.files,
    });
    expect(searchRes.tasks.length).toBeGreaterThanOrEqual(1);

    const enabledSched = {
      ...seed.schedules[0]!,
      enabled: true,
      nextRunAt: 5000,
    };
    expect(getDueSchedules([enabledSched], 4999)).toHaveLength(0);
    expect(getDueSchedules([enabledSched], 5000)).toHaveLength(1);
  });
});
