import type { TaskPriority, TaskStatus } from '../../lib/types';
import { PRIORITY, STATUS } from '../../lib/utils';

/** Status as a ring that fills: empty, half, full with a check. */
export function StatusIcon({ status, size = 14 }: { status: TaskStatus; size?: number }) {
  const label = STATUS[status].label;
  if (status === 'done') {
    return (
      <svg width={size} height={size} viewBox="0 0 14 14" aria-label={label} className="shrink-0 text-success">
        <circle cx="7" cy="7" r="6.25" fill="currentColor" />
        <path d="M4.3 7.2l1.8 1.8 3.6-3.8" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (status === 'doing') {
    return (
      <svg width={size} height={size} viewBox="0 0 14 14" aria-label={label} className="shrink-0 text-warning">
        <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M7 3.5a3.5 3.5 0 010 7z" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-label={label} className="shrink-0 text-fg-subtle">
      <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.4 1.6" />
    </svg>
  );
}

/** Priority as signal bars; urgent is a filled square with "!". */
export function PriorityIcon({ priority, size = 14 }: { priority: TaskPriority; size?: number }) {
  const label = `${PRIORITY[priority].label} priority`;
  if (priority === 'urgent') {
    return (
      <svg width={size} height={size} viewBox="0 0 14 14" aria-label={label} className="shrink-0 text-danger">
        <rect x="1" y="1" width="12" height="12" rx="3" fill="currentColor" />
        <path d="M7 3.8v4M7 10.1v.1" stroke="white" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  const filled = { high: 3, medium: 2, low: 1 }[priority];
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-label={label} className="shrink-0 text-fg-muted">
      {[0, 1, 2].map((i) => (
        <rect key={i} x={1.5 + i * 4} y={9 - i * 3} width="3" height={4 + i * 3} rx="1" fill="currentColor" opacity={i < filled ? 1 : 0.25} />
      ))}
    </svg>
  );
}
