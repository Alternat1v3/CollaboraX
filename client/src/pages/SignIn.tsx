import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, KanbanSquare, MessagesSquare, Radio } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../context/auth';
import { LogoMark } from '../components/Logo';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';
import { Avatar } from '../components/ui/Avatar';

const FEATURES = [
  { icon: KanbanSquare, title: 'Boards that stay in sync', text: 'Drag a card and everyone on the project sees it move.' },
  { icon: Radio, title: 'Live presence', text: 'See which teammates are online right now.' },
  { icon: Activity, title: 'Team activity feed', text: 'Every change, who made it and when, in one place.' },
  { icon: MessagesSquare, title: 'Direct messages', text: 'One-to-one chat with typing indicators and unread counts.' },
];

const DEMO = [
  { name: 'Alex Morgan', email: 'alex@example.com', role: 'Owner, Product Team' },
  { name: 'Mei Lin', email: 'mei@example.com', role: 'Designer' },
  { name: 'Daniel Brooks', email: 'daniel@example.com', role: 'Engineer' },
];

export default function SignIn() {
  const { signIn } = useAuth();
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { data: meta } = useQuery({ queryKey: ['meta'], queryFn: api.meta, retry: false });

  const login = async (email: string, password: string) => {
    const res = await api.auth.login(email, password);
    signIn(res.token, res.user);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'register') {
        await api.auth.register(form.name, form.email, form.password);
        await login(form.email, form.password);
      } else {
        await login(form.email, form.password);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const demoSignIn = async (email: string) => {
    setError('');
    setBusy(true);
    try {
      await login(email, 'demo1234');
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="grid min-h-full lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center gap-2">
          <LogoMark />
          <span className="text-[15px] font-semibold tracking-tight">CollaboraX</span>
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-2xl font-semibold tracking-tight">{mode === 'signin' ? 'Sign in to your workspace' : 'Create your account'}</h1>
          <p className="mt-1.5 text-sm text-fg-muted">
            {mode === 'signin' ? 'Welcome back. Your team is waiting.' : 'Start a team, invite people, plan the work.'}
          </p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            {mode === 'register' && (
              <Field label="Full name" htmlFor="name">
                <Input id="name" autoComplete="name" value={form.name} onChange={set('name')} required />
              </Field>
            )}
            <Field label="Email" htmlFor="email">
              <Input id="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} required />
            </Field>
            <Field label="Password" htmlFor="password" hint={mode === 'register' ? 'At least 6 characters.' : undefined}>
              <Input id="password" type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={form.password} onChange={set('password')} required minLength={mode === 'register' ? 6 : undefined} />
            </Field>

            {error && <p className="rounded-md border border-danger/20 bg-danger/5 px-3 py-2 text-sm text-danger">{error}</p>}

            <Button type="submit" variant="primary" loading={busy} className="w-full justify-center">
              {mode === 'signin' ? 'Sign in' : 'Create account'}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-fg-muted">
            {mode === 'signin' ? 'New to CollaboraX?' : 'Already have an account?'}{' '}
            <button
              type="button"
              className="font-medium text-accent-text hover:underline"
              onClick={() => {
                setMode(mode === 'signin' ? 'register' : 'signin');
                setError('');
              }}
            >
              {mode === 'signin' ? 'Create an account' : 'Sign in'}
            </button>
          </p>

          {meta?.demo && mode === 'signin' && (
            <div className="mt-8">
              <div className="mb-3 flex items-center gap-3 text-xs text-fg-subtle">
                <span className="h-px flex-1 bg-line" />
                Demo accounts
                <span className="h-px flex-1 bg-line" />
              </div>
              <div className="space-y-1.5">
                {DEMO.map((d) => (
                  <button
                    key={d.email}
                    type="button"
                    disabled={busy}
                    onClick={() => demoSignIn(d.email)}
                    className="flex w-full items-center gap-3 rounded-md border border-line bg-surface px-3 py-2 text-left transition-colors hover:bg-subtle disabled:opacity-60"
                  >
                    <Avatar user={d} size={28} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{d.name}</span>
                      <span className="block text-xs text-fg-subtle">{d.role}</span>
                    </span>
                    <span className="text-xs text-fg-subtle">Sign in</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-fg-subtle">Open two accounts in two windows to watch changes sync live.</p>
            </div>
          )}
        </div>

        <p className="text-xs text-fg-subtle">
          Built by{' '}
          <a href="https://github.com/Alternat1v3" target="_blank" rel="noreferrer" className="hover:text-fg-muted">
            Alternat1v3
          </a>
        </p>
      </div>

      <div className="hidden border-l border-line bg-subtle lg:flex lg:flex-col lg:justify-center lg:px-16">
        <div className="max-w-md">
          <p className="text-sm font-medium text-accent-text">Real-time team workspace</p>
          <h2 className="mt-2 text-2xl font-semibold leading-snug tracking-tight">
            Plan the work, see it move, and talk about it without refreshing the page.
          </h2>
          <ul className="mt-10 space-y-6">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-fg-muted shadow-card">
                  <Icon size={18} strokeWidth={1.75} />
                </span>
                <span>
                  <span className="block text-sm font-medium">{title}</span>
                  <span className="mt-0.5 block text-sm text-fg-muted">{text}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-12 text-xs text-fg-subtle">React 19, TypeScript, React Query, Socket.IO, Express and MongoDB.</p>
        </div>
      </div>
    </div>
  );
}
