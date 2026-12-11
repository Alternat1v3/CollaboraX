import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '../../lib/api';
import { useToast } from '../../context/toast';
import type { Task, TaskPriority, TaskStatus, User } from '../../lib/types';
import { PRIORITY, PRIORITY_ORDER, STATUS, STATUS_ORDER } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { Field, Input, Select, Textarea } from '../../components/ui/Field';
import { Modal } from '../../components/ui/Modal';
import { AssigneePicker } from './AssigneePicker';

export function NewTaskModal({ projectId, members, status, onClose }: { projectId: string; members: User[]; status: TaskStatus; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState({ title: '', description: '', status, priority: 'medium' as TaskPriority, dueDate: '', assignee: [] as string[] });
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { task } = await api.tasks.create({ ...form, projectId, dueDate: form.dueDate || undefined });
      qc.setQueryData<Task[]>(['tasks', projectId], (list) => (list && !list.some((t) => t._id === task._id) ? [...list, task] : list));
      qc.invalidateQueries({ queryKey: ['overview'] });
      onClose();
    } catch (err) {
      toast.error('Could not create the task', errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title="New task" onClose={onClose} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Title" htmlFor="t-title">
          <Input id="t-title" autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="What needs doing?" required />
        </Field>
        <Field label="Description" htmlFor="t-desc">
          <Textarea id="t-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} placeholder="Add detail, links or acceptance criteria" />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}>
              {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
            </Select>
          </Field>
          <Field label="Priority">
            <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })}>
              {PRIORITY_ORDER.map((p) => <option key={p} value={p}>{PRIORITY[p].label}</option>)}
            </Select>
          </Field>
          <Field label="Due date" htmlFor="t-due">
            <Input id="t-due" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          </Field>
        </div>
        <Field label="Assignees">
          <AssigneePicker members={members} value={form.assignee} onChange={(assignee) => setForm({ ...form, assignee })} />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={busy} disabled={!form.title.trim()}>Create task</Button>
        </div>
      </form>
    </Modal>
  );
}
