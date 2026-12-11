import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Trash2, Users, X } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { useMe } from '../../context/auth';
import { useRealtime } from '../../context/realtime';
import { useToast } from '../../context/toast';
import type { Task, TaskPriority, TaskStatus, Team, User } from '../../lib/types';
import { PRIORITY, PRIORITY_ORDER, STATUS, STATUS_ORDER, relativeTime, toDateInput } from '../../lib/utils';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Field';
import { ConfirmDialog } from '../../components/ui/Modal';
import { PriorityIcon, StatusIcon } from '../../components/ui/TaskIcons';
import { AssigneePicker } from './AssigneePicker';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_1fr] items-start gap-3 py-1.5">
      <span className="pt-2 text-sm text-fg-muted">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Side panel for one task. Every field saves on change; others see it live. */
export function TaskSheet({ task, team, projectName, onClose }: { task: Task; team: Team; projectName: string; onClose: () => void }) {
  const me = useMe();
  const qc = useQueryClient();
  const toast = useToast();
  const { recentChange, isOnline } = useRealtime();
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Pull in edits made by someone else while the panel is open.
  const [synced, setSynced] = useState({ title: task.title, description: task.description ?? '' });
  if (synced.title !== task.title || synced.description !== (task.description ?? '')) {
    setSynced({ title: task.title, description: task.description ?? '' });
    setTitle(task.title);
    setDescription(task.description ?? '');
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const save = async (patch: Partial<Task>) => {
    qc.setQueryData<Task[]>(['tasks', task.projectId], (list) => list?.map((t) => (t._id === task._id ? { ...t, ...patch } : t)));
    try {
      await api.tasks.update(task._id, patch);
      qc.invalidateQueries({ queryKey: ['overview'] });
    } catch (err) {
      toast.error('Could not save the change', errorMessage(err));
      qc.invalidateQueries({ queryKey: ['tasks', task.projectId] });
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await api.tasks.remove(task._id);
      qc.setQueryData<Task[]>(['tasks', task.projectId], (list) => list?.filter((t) => t._id !== task._id));
      toast.success('Task deleted');
      onClose();
    } catch (err) {
      toast.error('Could not delete the task', errorMessage(err));
      setDeleting(false);
    }
  };

  const creator: User | undefined = team.members.find((m) => m._id === task.createdBy);
  const canDelete = team.createdBy === me._id || task.createdBy === me._id;
  const recent = recentChange(task._id);
  const assignees = team.members.filter((m) => task.assignee.includes(m._id));

  return createPortal(
    <div className="fixed inset-0 z-[90] bg-black/10 dark:bg-black/40" onMouseDown={onClose}>
      <aside
        className="absolute inset-y-0 right-0 flex w-full max-w-[460px] flex-col border-l border-line bg-surface shadow-pop"
        onMouseDown={(e) => e.stopPropagation()}
        aria-label={`Task: ${task.title}`}
      >
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-4">
          <StatusIcon status={task.status} />
          <span className="truncate text-sm text-fg-muted">{projectName}</span>
          <div className="ml-auto flex items-center gap-1">
            {canDelete && (
              <Button variant="ghost" size="icon-sm" aria-label="Delete task" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={15} />
              </Button>
            )}
            <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}>
              <X size={16} />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {recent && (
            <div className="mb-4 flex items-center gap-2 rounded-md border border-accent/30 bg-accent-soft px-3 py-2 text-xs text-accent-text">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              {recent.name} {recent.verb} just now
            </div>
          )}

          <textarea
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title.trim() && title !== task.title && save({ title: title.trim() })}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), e.currentTarget.blur())}
            rows={1}
            className="w-full resize-none rounded-md border border-transparent bg-transparent px-1 py-0.5 text-lg font-semibold leading-snug text-fg [field-sizing:content] hover:border-line focus:border-accent focus:outline-none"
            aria-label="Title"
          />

          <div className="mt-4">
            <Row label="Status">
              <div className="flex items-center gap-2">
                <StatusIcon status={task.status} />
                <Select className="flex-1" value={task.status} onChange={(e) => save({ status: e.target.value as TaskStatus })}>
                  {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
                </Select>
              </div>
            </Row>
            <Row label="Priority">
              <div className="flex items-center gap-2">
                <PriorityIcon priority={task.priority} />
                <Select className="flex-1" value={task.priority} onChange={(e) => save({ priority: e.target.value as TaskPriority })}>
                  {PRIORITY_ORDER.map((p) => <option key={p} value={p}>{PRIORITY[p].label}</option>)}
                </Select>
              </div>
            </Row>
            <Row label="Due date">
              <div className="flex items-center gap-2">
                <CalendarDays size={14} className="shrink-0 text-fg-subtle" />
                <Input type="date" className="flex-1" value={toDateInput(task.dueDate)} onChange={(e) => save({ dueDate: e.target.value || null })} />
              </div>
            </Row>
            <Row label="Assignees">
              <div className="flex items-start gap-2 pt-1">
                <Users size={14} className="mt-1.5 shrink-0 text-fg-subtle" />
                <div className="min-w-0 flex-1">
                  <AssigneePicker members={team.members} value={task.assignee} onChange={(assignee) => save({ assignee })} />
                </div>
              </div>
            </Row>
          </div>

          <div className="mt-6">
            <p className="mb-2 text-sm font-medium text-fg">Description</p>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => description !== (task.description ?? '') && save({ description })}
              placeholder="Add a description"
              className="min-h-[140px] w-full resize-none [field-sizing:content] rounded-md border border-line bg-surface px-3 py-2 text-sm leading-relaxed text-fg placeholder:text-fg-subtle hover:border-line-strong focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          {assignees.length > 0 && (
            <div className="mt-6">
              <p className="mb-2 text-sm font-medium text-fg">Working on this</p>
              <ul className="space-y-2">
                {assignees.map((m) => (
                  <li key={m._id} className="flex items-center gap-2.5">
                    <Avatar user={m} size={26} online={isOnline(m._id)} />
                    <span className="text-sm">{m.name}</span>
                    <span className="text-xs text-fg-subtle">{isOnline(m._id) ? 'Online' : 'Offline'}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-line px-5 py-3 text-xs text-fg-subtle">
          Created {relativeTime(task.createdAt)}
          {creator && <> by {creator.name}</>}
          {task.updatedAt && <> · Updated {relativeTime(task.updatedAt)}</>}
        </div>
      </aside>

      {confirmDelete && (
        <div onMouseDown={(e) => e.stopPropagation()}>
          <ConfirmDialog
            title="Delete this task?"
            description={`"${task.title}" will be removed from the board for everyone. It cannot be undone.`}
            confirmLabel="Delete task"
            loading={deleting}
            onClose={() => setConfirmDelete(false)}
            onConfirm={remove}
          />
        </div>
      )}
    </div>,
    document.body,
  );
}
