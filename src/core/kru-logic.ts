import type {
  GroupMessage,
  KruFileLink,
  KruInboxItem,
  KruSchedule,
  KruTask,
  MuseAccount,
  TaskColumnStatus,
} from '../types/app';

export interface GroupedTasks {
  todo: KruTask[];
  proses: KruTask[];
  tunggu_acc: KruTask[];
  selesai: KruTask[];
}

export interface CrewReportRow {
  account: MuseAccount;
  todoCount: number;
  inProgressCount: number;
  waitingAccCount: number;
  doneCount: number;
  groupMessageCount: number;
}

/**
 * Filter Workspace Kru tasks by assignee and free-text query.
 */
export function filterTasks(
  tasks: readonly KruTask[],
  assigneeFilter: string,
  searchQuery = ''
): KruTask[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  return tasks.filter((task) => {
    if (assigneeFilter !== 'all' && task.assigneeId !== assigneeFilter) {
      return false;
    }
    if (!normalizedQuery) return true;
    return (
      task.title.toLowerCase().includes(normalizedQuery) ||
      task.description.toLowerCase().includes(normalizedQuery)
    );
  });
}

/**
 * Bucket tasks into the four Kanban columns shown in Workspace Kru.
 */
export function groupTasksByColumn(tasks: readonly KruTask[]): GroupedTasks {
  const grouped: GroupedTasks = {
    todo: [],
    proses: [],
    tunggu_acc: [],
    selesai: [],
  };

  for (const task of tasks) {
    grouped[task.status].push(task);
  }

  return grouped;
}

/**
 * Return the next or previous Kanban column in workflow order.
 */
export function getAdjacentColumn(
  current: TaskColumnStatus,
  direction: 'prev' | 'next'
): TaskColumnStatus {
  const order: TaskColumnStatus[] = ['todo', 'proses', 'tunggu_acc', 'selesai'];
  const idx = order.indexOf(current);
  if (idx === -1) return current;
  const nextIdx = direction === 'next' ? Math.min(order.length - 1, idx + 1) : Math.max(0, idx - 1);
  return order[nextIdx] ?? current;
}

/**
 * Approve a `tunggu_acc` task and resolve any linked inbox approval request.
 */
export function approveTaskAndInbox(
  tasks: readonly KruTask[],
  inbox: readonly KruInboxItem[],
  taskId: string,
  now = Date.now()
): { tasks: KruTask[]; inbox: KruInboxItem[]; approved: boolean } {
  let approved = false;
  const nextTasks = tasks.map((task) => {
    if (task.id === taskId && task.status !== 'selesai') {
      approved = true;
      return { ...task, status: 'selesai' as const, updatedAt: now };
    }
    return task;
  });

  const nextInbox = inbox.map((item) =>
    item.taskId === taskId ? { ...item, resolved: true } : item
  );

  return { tasks: nextTasks, inbox: nextInbox, approved };
}

/**
 * Auto-approve `tunggu_acc` tasks belonging to crew members configured with `autoAccEnabled`.
 */
export function runAutoAccPass(
  tasks: readonly KruTask[],
  accounts: readonly MuseAccount[],
  inbox: readonly KruInboxItem[],
  now = Date.now()
): { tasks: KruTask[]; inbox: KruInboxItem[]; approvedCount: number } {
  const allowedIds = new Set(
    accounts.filter((acc) => acc.autoAccEnabled).map((acc) => acc.id)
  );

  const approvedTaskIds = new Set<string>();
  const nextTasks = tasks.map((task) => {
    if (task.status === 'tunggu_acc' && allowedIds.has(task.assigneeId)) {
      approvedTaskIds.add(task.id);
      return { ...task, status: 'selesai' as const, updatedAt: now };
    }
    return task;
  });

  const nextInbox = inbox.map((item) =>
    item.taskId && approvedTaskIds.has(item.taskId)
      ? { ...item, resolved: true }
      : item
  );

  return {
    tasks: nextTasks,
    inbox: nextInbox,
    approvedCount: approvedTaskIds.size,
  };
}

/**
 * Build per-crew summary metrics for the Workspace Laporan tab.
 */
export function computeCrewReports(
  accounts: readonly MuseAccount[],
  tasks: readonly KruTask[],
  messages: readonly GroupMessage[]
): CrewReportRow[] {
  return accounts.map((account) => {
    const ownedTasks = tasks.filter((t) => t.assigneeId === account.id);
    const groupMessageCount = messages.filter(
      (m) => m.senderType === 'agent' && m.senderId === account.id
    ).length;

    return {
      account,
      todoCount: ownedTasks.filter((t) => t.status === 'todo').length,
      inProgressCount: ownedTasks.filter((t) => t.status === 'proses').length,
      waitingAccCount: ownedTasks.filter((t) => t.status === 'tunggu_acc').length,
      doneCount: ownedTasks.filter((t) => t.status === 'selesai').length,
      groupMessageCount,
    };
  });
}

/**
 * Global search across tasks, group chat transcript, and shared files.
 */
export function searchWorkspace(
  rawQuery: string,
  data: {
    tasks: readonly KruTask[];
    messages: readonly GroupMessage[];
    files: readonly KruFileLink[];
  }
): {
  tasks: KruTask[];
  messages: GroupMessage[];
  files: KruFileLink[];
} {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return { tasks: [], messages: [], files: [] };
  }

  return {
    tasks: data.tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
    ),
    messages: data.messages.filter(
      (m) =>
        m.content.toLowerCase().includes(q) ||
        m.senderName.toLowerCase().includes(q)
    ),
    files: data.files.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.folderTag.toLowerCase().includes(q) ||
        f.notes.toLowerCase().includes(q)
    ),
  };
}

/**
 * Return enabled schedules that are due at `nowMs`.
 */
export function getDueSchedules(
  schedules: readonly KruSchedule[],
  nowMs: number
): KruSchedule[] {
  return schedules.filter((sched) => {
    if (!sched.enabled || sched.intervalMinutes <= 0) return false;
    if (typeof sched.nextRunAt === 'number') {
      return nowMs >= sched.nextRunAt;
    }
    if (typeof sched.lastRunAt === 'number') {
      return nowMs - sched.lastRunAt >= sched.intervalMinutes * 60_000;
    }
    return false;
  });
}
