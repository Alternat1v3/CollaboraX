import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { SOCKET_URL } from '../lib/api';
import { STATUS } from '../lib/utils';
import type { Actor, Conversation, Message, Project, Task, Team } from '../lib/types';
import { useAuth } from './auth';
import { useToast } from './toast';
import { Avatar } from '../components/ui/Avatar';

interface RealtimeValue {
  connected: boolean;
  isOnline: (userId: string) => boolean;
  onlineCount: (userIds: string[]) => number;
  typingIn: (conversationId: string) => string[];
  sendTyping: (conversationId: string, typing: boolean) => void;
  recentChange: (taskId: string) => { name: string; verb: string } | undefined;
  unread: Record<string, number>;
  totalUnread: number;
  /** The inbox reports which conversation is on screen (null = inbox closed). */
  setViewing: (state: { inboxOpen: boolean; conversationId: string | null }) => void;
}

const RealtimeContext = createContext<RealtimeValue | null>(null);

type WithId = { _id: string };
const upsert = <T extends WithId>(list: T[] | undefined, item: T) =>
  list && (list.some((x) => x._id === item._id) ? list.map((x) => (x._id === item._id ? item : x)) : [...list, item]);
const without = <T extends WithId>(list: T[] | undefined, id: string) => list && list.filter((x) => x._id !== id);

/**
 * One socket per signed-in session. Server events are written straight into
 * the React Query cache, so every screen that shows the data updates itself.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { token, user } = useAuth();
  const me = user?._id;
  const qc = useQueryClient();
  const { toast } = useToast();

  const socketRef = useRef<Socket | null>(null);
  const viewing = useRef({ inboxOpen: false, conversationId: null as string | null });
  const sound = useRef<HTMLAudioElement | null>(null);

  const [connected, setConnected] = useState(false);
  const [online, setOnline] = useState<Set<string>>(new Set());
  const [typing, setTyping] = useState<Record<string, string[]>>({});
  const typingTimers = useRef<Record<string, number>>({});
  const [recent, setRecent] = useState<Record<string, { name: string; verb: string }>>({});

  const unreadKey = me ? `unread:${me}` : '';
  // Read once at mount: the provider only exists while signed in, so the key
  // cannot change underneath it.
  const [unread, setUnread] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem(unreadKey) || '{}');
    } catch {
      return {};
    }
  });
  useEffect(() => {
    if (unreadKey) localStorage.setItem(unreadKey, JSON.stringify(unread));
  }, [unread, unreadKey]);

  const markRecent = useCallback((taskId: string, actor: Actor | undefined, verb: string) => {
    if (!actor || actor._id === me) return;
    setRecent((r) => ({ ...r, [taskId]: { name: actor.name, verb } }));
    window.setTimeout(() => setRecent((r) => {
      const next = { ...r };
      delete next[taskId];
      return next;
    }), 6000);
  }, [me]);

  useEffect(() => {
    if (!token || !me) return undefined;
    const socket = io(SOCKET_URL, { auth: { token }, transports: ['websocket', 'polling'] });
    socketRef.current = socket;
    sound.current = new Audio('/pop-effect.mp3');

    const touchOverview = () => qc.invalidateQueries({ queryKey: ['overview'] });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('presence:list', (ids: string[]) => setOnline(new Set(ids)));
    socket.on('presence:update', ({ userId, online: on }: { userId: string; online: boolean }) => {
      setOnline((prev) => {
        const next = new Set(prev);
        if (on) next.add(userId);
        else next.delete(userId);
        return next;
      });
    });

    socket.on('teamUpdated', (team: Team) => {
      qc.setQueryData<Team[]>(['teams'], (list) => upsert(list, team));
      qc.invalidateQueries({ queryKey: ['project'] });
      touchOverview();
      socket.emit('presence:refresh');
    });
    socket.on('teamDeleted', (teamId: string) => {
      qc.setQueryData<Team[]>(['teams'], (list) => without(list, teamId));
      qc.removeQueries({ queryKey: ['projects', teamId] });
      touchOverview();
    });

    const onProject = (project: Project) => {
      qc.invalidateQueries({ queryKey: ['projects', project.teamId] });
      qc.invalidateQueries({ queryKey: ['project', project._id] });
      touchOverview();
    };
    socket.on('projectCreated', onProject);
    socket.on('projectUpdated', onProject);
    socket.on('projectDeleted', (projectId: string, teamId: string) => {
      qc.invalidateQueries({ queryKey: ['projects', teamId] });
      qc.removeQueries({ queryKey: ['project', projectId] });
      qc.removeQueries({ queryKey: ['tasks', projectId] });
      touchOverview();
    });

    const onTask = (task: Task, actor?: Actor) => {
      const prev = qc.getQueryData<Task[]>(['tasks', task.projectId])?.find((t) => t._id === task._id);
      const verb = !prev ? 'added this' : prev.status !== task.status ? `moved this to ${STATUS[task.status].label}` : 'edited this';
      qc.setQueryData<Task[]>(['tasks', task.projectId], (list) => upsert(list, task));
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['project', task.projectId] });
      touchOverview();
      markRecent(task._id, actor, verb);
    };
    socket.on('taskCreated', onTask);
    socket.on('taskUpdated', onTask);
    socket.on('taskDeleted', (taskId: string, projectId: string) => {
      qc.setQueryData<Task[]>(['tasks', projectId], (list) => without(list, taskId));
      qc.invalidateQueries({ queryKey: ['projects'] });
      touchOverview();
    });

    socket.on('activity:new', touchOverview);

    socket.on('newMessage', (message: Message, conversation: Conversation) => {
      qc.setQueryData<Conversation[]>(['conversations'], (list) =>
        list && [conversation, ...list.filter((c) => c._id !== conversation._id)]);
      qc.setQueryData<Message[]>(['messages', message.conversationId], (list) =>
        list && !list.some((m) => m._id === message._id) ? [...list, message] : list);

      if (message.sender._id === me) return;
      setTyping((t) => ({ ...t, [message.conversationId]: (t[message.conversationId] || []).filter((id) => id !== message.sender._id) }));

      const { inboxOpen, conversationId } = viewing.current;
      if (conversationId === message.conversationId && document.visibilityState === 'visible') return;
      setUnread((u) => ({ ...u, [message.conversationId]: (u[message.conversationId] || 0) + 1 }));
      sound.current?.play().catch(() => { /* blocked until the user interacts */ });
      if (!inboxOpen) {
        toast({
          kind: 'info',
          title: message.sender.name,
          description: message.content,
          leading: <Avatar user={message.sender} size={28} />,
        });
      }
    });

    socket.on('chat:typing', ({ conversationId, userId, typing: on }: { conversationId: string; userId: string; typing: boolean }) => {
      const key = `${conversationId}:${userId}`;
      window.clearTimeout(typingTimers.current[key]);
      setTyping((t) => {
        const current = (t[conversationId] || []).filter((id) => id !== userId);
        return { ...t, [conversationId]: on ? [...current, userId] : current };
      });
      if (on) {
        // A lost "stopped typing" event must not leave the indicator stuck.
        typingTimers.current[key] = window.setTimeout(() => {
          setTyping((t) => ({ ...t, [conversationId]: (t[conversationId] || []).filter((id) => id !== userId) }));
        }, 5000);
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
      setOnline(new Set());
    };
  }, [token, me, qc, toast, markRecent]);

  const setViewing = useCallback((state: { inboxOpen: boolean; conversationId: string | null }) => {
    viewing.current = state;
    const id = state.conversationId;
    if (id) setUnread((u) => (u[id] ? { ...u, [id]: 0 } : u));
  }, []);

  const sendTyping = useCallback((conversationId: string, on: boolean) => {
    socketRef.current?.emit('chat:typing', { conversationId, typing: on });
  }, []);

  const value = useMemo<RealtimeValue>(() => ({
    connected,
    isOnline: (id) => online.has(id),
    onlineCount: (ids) => ids.filter((id) => online.has(id)).length,
    typingIn: (id) => typing[id] || [],
    sendTyping,
    recentChange: (taskId) => recent[taskId],
    unread,
    totalUnread: Object.values(unread).reduce((a, b) => a + b, 0),
    setViewing,
  }), [connected, online, typing, sendTyping, recent, unread, setViewing]);

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error('useRealtime must be used inside RealtimeProvider');
  return ctx;
}
