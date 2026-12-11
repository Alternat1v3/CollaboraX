import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { FolderKanban, MoreHorizontal, Pencil, Plus, Trash2, UserMinus, UserPlus, Users } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useMe } from '../context/auth';
import { useRealtime } from '../context/realtime';
import { useToast } from '../context/toast';
import { useOverview, useTeamProjects, useTeams } from '../lib/queries';
import type { Project, Team as TeamT, User } from '../lib/types';
import { relativeTime } from '../lib/utils';
import { PageBody, TopBar } from '../components/layout/AppShell';
import { ActivityFeed } from '../components/shared/ActivityFeed';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Field, Input, Textarea } from '../components/ui/Field';
import { ConfirmDialog, Modal } from '../components/ui/Modal';
import { Badge, Card, CardHeader, EmptyState, PageHeader, Progress, Skeleton } from '../components/ui/misc';

function ProjectModal({ teamId, project, onClose }: { teamId: string; project?: Project; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState(project?.name ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (project) await api.projects.update(project._id, { name, description });
      else await api.projects.create({ teamId, name, description });
      qc.invalidateQueries({ queryKey: ['projects', teamId] });
      qc.invalidateQueries({ queryKey: ['overview'] });
      toast.success(project ? 'Project updated' : 'Project created');
      onClose();
    } catch (err) {
      toast.error('Could not save the project', errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={project ? 'Edit project' : 'New project'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name" htmlFor="p-name">
          <Input id="p-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Mobile App 2.0" required />
        </Field>
        <Field label="Description" htmlFor="p-desc" hint="Optional. Shown on the project card.">
          <Textarea id="p-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={busy} disabled={!name.trim()}>{project ? 'Save changes' : 'Create project'}</Button>
        </div>
      </form>
    </Modal>
  );
}

function AddMemberModal({ team, onClose }: { team: TeamT; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.teams.addMember(team._id, email);
      qc.setQueryData<TeamT[]>(['teams'], (list) => list?.map((t) => (t._id === team._id ? res.team : t)));
      toast.success('Member added', `${email} can now see ${team.name}.`);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title="Add a member" description="They need a CollaboraX account with this email." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email" htmlFor="m-email">
          <Input id="m-email" type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" required />
        </Field>
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={busy}>Add member</Button>
        </div>
      </form>
    </Modal>
  );
}

type Pending =
  | { kind: 'project-edit'; project?: Project }
  | { kind: 'project-delete'; project: Project }
  | { kind: 'member-add' }
  | { kind: 'member-remove'; member: User }
  | { kind: 'team-delete' }
  | null;

export default function Team() {
  const { teamId = '' } = useParams();
  const me = useMe();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const { isOnline } = useRealtime();
  const { data: teams, isLoading: teamsLoading } = useTeams();
  const { data: projects, isLoading } = useTeamProjects(teamId);
  const { data: overview } = useOverview();
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);

  const team = teams?.find((t) => t._id === teamId);
  if (!team) {
    return (
      <>
        <TopBar crumbs={[{ label: 'Teams', to: '/teams' }, { label: teamsLoading ? 'Loading' : 'Not found' }]} />
        <PageBody>
          {teamsLoading ? <div className="p-8"><Skeleton className="h-40" /></div> : (
            <EmptyState icon={Users} title="Team not found" description="It may have been deleted, or you were removed from it." action={<Link to="/teams"><Button>Back to teams</Button></Link>} />
          )}
        </PageBody>
      </>
    );
  }

  const isOwner = team.createdBy === me._id;
  const members = [...team.members].sort((a, b) => Number(isOnline(b._id)) - Number(isOnline(a._id)) || a.name.localeCompare(b.name));
  const activity = (overview?.activity || []).filter((a) => a.team === team._id);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      setPending(null);
    } catch (err) {
      toast.error('That did not work', errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <TopBar crumbs={[{ label: 'Teams', to: '/teams' }, { label: team.name }]} />
      <PageBody>
        <div className="mx-auto max-w-6xl px-4 py-8 md:px-8">
          <PageHeader
            title={team.name}
            description={`${team.members.length} members · ${projects?.length ?? 0} projects`}
            actions={isOwner && (
              <>
                <Button icon={<UserPlus size={16} />} onClick={() => setPending({ kind: 'member-add' })}>Add member</Button>
                <Button variant="primary" icon={<Plus size={16} />} onClick={() => setPending({ kind: 'project-edit' })}>New project</Button>
              </>
            )}
          />

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              {isLoading ? (
                <div className="grid gap-4 sm:grid-cols-2">{[0, 1].map((i) => <Skeleton key={i} className="h-40" />)}</div>
              ) : projects?.length ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {projects.map((p) => {
                    const counts = p.counts ?? { total: 0, todo: 0, doing: 0, done: 0 };
                    const ratio = counts.total ? counts.done / counts.total : 0;
                    return (
                      <Card key={p._id} className="relative flex flex-col p-4 transition-colors hover:border-line-strong">
                        <div className="flex items-start gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-subtle text-fg-muted">
                            <FolderKanban size={16} strokeWidth={1.75} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <Link to={`/projects/${p._id}`} className="block truncate text-sm font-semibold after:absolute after:inset-0">{p.name}</Link>
                            <p className="text-xs text-fg-subtle">Updated {relativeTime(p.updatedAt || p.createdAt)}</p>
                          </div>
                          {isOwner && (
                            <div className="relative z-10">
                              <Button variant="ghost" size="icon-sm" aria-label="Project actions" onClick={() => setMenu(menu === p._id ? null : p._id)}>
                                <MoreHorizontal size={16} />
                              </Button>
                              {menu === p._id && (
                                <div className="absolute right-0 top-8 w-40 rounded-md border border-line bg-surface p-1 shadow-pop" onMouseLeave={() => setMenu(null)}>
                                  <button className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-subtle" onClick={() => { setMenu(null); setPending({ kind: 'project-edit', project: p }); }}>
                                    <Pencil size={14} /> Edit
                                  </button>
                                  <button className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm text-danger hover:bg-danger/10" onClick={() => { setMenu(null); setPending({ kind: 'project-delete', project: p }); }}>
                                    <Trash2 size={14} /> Delete
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                        <p className="mt-3 line-clamp-2 min-h-[40px] text-sm text-fg-muted">{p.description || 'No description.'}</p>
                        <div className="mt-4 flex items-center gap-3">
                          <Progress value={ratio} />
                          <span className="text-xs text-fg-muted tabular">{Math.round(ratio * 100)}%</span>
                        </div>
                        <div className="mt-3 flex gap-4 text-xs text-fg-subtle tabular">
                          <span>{counts.todo} to do</span>
                          <span>{counts.doing} in progress</span>
                          <span>{counts.done} done</span>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              ) : (
                <Card>
                  <EmptyState
                    icon={FolderKanban}
                    title="No projects in this team"
                    description={isOwner ? 'Create the first project and add tasks to its board.' : 'The team owner has not created a project yet.'}
                    action={isOwner && <Button variant="primary" icon={<Plus size={16} />} onClick={() => setPending({ kind: 'project-edit' })}>New project</Button>}
                  />
                </Card>
              )}
            </div>

            <div className="space-y-6">
              <Card>
                <CardHeader title="Members" subtitle={`${team.members.filter((m) => isOnline(m._id)).length} online now`} />
                <ul className="divide-y divide-line">
                  {members.map((m) => (
                    <li key={m._id} className="group flex items-center gap-3 px-4 py-2.5">
                      <Avatar user={m} size={30} online={isOnline(m._id)} />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                          {m.name}
                          {m._id === me._id && <span className="text-xs font-normal text-fg-subtle">(you)</span>}
                        </p>
                        <p className="truncate text-xs text-fg-subtle">{m.email}</p>
                      </div>
                      {m._id === team.createdBy && <Badge>Owner</Badge>}
                      {isOwner && m._id !== team.createdBy && (
                        <Button variant="ghost" size="icon-sm" className="opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label={`Remove ${m.name}`} onClick={() => setPending({ kind: 'member-remove', member: m })}>
                          <UserMinus size={15} />
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </Card>

              <Card>
                <CardHeader title="Recent activity" />
                <ActivityFeed items={activity.slice(0, 8)} empty="No activity in this team yet." />
              </Card>

              {isOwner && (
                <button className="flex items-center gap-2 text-sm text-fg-subtle hover:text-danger" onClick={() => setPending({ kind: 'team-delete' })}>
                  <Trash2 size={14} /> Delete this team
                </button>
              )}
            </div>
          </div>
        </div>
      </PageBody>

      {pending?.kind === 'project-edit' && <ProjectModal teamId={team._id} project={pending.project} onClose={() => setPending(null)} />}
      {pending?.kind === 'member-add' && <AddMemberModal team={team} onClose={() => setPending(null)} />}
      {pending?.kind === 'project-delete' && (
        <ConfirmDialog
          title={`Delete ${pending.project.name}?`}
          description={`This deletes the project and all ${pending.project.counts?.total ?? 0} of its tasks for everyone in ${team.name}. It cannot be undone.`}
          confirmLabel="Delete project"
          loading={busy}
          onClose={() => setPending(null)}
          onConfirm={() => run(async () => {
            await api.projects.remove(pending.project._id);
            qc.invalidateQueries({ queryKey: ['projects', team._id] });
            qc.invalidateQueries({ queryKey: ['overview'] });
          }, 'Project deleted')}
        />
      )}
      {pending?.kind === 'member-remove' && (
        <ConfirmDialog
          title={`Remove ${pending.member.name}?`}
          description={`${pending.member.name} will lose access to ${team.name} and its projects. Their tasks stay assigned until you change them.`}
          confirmLabel="Remove member"
          loading={busy}
          onClose={() => setPending(null)}
          onConfirm={() => run(async () => {
            const res = await api.teams.removeMember(team._id, pending.member._id);
            qc.setQueryData<TeamT[]>(['teams'], (list) => list?.map((t) => (t._id === team._id ? res.team : t)));
          }, 'Member removed')}
        />
      )}
      {pending?.kind === 'team-delete' && (
        <ConfirmDialog
          title={`Delete ${team.name}?`}
          description="Every project, task and activity entry in this team is deleted for all members. It cannot be undone."
          confirmLabel="Delete team"
          loading={busy}
          onClose={() => setPending(null)}
          onConfirm={() => run(async () => {
            await api.teams.remove(team._id);
            qc.setQueryData<TeamT[]>(['teams'], (list) => list?.filter((t) => t._id !== team._id));
            qc.invalidateQueries({ queryKey: ['overview'] });
            navigate('/teams');
          }, 'Team deleted')}
        />
      )}
    </>
  );
}
