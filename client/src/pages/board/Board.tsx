import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCorners, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragOverEvent, type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { FolderKanban, Plus, Search } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { useMe } from '../../context/auth';
import { useRealtime } from '../../context/realtime';
import { useToast } from '../../context/toast';
import { useProject, useTasks } from '../../lib/queries';
import type { Task, TaskStatus, User } from '../../lib/types';
import { STATUS, STATUS_ORDER, cn } from '../../lib/utils';
import { PageBody, TopBar } from '../../components/layout/AppShell';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { EmptyState, Segmented, Skeleton } from '../../components/ui/misc';
import { StatusIcon } from '../../components/ui/TaskIcons';
import { TaskCard } from './TaskCard';
import { NewTaskModal } from './TaskForm';
import { TaskSheet } from './TaskSheet';

type Columns = Record<TaskStatus, string[]>;
const isStatus = (id: unknown): id is TaskStatus => STATUS_ORDER.includes(id as TaskStatus);

const toColumns = (tasks: Task[]): Columns => {
  const cols: Columns = { todo: [], doing: [], done: [] };
  [...tasks].sort((a, b) => a.order - b.order).forEach((t) => cols[t.status].push(t._id));
  return cols;
};

/** Order value for a card placed between two neighbours. */
const orderBetween = (before?: number, after?: number) => {
  if (before !== undefined && after !== undefined) return (before + after) / 2;
  if (before !== undefined) return before + 1024;
  if (after !== undefined) return after - 1024;
  return 1024;
};

function SortableTask({ task, members, onOpen }: { task: Task; members: Map<string, User>; onOpen: () => void }) {
  const { recentChange } = useRealtime();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task._id });
  return (
    <TaskCard
      ref={setNodeRef}
      task={task}
      members={members}
      recent={recentChange(task._id)}
      dragging={isDragging}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen();
        else (listeners?.onKeyDown as ((ev: React.KeyboardEvent) => void) | undefined)?.(e);
      }}
    />
  );
}

function Column({ status, ids, tasks, members, onOpen, onAdd }: {
  status: TaskStatus;
  ids: string[];
  tasks: Map<string, Task>;
  members: Map<string, User>;
  onOpen: (id: string) => void;
  onAdd: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section className="flex min-w-[280px] flex-1 flex-col" aria-label={STATUS[status].label}>
      <div className="mb-2 flex h-8 items-center gap-2 px-1">
        <StatusIcon status={status} />
        <h2 className="text-sm font-medium text-fg">{STATUS[status].label}</h2>
        <span className="text-sm text-fg-subtle tabular">{ids.length}</span>
        <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label={`Add task to ${STATUS[status].label}`} onClick={onAdd}>
          <Plus size={15} />
        </Button>
      </div>
      <div
        ref={setNodeRef}
        className={cn('flex flex-1 flex-col gap-2 rounded-lg border border-transparent bg-subtle/60 p-2 transition-colors', isOver && 'border-accent/30 bg-accent-soft/40')}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {ids.map((id) => {
            const task = tasks.get(id);
            return task ? <SortableTask key={id} task={task} members={members} onOpen={() => onOpen(id)} /> : null;
          })}
        </SortableContext>
        {ids.length === 0 && <p className="py-6 text-center text-xs text-fg-subtle">Drop tasks here</p>}
      </div>
    </section>
  );
}

export default function Board() {
  const { projectId = '' } = useParams();
  const me = useMe();
  const qc = useQueryClient();
  const toast = useToast();
  const { isOnline } = useRealtime();
  const [params, setParams] = useSearchParams();
  const { data: project, isLoading: projectLoading, error: projectError } = useProject(projectId);
  const { data: tasks = [], isLoading } = useTasks(projectId);

  const [filter, setFilter] = useState<'all' | 'mine'>('all');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState<TaskStatus | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  // A drop inside the same card can also fire a click; ignore that click.
  const justDropped = useRef(false);

  const team = project?.team;
  const members = useMemo(() => new Map((team?.members || []).map((m) => [m._id, m])), [team]);
  const byId = useMemo(() => new Map(tasks.map((t) => [t._id, t])), [tasks]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => (filter === 'all' || t.assignee.includes(me._id)) && (!q || t.title.toLowerCase().includes(q)));
  }, [tasks, filter, query, me._id]);

  // Local column state so cards can move between columns mid-drag; it
  // re-syncs from the server data whenever nothing is being dragged.
  const [columns, setColumns] = useState<Columns>(() => toColumns(visible));
  useEffect(() => {
    if (!activeId) setColumns(toColumns(visible));
  }, [visible, activeId]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // "c" opens the new-task form, like most issue trackers.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === 'c' && !e.metaKey && !e.ctrlKey && !['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) && !params.get('task')) {
        e.preventDefault();
        setCreating('todo');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [params]);

  const containerOf = (id: string): TaskStatus | undefined => (isStatus(id) ? id : STATUS_ORDER.find((s) => columns[s].includes(id)));

  const onDragStart = ({ active }: DragStartEvent) => setActiveId(String(active.id));

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const from = containerOf(String(active.id));
    const to = containerOf(String(over.id));
    if (!from || !to || from === to) return;
    setColumns((prev) => {
      const target = [...prev[to]];
      const overIndex = target.indexOf(String(over.id));
      target.splice(overIndex >= 0 ? overIndex : target.length, 0, String(active.id));
      return { ...prev, [from]: prev[from].filter((id) => id !== active.id), [to]: target };
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const id = String(active.id);
    const task = byId.get(id);
    const status = containerOf(id);
    setActiveId(null);
    justDropped.current = true;
    window.setTimeout(() => { justDropped.current = false; }, 0);
    if (!over || !task || !status) return;

    let items = columns[status];
    const overId = String(over.id);
    if (!isStatus(overId) && items.includes(overId)) {
      items = arrayMove(items, items.indexOf(id), items.indexOf(overId));
    }
    const index = items.indexOf(id);
    const before = byId.get(items[index - 1])?.order;
    const after = byId.get(items[index + 1])?.order;
    if (task.status === status && toColumns(visible)[status].indexOf(id) === index) return;

    const order = orderBetween(before, after);
    setColumns({ ...columns, [status]: items });
    qc.setQueryData<Task[]>(['tasks', projectId], (list) => list?.map((t) => (t._id === id ? { ...t, status, order } : t)));
    api.tasks.update(id, { status, order })
      .then(() => qc.invalidateQueries({ queryKey: ['overview'] }))
      .catch((err) => {
        toast.error('Could not move the task', errorMessage(err));
        qc.invalidateQueries({ queryKey: ['tasks', projectId] });
      });
  };

  const openTask = params.get('task');
  const sheetTask = openTask ? byId.get(openTask) : undefined;
  const online = (team?.members || []).filter((m) => isOnline(m._id));
  const activeTask = activeId ? byId.get(activeId) : undefined;

  if (projectError) {
    return (
      <>
        <TopBar crumbs={[{ label: 'Teams', to: '/teams' }, { label: 'Project' }]} />
        <PageBody>
          <EmptyState icon={FolderKanban} title="Project not available" description={errorMessage(projectError)} action={<Link to="/"><Button>Go to dashboard</Button></Link>} />
        </PageBody>
      </>
    );
  }

  return (
    <>
      <TopBar
        crumbs={[
          { label: 'Teams', to: '/teams' },
          ...(team ? [{ label: team.name, to: `/teams/${team._id}` }] : []),
          { label: project?.name ?? 'Loading' },
        ]}
        right={online.length > 0 && (
          <div className="hidden items-center gap-2 md:flex" title={`${online.map((m) => m.name).join(', ')} online`}>
            <div className="flex">
              {online.slice(0, 5).map((m, i) => (
                <span key={m._id} className="rounded-full ring-2 ring-surface" style={{ marginLeft: i ? -4 : 0 }}>
                  <Avatar user={m} size={24} online />
                </span>
              ))}
            </div>
            <span className="text-xs text-fg-muted">{online.length} online</span>
            <span className="mx-1 h-4 w-px bg-line" />
          </div>
        )}
      />
      <PageBody className="flex flex-col">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-4 md:flex-row md:items-center md:px-6">
          <div className="min-w-0 flex-1">
            {projectLoading ? <Skeleton className="h-6 w-48" /> : <h1 className="truncate text-lg font-semibold tracking-tight">{project?.name}</h1>}
            {project?.description && <p className="mt-0.5 truncate text-sm text-fg-muted">{project.description}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All tasks' }, { value: 'mine', label: 'Assigned to me' }]} />
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by title"
                className="h-8 w-44 rounded-md border border-line bg-surface pl-8 pr-2 text-sm placeholder:text-fg-subtle hover:border-line-strong focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>
            <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={() => setCreating('todo')} disabled={!team}>
              New task
              <kbd className="ml-1 rounded border border-white/25 px-1 text-2xs font-medium leading-4 text-accent-fg/80">C</kbd>
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-x-auto px-4 py-4 md:px-6">
          {isLoading || !team ? (
            <div className="flex gap-4">{STATUS_ORDER.map((s) => <Skeleton key={s} className="h-80 min-w-[280px] flex-1" />)}</div>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
              <div className="flex min-h-full gap-4">
                {STATUS_ORDER.map((status) => (
                  <Column
                    key={status}
                    status={status}
                    ids={columns[status]}
                    tasks={byId}
                    members={members}
                    onOpen={(id) => !justDropped.current && setParams({ task: id })}
                    onAdd={() => setCreating(status)}
                  />
                ))}
              </div>
              <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}>
                {activeTask && <TaskCard task={activeTask} members={members} overlay />}
              </DragOverlay>
            </DndContext>
          )}
        </div>
      </PageBody>

      {creating && team && <NewTaskModal projectId={projectId} members={team.members} status={creating} onClose={() => setCreating(null)} />}
      {sheetTask && team && project && (
        <TaskSheet key={sheetTask._id} task={sheetTask} team={team} projectName={project.name} onClose={() => setParams({})} />
      )}
    </>
  );
}
