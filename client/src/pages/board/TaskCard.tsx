import { forwardRef, type HTMLAttributes } from 'react';
import { AlignLeft, CalendarDays } from 'lucide-react';
import type { Task, User } from '../../lib/types';
import { cn, dueInfo } from '../../lib/utils';
import { AvatarStack } from '../../components/ui/Avatar';
import { PriorityIcon } from '../../components/ui/TaskIcons';

interface TaskCardProps extends HTMLAttributes<HTMLDivElement> {
  task: Task;
  members: Map<string, User>;
  recent?: { name: string; verb: string };
  dragging?: boolean;
  overlay?: boolean;
}

export const TaskCard = forwardRef<HTMLDivElement, TaskCardProps>(function TaskCard(
  { task, members, recent, dragging, overlay, className, ...rest },
  ref,
) {
  const due = dueInfo(task.dueDate);
  const people = task.assignee.map((id) => members.get(id)).filter((u): u is User => !!u);
  const done = task.status === 'done';

  return (
    <div
      ref={ref}
      className={cn(
        'group cursor-grab select-none rounded-lg border border-line bg-surface p-3 shadow-card transition-[border-color,opacity] hover:border-line-strong active:cursor-grabbing',
        dragging && 'opacity-40',
        overlay && 'rotate-[1.5deg] cursor-grabbing border-line-strong shadow-pop',
        recent && 'animate-flash',
        className,
      )}
      {...rest}
    >
      <p className={cn('line-clamp-2 text-sm font-medium leading-snug', done ? 'text-fg-muted' : 'text-fg')}>{task.title}</p>

      {recent && (
        <p className="mt-1.5 text-xs text-accent-text">
          {recent.name} {recent.verb}
        </p>
      )}

      <div className="mt-3 flex items-center gap-2">
        <PriorityIcon priority={task.priority} />
        {due && !done && (
          <span className={cn('inline-flex items-center gap-1 rounded border px-1.5 py-px text-2xs font-medium tabular', due.overdue ? 'border-danger/30 bg-danger/5 text-danger' : due.soon ? 'border-line text-fg' : 'border-line text-fg-muted')}>
            <CalendarDays size={11} strokeWidth={2} />
            {due.label}
          </span>
        )}
        {task.description && <AlignLeft size={13} className="text-fg-subtle" aria-label="Has a description" />}
        <span className="ml-auto">{people.length > 0 && <AvatarStack users={people} size={20} max={3} />}</span>
      </div>
    </div>
  );
});
