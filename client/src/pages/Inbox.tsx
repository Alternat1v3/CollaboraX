import { Fragment, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MessagesSquare, Search, Send, SquarePen } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useMe } from '../context/auth';
import { useRealtime } from '../context/realtime';
import { useToast } from '../context/toast';
import { useConversations, useMessages, useTeams } from '../lib/queries';
import type { Conversation, Message, User } from '../lib/types';
import { clockTime, cn, dayLabel, relativeTime } from '../lib/utils';
import { TopBar } from '../components/layout/AppShell';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { EmptyState, Skeleton } from '../components/ui/misc';

const other = (c: Conversation, meId: string) => c.members.find((m) => m._id !== meId) ?? c.members[0];

function NewMessageModal({ onClose }: { onClose: () => void }) {
  const me = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const { isOnline } = useRealtime();
  const { data: teams } = useTeams();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const mates = useMemo(() => {
    const map = new Map<string, User>();
    (teams || []).forEach((t) => t.members.forEach((m) => m._id !== me._id && map.set(m._id, m)));
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [teams, me._id]);

  const start = async (address: string) => {
    setBusy(true);
    try {
      const { conversation } = await api.chat.start(address);
      qc.setQueryData<Conversation[]>(['conversations'], (list) => list && [conversation, ...list.filter((c) => c._id !== conversation._id)]);
      onClose();
      navigate(`/inbox/${conversation._id}`);
    } catch (err) {
      toast.error('Could not start the conversation', errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title="New message" description="Pick a teammate, or enter the email of anyone on CollaboraX." onClose={onClose}>
      <ul className="-mx-2 max-h-64 overflow-y-auto">
        {mates.map((m) => (
          <li key={m._id}>
            <button disabled={busy} onClick={() => start(m.email)} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-subtle disabled:opacity-60">
              <Avatar user={m} size={30} online={isOnline(m._id)} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{m.name}</span>
                <span className="block truncate text-xs text-fg-subtle">{m.email}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-4 border-t border-line pt-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          start(email);
        }}
      >
        <Field label="Or by email" htmlFor="dm-email">
          <div className="flex gap-2">
            <Input id="dm-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" required />
            <Button type="submit" loading={busy}>Start</Button>
          </div>
        </Field>
      </form>
    </Modal>
  );
}

function ConversationList({ conversations, activeId, onNew }: { conversations: Conversation[]; activeId?: string; onNew: () => void }) {
  const me = useMe();
  const { isOnline, unread, typingIn } = useRealtime();
  const [q, setQ] = useState('');
  const shown = conversations.filter((c) => other(c, me._id).name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 pb-2 pt-4">
        <h1 className="text-base font-semibold">Messages</h1>
        <Button variant="ghost" size="icon-sm" onClick={onNew} aria-label="New message" title="New message">
          <SquarePen size={16} strokeWidth={1.75} />
        </Button>
      </div>
      <div className="px-4 pb-3">
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search people"
            className="h-8 w-full rounded-md border border-line bg-surface pl-8 pr-2 text-sm placeholder:text-fg-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>
      </div>
      <ul className="flex-1 overflow-y-auto px-2 pb-2">
        {shown.map((c) => {
          const person = other(c, me._id);
          const count = unread[c._id] || 0;
          const typing = typingIn(c._id).length > 0;
          const last = c.lastMessage;
          return (
            <li key={c._id}>
              <Link
                to={`/inbox/${c._id}`}
                className={cn('flex items-center gap-3 rounded-md px-2 py-2.5 transition-colors', activeId === c._id ? 'bg-subtle' : 'hover:bg-subtle/60')}
              >
                <Avatar user={person} size={36} online={isOnline(person._id)} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={cn('truncate text-sm', count ? 'font-semibold text-fg' : 'font-medium text-fg')}>{person.name}</span>
                    <span className="shrink-0 text-2xs text-fg-subtle">{relativeTime(c.updatedAt)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className={cn('min-w-0 flex-1 truncate text-xs', typing ? 'text-accent-text' : count ? 'text-fg' : 'text-fg-subtle')}>
                      {typing ? 'typing...' : last ? `${last.sender._id === me._id ? 'You: ' : ''}${last.content}` : 'No messages yet'}
                    </p>
                    {count > 0 && (
                      <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-2xs font-semibold text-accent-fg tabular">{count}</span>
                    )}
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
        {shown.length === 0 && <p className="px-2 py-8 text-center text-sm text-fg-subtle">{q ? 'No one matches that name.' : 'No conversations yet.'}</p>}
      </ul>
    </div>
  );
}

/** Groups consecutive messages from one sender within five minutes. */
function groupMessages(messages: Message[]) {
  const groups: { day: string; sender: User; items: Message[] }[] = [];
  messages.forEach((m) => {
    const last = groups[groups.length - 1];
    const day = dayLabel(m.createdAt);
    const prev = last?.items[last.items.length - 1];
    if (last && last.sender._id === m.sender._id && last.day === day && prev && new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60e3) {
      last.items.push(m);
    } else {
      groups.push({ day, sender: m.sender, items: [m] });
    }
  });
  return groups;
}

function ChatPanel({ conversation }: { conversation: Conversation }) {
  const me = useMe();
  const qc = useQueryClient();
  const toast = useToast();
  const { isOnline, typingIn, sendTyping } = useRealtime();
  const { data: messages, isLoading } = useMessages(conversation._id);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const typingSent = useRef(false);
  const typingTimer = useRef<number>(0);

  const person = other(conversation, me._id);
  const typing = typingIn(conversation._id).length > 0;
  const groups = useMemo(() => groupMessages(messages || []), [messages]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [messages, typing]);

  const stopTyping = () => {
    window.clearTimeout(typingTimer.current);
    if (typingSent.current) sendTyping(conversation._id, false);
    typingSent.current = false;
  };

  const onChange = (value: string) => {
    setText(value);
    if (!typingSent.current && value.trim()) {
      sendTyping(conversation._id, true);
      typingSent.current = true;
    }
    window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(stopTyping, 2500);
  };

  const send = async () => {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    stopTyping();
    try {
      const { message } = await api.chat.send(conversation._id, content);
      qc.setQueryData<Message[]>(['messages', conversation._id], (list) => (list && !list.some((m) => m._id === message._id) ? [...list, message] : list));
      setText('');
    } catch (err) {
      toast.error('Message not sent', errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  let lastDay = '';
  return (
    <div className="flex h-full min-w-0 flex-1 flex-col">
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-4">
        <Link to="/inbox" className="rounded p-1 text-fg-muted hover:bg-subtle md:hidden" aria-label="Back to conversations">
          <ArrowLeft size={18} />
        </Link>
        <Avatar user={person} size={32} online={isOnline(person._id)} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{person.name}</p>
          <p className="truncate text-xs text-fg-subtle">{typing ? 'typing...' : isOnline(person._id) ? 'Online' : 'Offline'} · {person.email}</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 md:px-8">
        {isLoading && <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className={cn('h-10 w-2/3', i === 1 && 'ml-auto')} />)}</div>}
        {!isLoading && !messages?.length && (
          <EmptyState icon={MessagesSquare} title={`Say hello to ${person.name.split(' ')[0]}`} description="Messages arrive instantly on both sides." />
        )}
        {groups.map((g) => {
          const mine = g.sender._id === me._id;
          const showDay = g.day !== lastDay;
          lastDay = g.day;
          return (
            <Fragment key={g.items[0]._id}>
              {showDay && (
                <div className="my-4 flex items-center gap-3 text-2xs font-medium uppercase tracking-wide text-fg-subtle">
                  <span className="h-px flex-1 bg-line" />
                  {g.day}
                  <span className="h-px flex-1 bg-line" />
                </div>
              )}
              <div className={cn('mb-3 flex items-end gap-2', mine && 'flex-row-reverse')}>
                {!mine && <Avatar user={g.sender} size={28} />}
                <div className={cn('flex max-w-[75%] flex-col gap-1', mine ? 'items-end' : 'items-start')}>
                  {g.items.map((m, i) => (
                    <p
                      key={m._id}
                      className={cn(
                        'whitespace-pre-wrap break-words px-3 py-2 text-sm leading-relaxed',
                        mine ? 'bg-accent text-accent-fg' : 'border border-line bg-surface text-fg',
                        'rounded-2xl',
                        mine ? i === g.items.length - 1 && 'rounded-br-md' : i === g.items.length - 1 && 'rounded-bl-md',
                      )}
                    >
                      {m.content}
                    </p>
                  ))}
                  <span className="px-1 text-2xs text-fg-subtle">{clockTime(g.items[g.items.length - 1].createdAt)}</span>
                </div>
              </div>
            </Fragment>
          );
        })}
        {typing && (
          <div className="mb-3 flex items-end gap-2" aria-live="polite">
            <Avatar user={person} size={28} />
            <div className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-line bg-surface px-3 py-3" aria-label={`${person.name} is typing`}>
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-fg-subtle" />
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-fg-subtle" />
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-fg-subtle" />
            </div>
          </div>
        )}
        <div ref={bottom} />
      </div>

      <form
        className="shrink-0 border-t border-line p-3 md:px-6"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <div className="flex items-end gap-2 rounded-lg border border-line bg-surface p-1.5 pl-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
          <textarea
            value={text}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            onBlur={stopTyping}
            rows={1}
            placeholder={`Message ${person.name.split(' ')[0]}`}
            className="max-h-40 min-h-[36px] flex-1 resize-none bg-transparent py-2 text-sm text-fg placeholder:text-fg-subtle [field-sizing:content] focus:outline-none"
            aria-label="Message"
          />
          <Button type="submit" variant="primary" size="icon-sm" className="mb-0.5 h-8 w-8" disabled={!text.trim()} loading={sending} aria-label="Send">
            {!sending && <Send size={15} />}
          </Button>
        </div>
        <p className="mt-1.5 hidden px-1 text-2xs text-fg-subtle md:block">Enter to send, Shift + Enter for a new line</p>
      </form>
    </div>
  );
}

export default function Inbox() {
  const { conversationId } = useParams();
  const { data: conversations, isLoading } = useConversations();
  const { setViewing } = useRealtime();
  const [composing, setComposing] = useState(false);

  useEffect(() => {
    setViewing({ inboxOpen: true, conversationId: conversationId ?? null });
    return () => setViewing({ inboxOpen: false, conversationId: null });
  }, [conversationId, setViewing]);

  const sorted = useMemo(() => [...(conversations || [])].sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt)), [conversations]);
  const active = sorted.find((c) => c._id === conversationId);

  return (
    <>
      <TopBar crumbs={[{ label: 'Inbox' }]} />
      <div className="flex min-h-0 flex-1">
        <div className={cn('w-full shrink-0 border-r border-line bg-surface md:w-80', conversationId && 'hidden md:block')}>
          {isLoading ? <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div> : (
            <ConversationList conversations={sorted} activeId={conversationId} onNew={() => setComposing(true)} />
          )}
        </div>
        <div className={cn('min-w-0 flex-1 bg-canvas', !conversationId && 'hidden md:flex')}>
          {active ? (
            <ChatPanel key={active._id} conversation={active} />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <EmptyState
                icon={MessagesSquare}
                title={conversationId && !isLoading ? 'Conversation not found' : 'Your messages'}
                description="Pick a conversation, or start a new one with anyone on your teams."
                action={<Button variant="primary" icon={<SquarePen size={15} />} onClick={() => setComposing(true)}>New message</Button>}
              />
            </div>
          )}
        </div>
      </div>
      {composing && <NewMessageModal onClose={() => setComposing(false)} />}
    </>
  );
}
