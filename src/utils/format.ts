import type { IssueStatus, AgentStatus, IssuePriority, ApprovalStatus } from '../api/paperclip.js';

export const STATUS_EMOJI: Record<IssueStatus, string> = {
  backlog: '⬜',
  todo: '🔵',
  in_progress: '🟡',
  in_review: '🟠',
  done: '✅',
  blocked: '🔴',
};

export const AGENT_STATUS_EMOJI: Record<AgentStatus, string> = {
  idle: '🟡',
  running: '🟢',
  paused: '⏸️',
  error: '🔴',
};

export const PRIORITY_EMOJI: Record<IssuePriority, string> = {
  low: '🔽',
  medium: '▶️',
  high: '🔼',
  critical: '🚨',
};

export const APPROVAL_STATUS_EMOJI: Record<ApprovalStatus, string> = {
  pending: '⏳',
  approved: '✅',
  rejected: '❌',
  revision_requested: '📝',
};

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export function budgetBar(spent: number, total: number): string {
  if (total === 0) return 'no budget set';
  const pct = Math.min(100, Math.round((spent / total) * 100));
  const filled = Math.round(pct / 10);
  const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);
  return `${bar} ${pct}%`;
}

export function centsToUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/** Truncate a string to maxLen, appending … if cut */
export function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 1) + '…';
}
