import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '../lib/utils';

type Kind = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  kind: Kind;
  title: string;
  description?: string;
  leading?: ReactNode;
}
type Show = (t: Omit<ToastItem, 'id'>) => void;
interface ToastValue {
  toast: Show;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastValue | null>(null);
const ICON = { success: CheckCircle2, error: AlertCircle, info: Info };
const ICON_TONE = { success: 'text-success', error: 'text-danger', info: 'text-fg-muted' };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const next = useRef(0);

  const dismiss = useCallback((id: number) => setItems((all) => all.filter((t) => t.id !== id)), []);
  const toast = useCallback<Show>((t) => {
    const id = (next.current += 1);
    setItems((all) => [...all.slice(-3), { ...t, id }]);
    window.setTimeout(() => dismiss(id), t.kind === 'error' ? 5000 : 3200);
  }, [dismiss]);
  const success = useCallback((title: string, description?: string) => toast({ kind: 'success', title, description }), [toast]);
  const error = useCallback((title: string, description?: string) => toast({ kind: 'error', title, description }), [toast]);

  return (
    <ToastContext.Provider value={{ toast, success, error }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[200] flex w-[340px] flex-col gap-2" aria-live="polite">
        {items.map((t) => {
          const Icon = ICON[t.kind];
          return (
            <div key={t.id} role="status" className="pointer-events-auto flex items-start gap-3 rounded-lg border border-line bg-surface p-3 shadow-pop">
              {t.leading ?? <Icon size={18} strokeWidth={1.75} className={cn('mt-px shrink-0', ICON_TONE[t.kind])} />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-fg">{t.title}</p>
                {t.description && <p className="mt-0.5 line-clamp-2 text-sm text-fg-muted">{t.description}</p>}
              </div>
              <button onClick={() => dismiss(t.id)} className="rounded p-0.5 text-fg-subtle hover:bg-subtle hover:text-fg" aria-label="Dismiss">
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
