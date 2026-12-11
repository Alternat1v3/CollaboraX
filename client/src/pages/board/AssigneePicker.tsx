import { Check } from 'lucide-react';
import type { User } from '../../lib/types';
import { cn } from '../../lib/utils';
import { Avatar } from '../../components/ui/Avatar';

/** Toggle list of team members. */
export function AssigneePicker({ members, value, onChange }: { members: User[]; value: string[]; onChange: (ids: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {members.map((m) => {
        const on = value.includes(m._id);
        return (
          <button
            key={m._id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((id) => id !== m._id) : [...value, m._id])}
            className={cn(
              'inline-flex h-7 items-center gap-1.5 rounded-full border pl-0.5 pr-2.5 text-xs transition-colors',
              on ? 'border-accent/40 bg-accent-soft text-accent-text' : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg',
            )}
          >
            <Avatar user={m} size={22} />
            {m.name.split(' ')[0]}
            {on && <Check size={12} strokeWidth={2.25} />}
          </button>
        );
      })}
    </div>
  );
}
