import { Link } from 'react-router-dom';
import type { Activity } from '../../lib/types';
import { relativeTime } from '../../lib/utils';
import { Avatar } from '../ui/Avatar';

function Describe({ a }: { a: Activity }) {
  const task = a.task && <span className="font-medium text-fg">{a.task.title}</span>;
  const project = a.project && <span className="font-medium text-fg">{a.project.name}</span>;
  switch (a.type) {
    case 'task.moved':
      return <>moved {task} to <span className="font-medium text-fg">{a.meta.to}</span></>;
    case 'task.created':
      return <>created {task}</>;
    case 'task.updated':
      return a.meta.fields?.length === 1 && a.meta.fields[0] === 'dueDate'
        ? <>changed the due date of {task}</>
        : a.meta.fields?.length === 1 && a.meta.fields[0] === 'assignee'
          ? <>changed who is assigned to {task}</>
          : <>updated {task}</>;
    case 'task.deleted':
      return <>deleted {task}</>;
    case 'project.created':
      return <>created the project {project}</>;
    case 'project.updated':
      return <>renamed or edited {project}</>;
    case 'project.deleted':
      return <>deleted the project {project}</>;
    case 'member.added':
      return <>added <span className="font-medium text-fg">{a.meta.name}</span> to the team</>;
    case 'member.removed':
      return <>removed <span className="font-medium text-fg">{a.meta.name}</span> from the team</>;
    case 'team.created':
      return <>created the team</>;
    default:
      return <>made a change</>;
  }
}

export function ActivityFeed({ items, empty = 'Nothing has happened yet.' }: { items: Activity[]; empty?: string }) {
  if (!items.length) return <p className="px-4 py-10 text-center text-sm text-fg-subtle">{empty}</p>;
  return (
    <ol className="relative px-4 py-2">
      {items.map((a, i) => (
        <li key={a._id} className="relative flex gap-3 py-2.5">
          {i < items.length - 1 && <span className="absolute left-[11px] top-9 bottom-[-6px] w-px bg-line" aria-hidden />}
          <Avatar user={a.actor} size={24} />
          <div className="min-w-0 flex-1 text-sm leading-snug text-fg-muted">
            <p>
              <span className="font-medium text-fg">{a.actor.name}</span> <Describe a={a} />
            </p>
            <p className="mt-0.5 text-xs text-fg-subtle">
              {a.project && a.type !== 'project.deleted' && a.type !== 'project.created' ? (
                <>
                  <Link to={`/projects/${a.project.id}`} className="hover:text-fg-muted">{a.project.name}</Link>
                  <span className="mx-1">·</span>
                </>
              ) : null}
              {relativeTime(a.createdAt)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
