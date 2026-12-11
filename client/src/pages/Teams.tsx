import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Users } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useMe } from '../context/auth';
import { useRealtime } from '../context/realtime';
import { useToast } from '../context/toast';
import { useOverview, useTeams } from '../lib/queries';
import type { Team } from '../lib/types';
import { PageBody, TopBar } from '../components/layout/AppShell';
import { AvatarStack } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { Badge, Card, EmptyState, PageHeader, Skeleton } from '../components/ui/misc';

export function CreateTeamModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { team } = await api.teams.create(name);
      qc.setQueryData<Team[]>(['teams'], (list) => (list && !list.some((t) => t._id === team._id) ? [...list, team] : list));
      qc.invalidateQueries({ queryKey: ['overview'] });
      toast.success('Team created', `You own ${team.name}. Add members from the team page.`);
      onClose();
      navigate(`/teams/${team._id}`);
    } catch (err) {
      toast.error('Could not create the team', errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title="New team" description="Teams group people and the projects they work on." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Team name" htmlFor="team-name">
          <Input id="team-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Product Team" required />
        </Field>
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={busy} disabled={!name.trim()}>Create team</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function Teams() {
  const me = useMe();
  const { data: teams, isLoading } = useTeams();
  const { data: overview } = useOverview();
  const { onlineCount } = useRealtime();
  const [creating, setCreating] = useState(false);

  return (
    <>
      <TopBar crumbs={[{ label: 'Teams' }]} />
      <PageBody>
        <div className="mx-auto max-w-6xl px-4 py-8 md:px-8">
          <PageHeader
            title="Teams"
            description="Everyone you work with, grouped by team."
            actions={<Button variant="primary" icon={<Plus size={16} />} onClick={() => setCreating(true)}>New team</Button>}
          />

          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-36" />)}</div>
          ) : teams?.length ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {teams.map((team) => {
                const projects = (overview?.projects || []).filter((p) => p.teamId === team._id);
                const open = projects.reduce((n, p) => n + (p.total - p.done), 0);
                const online = onlineCount(team.members.map((m) => m._id));
                return (
                  <Link key={team._id} to={`/teams/${team._id}`} className="group">
                    <Card className="h-full p-4 transition-colors group-hover:border-line-strong">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="truncate text-base font-semibold">{team.name}</h2>
                        <Badge tone={team.createdBy === me._id ? 'accent' : 'neutral'}>{team.createdBy === me._id ? 'Owner' : 'Member'}</Badge>
                      </div>
                      <p className="mt-1 text-sm text-fg-muted">
                        {projects.length} {projects.length === 1 ? 'project' : 'projects'} · {open} open {open === 1 ? 'task' : 'tasks'}
                      </p>
                      <div className="mt-6 flex items-center justify-between">
                        <AvatarStack users={team.members} size={26} max={5} />
                        <span className="flex items-center gap-1.5 text-xs text-fg-subtle">
                          <span className={online ? 'h-1.5 w-1.5 rounded-full bg-success' : 'h-1.5 w-1.5 rounded-full bg-line-strong'} />
                          {online} of {team.members.length} online
                        </span>
                      </div>
                    </Card>
                  </Link>
                );
              })}
            </div>
          ) : (
            <Card>
              <EmptyState
                icon={Users}
                title="You are not in a team yet"
                description="Create a team to start projects, or ask a team owner to add you by your email."
                action={<Button variant="primary" icon={<Plus size={16} />} onClick={() => setCreating(true)}>New team</Button>}
              />
            </Card>
          )}
        </div>
      </PageBody>
      {creating && <CreateTeamModal onClose={() => setCreating(false)} />}
    </>
  );
}
