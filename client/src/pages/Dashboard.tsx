import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ListTodo } from 'lucide-react';
import { useMe } from '../context/auth';
import { useRealtime } from '../context/realtime';
import { useOverview, useTeams } from '../lib/queries';
import type { User } from '../lib/types';
import { cn, dueInfo, greeting } from '../lib/utils';
import { PageBody, TopBar } from '../components/layout/AppShell';
import { ActivityFeed } from '../components/shared/ActivityFeed';
import { AvatarStack } from '../components/ui/Avatar';
import { Card, CardHeader, EmptyState, PageHeader, Progress, Skeleton } from '../components/ui/misc';
import { PriorityIcon, StatusIcon } from '../components/ui/TaskIcons';

function Stat({ label, value, caption, tone }: { label: string; value: React.ReactNode; caption?: React.ReactNode; tone?: 'danger' }) {
  return (
    <Card className="px-4 py-3.5">
      <p className="text-xs font-medium text-fg-muted">{label}</p>
      <p className={cn('mt-1.5 text-2xl font-semibold tracking-tight tabular', tone === 'danger' ? 'text-danger' : 'text-fg')}>{value}</p>
      {caption && <div className="mt-1 text-xs text-fg-subtle">{caption}</div>}
    </Card>
  );
}

export default function Dashboard() {
  const me = useMe();
  const { data, isLoading } = useOverview();
  const { data: teams } = useTeams();
  const { isOnline } = useRealtime();

  const teammates = new Map<string, User>();
  (teams || []).forEach((t) => t.members.forEach((m) => m._id !== me._id && teammates.set(m._id, m)));
  const onlineMates = [...teammates.values()].filter((m) => isOnline(m._id));
  const c = data?.counts;

  return (
    <>
      <TopBar crumbs={[{ label: 'Dashboard' }]} />
      <PageBody>
        <div className="mx-auto max-w-6xl px-4 py-8 md:px-8">
          <PageHeader
            title={`${greeting()}, ${me.name.split(' ')[0]}`}
            description={c ? `${c.todo + c.doing} open tasks across ${c.projects} projects in ${c.teams} ${c.teams === 1 ? 'team' : 'teams'}.` : 'Loading your workspace...'}
          />

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {c ? (
              <>
                <Stat label="Open tasks" value={c.todo + c.doing} caption={`${c.doing} in progress`} />
                <Stat label="Completed this week" value={c.doneThisWeek} caption={`${c.done} done in total`} />
                <Stat label="Overdue" value={c.overdue} tone={c.overdue ? 'danger' : undefined} caption={c.overdue ? 'Past their due date' : 'Nothing late'} />
                <Stat
                  label="Teammates online"
                  value={onlineMates.length}
                  caption={onlineMates.length ? <AvatarStack users={onlineMates} size={22} max={5} /> : `of ${teammates.size}`}
                />
              </>
            ) : (
              [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[92px]" />)
            )}
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card>
                <CardHeader title="Assigned to me" subtitle="Open tasks, soonest due first" />
                {isLoading ? (
                  <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-8" />)}</div>
                ) : data?.myTasks.length ? (
                  <ul className="divide-y divide-line">
                    {data.myTasks.map((t) => {
                      const due = dueInfo(t.dueDate);
                      return (
                        <li key={t._id}>
                          <Link to={`/projects/${t.projectId}?task=${t._id}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-subtle/60">
                            <StatusIcon status={t.status} />
                            <span className="min-w-0 flex-1 truncate text-sm text-fg">{t.title}</span>
                            <span className="hidden truncate text-xs text-fg-subtle sm:block">{t.projectName}</span>
                            <PriorityIcon priority={t.priority} />
                            <span className={cn('w-20 text-right text-xs tabular', due?.overdue ? 'font-medium text-danger' : 'text-fg-muted')}>{due?.label ?? ''}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <EmptyState icon={CheckCircle2} title="You are all caught up" description="Nothing open is assigned to you right now." />
                )}
              </Card>

              <Card>
                <CardHeader title="Projects" subtitle="Share of tasks done" action={<Link to="/teams" className="text-xs font-medium text-fg-muted hover:text-fg">All teams</Link>} />
                {data?.projects.length ? (
                  <ul className="divide-y divide-line">
                    {data.projects.map((p) => {
                      const ratio = p.total ? p.done / p.total : 0;
                      return (
                        <li key={p._id}>
                          <Link to={`/projects/${p._id}`} className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1.5 px-4 py-3 transition-colors hover:bg-subtle/60 sm:grid-cols-[1.2fr_1fr_auto]">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-fg">{p.name}</p>
                              <p className="truncate text-xs text-fg-subtle">{p.teamName}</p>
                            </div>
                            <div className="col-span-2 flex items-center gap-3 sm:col-span-1">
                              <Progress value={ratio} />
                              <span className="w-9 text-right text-xs text-fg-muted tabular">{Math.round(ratio * 100)}%</span>
                            </div>
                            <span className="row-start-1 flex w-14 items-center justify-end gap-1 text-xs text-fg-subtle sm:col-start-3 tabular">
                              {p.done}/{p.total}
                              <ArrowRight size={14} className="opacity-0 transition-opacity group-hover:opacity-100" />
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  !isLoading && <EmptyState icon={ListTodo} title="No projects yet" description="Create a team, then add a project to start planning." />
                )}
              </Card>
            </div>

            <Card className="h-fit">
              <CardHeader
                title="Activity"
                subtitle="Across all your teams"
                action={
                  <span className="inline-flex items-center gap-1.5 text-xs text-fg-subtle">
                    <span className="h-1.5 w-1.5 rounded-full bg-success" /> Live
                  </span>
                }
              />
              {data ? <ActivityFeed items={data.activity.slice(0, 12)} /> : <div className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}</div>}
            </Card>
          </div>
        </div>
      </PageBody>
    </>
  );
}
