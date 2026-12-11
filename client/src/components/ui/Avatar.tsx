import type { User } from '../../lib/types';
import { avatarFill, cn, initials } from '../../lib/utils';

interface AvatarProps {
  user: Pick<User, 'name'> & { avatarUrl?: string };
  size?: number;
  online?: boolean;
  className?: string;
}

/** Initials on a per-person colour, or the uploaded photo. */
export function Avatar({ user, size = 28, online, className }: AvatarProps) {
  const dot = Math.max(8, Math.round(size * 0.3));
  return (
    <span className={cn('relative inline-flex shrink-0', className)} style={{ width: size, height: size }} title={user.name}>
      {user.avatarUrl ? (
        <img src={user.avatarUrl} alt="" className="h-full w-full rounded-full object-cover" />
      ) : (
        <span
          className="flex h-full w-full select-none items-center justify-center rounded-full font-medium text-white"
          style={{ background: avatarFill(user.name), fontSize: Math.max(8, Math.round(size * 0.36)), letterSpacing: '-0.02em' }}
          aria-hidden
        >
          {initials(user.name)}
        </span>
      )}
      {online !== undefined && (
        <span
          className={cn('absolute -bottom-px -right-px rounded-full ring-2 ring-surface', online ? 'bg-success' : 'bg-line-strong')}
          style={{ width: dot, height: dot }}
          aria-label={online ? 'Online' : 'Offline'}
        />
      )}
    </span>
  );
}

export function AvatarStack({ users, size = 24, max = 4 }: { users: User[]; size?: number; max?: number }) {
  const shown = users.slice(0, max);
  const extra = users.length - shown.length;
  return (
    <div className="flex items-center">
      {shown.map((u, i) => (
        <span key={u._id} className="rounded-full ring-2 ring-surface" style={{ marginLeft: i === 0 ? 0 : -Math.round(size * 0.18) }}>
          <Avatar user={u} size={size} />
        </span>
      ))}
      {extra > 0 && (
        <span
          className="flex items-center justify-center rounded-full bg-subtle text-2xs font-medium text-fg-muted ring-2 ring-surface"
          style={{ width: size, height: size, marginLeft: -Math.round(size * 0.18) }}
        >
          +{extra}
        </span>
      )}
    </div>
  );
}
