import type { TaskPriority, TaskStatus } from './types';

export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

export const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

// Muted avatar fills; picked from the name so a person keeps one colour.
const AVATAR_FILLS = ['#6366F1', '#0EA5E9', '#14B8A6', '#22C55E', '#F59E0B', '#EF4444', '#EC4899', '#8B5CF6', '#64748B'];
export const avatarFill = (seed = '') => {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_FILLS[h % AVATAR_FILLS.length];
};

export const STATUS: Record<TaskStatus, { label: string }> = {
  todo: { label: 'To do' },
  doing: { label: 'In progress' },
  done: { label: 'Done' },
};
export const STATUS_ORDER: TaskStatus[] = ['todo', 'doing', 'done'];

export const PRIORITY: Record<TaskPriority, { label: string; rank: number }> = {
  urgent: { label: 'Urgent', rank: 0 },
  high: { label: 'High', rank: 1 },
  medium: { label: 'Medium', rank: 2 },
  low: { label: 'Low', rank: 3 },
};
export const PRIORITY_ORDER: TaskPriority[] = ['urgent', 'high', 'medium', 'low'];

const DAY = 864e5;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export function relativeTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.round(diff / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Due date label and whether it is overdue / due soon. */
export function dueInfo(iso?: string | null) {
  if (!iso) return null;
  const due = startOfDay(new Date(iso));
  const days = Math.round((due.getTime() - startOfDay(new Date()).getTime()) / DAY);
  const label =
    days === 0 ? 'Today'
      : days === 1 ? 'Tomorrow'
        : days === -1 ? 'Yesterday'
          : due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return { label, overdue: days < 0, soon: days >= 0 && days <= 2 };
}

export const toDateInput = (iso?: string | null) => (iso ? new Date(iso).toISOString().slice(0, 10) : '');

export function dayLabel(iso: string) {
  const days = Math.round((startOfDay(new Date()).getTime() - startOfDay(new Date(iso)).getTime()) / DAY);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return new Date(iso).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

export const clockTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}
