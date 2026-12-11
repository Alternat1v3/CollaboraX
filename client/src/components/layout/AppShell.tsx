import { createContext, useContext, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ChevronRight, FolderKanban, Inbox, LayoutGrid, LogOut, Menu, Moon, Settings, Sun, Users, X } from 'lucide-react';
import { useAuth, useMe } from '../../context/auth';
import { useRealtime } from '../../context/realtime';
import { useTheme } from '../../context/theme';
import { useOverview, useTeams } from '../../lib/queries';
import { cn } from '../../lib/utils';
import { Logo } from '../Logo';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';

const navItem = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex h-8 items-center gap-2.5 rounded-md px-2 text-sm transition-colors',
    isActive ? 'bg-subtle font-medium text-fg' : 'text-fg-muted hover:bg-subtle hover:text-fg',
  );

function Sidebar({ onNavigate }: { onNavigate: () => void }) {
  const me = useMe();
  const { signOut } = useAuth();
  const { totalUnread } = useRealtime();
  const { data: teams } = useTeams();
  const { data: overview } = useOverview();

  return (
    <aside className="flex h-full w-60 flex-col border-r border-line bg-surface">
      <div className="flex h-12 items-center px-4">
        <Link to="/" onClick={onNavigate}>
          <Logo />
        </Link>
      </div>

      <nav className="space-y-0.5 px-2 pt-2" onClick={onNavigate}>
        <NavLink to="/" end className={navItem}>
          <LayoutGrid size={16} strokeWidth={1.75} /> Dashboard
        </NavLink>
        <NavLink to="/inbox" className={navItem}>
          <Inbox size={16} strokeWidth={1.75} /> Inbox
          {totalUnread > 0 && (
            <span className="ml-auto flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-2xs font-semibold text-accent-fg tabular">
              {totalUnread > 99 ? '99+' : totalUnread}
            </span>
          )}
        </NavLink>
        <NavLink to="/teams" end className={navItem}>
          <Users size={16} strokeWidth={1.75} /> Teams
        </NavLink>
      </nav>

      <div className="mt-5 flex-1 overflow-y-auto px-2 pb-4" onClick={onNavigate}>
        {(teams || []).map((team) => {
          const projects = (overview?.projects || []).filter((p) => p.teamId === team._id);
          return (
            <div key={team._id} className="mb-4">
              <NavLink
                to={`/teams/${team._id}`}
                className={({ isActive }) => cn('flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium uppercase tracking-wide', isActive ? 'text-fg' : 'text-fg-subtle hover:text-fg-muted')}
              >
                <span className="truncate">{team.name}</span>
              </NavLink>
              <div className="mt-0.5 space-y-0.5">
                {projects.map((p) => (
                  <NavLink key={p._id} to={`/projects/${p._id}`} className={navItem}>
                    <FolderKanban size={16} strokeWidth={1.75} className="shrink-0 text-fg-subtle" />
                    <span className="truncate">{p.name}</span>
                  </NavLink>
                ))}
                {projects.length === 0 && <p className="px-2 py-1 text-xs text-fg-subtle">No projects yet</p>}
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t border-line p-2">
        <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
          <Avatar user={me} size={28} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-fg">{me.name}</p>
            <p className="truncate text-xs text-fg-subtle">{me.email}</p>
          </div>
        </div>
        <div className="mt-1 flex gap-1">
          <NavLink to="/settings" onClick={onNavigate} className={(s) => cn(navItem(s), 'flex-1')}>
            <Settings size={16} strokeWidth={1.75} /> Settings
          </NavLink>
          <button onClick={signOut} className="flex h-8 items-center gap-2 rounded-md px-2 text-sm text-fg-muted hover:bg-subtle hover:text-fg" title="Sign out">
            <LogOut size={16} strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </aside>
  );
}

export function AppShell() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const [prevPath, setPrevPath] = useState(location.pathname);
  if (prevPath !== location.pathname) {
    setPrevPath(location.pathname);
    setOpen(false);
  }

  return (
    <div className="flex h-full">
      <div className="hidden lg:block">
        <Sidebar onNavigate={() => undefined} />
      </div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative h-full w-60">
            <Sidebar onNavigate={() => setOpen(false)} />
            <Button variant="ghost" size="icon-sm" className="absolute right-2 top-2.5" onClick={() => setOpen(false)} aria-label="Close menu">
              <X size={16} />
            </Button>
          </div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileMenuContext.Provider value={() => setOpen(true)}>
          <Outlet />
        </MobileMenuContext.Provider>
      </div>
    </div>
  );
}

const MobileMenuContext = createContext<() => void>(() => undefined);

export interface Crumb {
  label: string;
  to?: string;
}

/** The bar at the top of every signed-in page. */
export function TopBar({ crumbs, right }: { crumbs: Crumb[]; right?: ReactNode }) {
  const openMenu = useContext(MobileMenuContext);
  const { connected } = useRealtime();
  const { resolved, setPref } = useTheme();

  return (
    <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur md:px-6">
      <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={openMenu} aria-label="Open menu">
        <Menu size={16} />
      </Button>
      <nav className="flex min-w-0 items-center gap-1 text-sm" aria-label="Breadcrumb">
        {crumbs.map((c, i) => (
          <span key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1">
            {i > 0 && <ChevronRight size={14} className="shrink-0 text-fg-subtle" />}
            {c.to ? (
              <Link to={c.to} className="truncate text-fg-muted hover:text-fg">
                {c.label}
              </Link>
            ) : (
              <span className="truncate font-medium text-fg">{c.label}</span>
            )}
          </span>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-2">
        {right}
        <span
          className="hidden items-center gap-1.5 rounded-md px-2 text-xs text-fg-muted sm:inline-flex"
          title={connected ? 'Connected: changes from your team appear instantly' : 'Reconnecting to the live server'}
        >
          <span className={cn('h-1.5 w-1.5 rounded-full', connected ? 'bg-success' : 'bg-warning animate-pulse')} />
          {connected ? 'Live' : 'Reconnecting'}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setPref(resolved === 'dark' ? 'light' : 'dark')}
          aria-label={resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {resolved === 'dark' ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
        </Button>
      </div>
    </header>
  );
}

export function PageBody({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={cn('flex-1 overflow-y-auto', className)}>{children}</main>;
}
