import type { Conversation, Message, Overview, Project, ProjectDetail, Task, Team, User } from './types';

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const SOCKET_URL = BASE || undefined;

let token: string | null = localStorage.getItem('token');
export const setApiToken = (t: string | null) => {
  token = t;
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isForm = init.body instanceof FormData;
  const res = await fetch(`${BASE}/api${path}`, {
    ...init,
    headers: {
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.message) message = body.message;
    } catch {
      /* not JSON */
    }
    if (res.status === 401) window.dispatchEvent(new Event('auth:expired'));
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const api = {
  meta: () => request<{ demo: boolean }>('/meta'),
  auth: {
    login: (email: string, password: string) => request<{ token: string; user: User }>('/auth/login', json('POST', { email, password })),
    register: (name: string, email: string, password: string) => request<{ message: string }>('/auth/register', json('POST', { name, email, password })),
  },
  overview: () => request<Overview>('/overview'),
  teams: {
    list: () => request<Team[]>('/teams'),
    create: (name: string) => request<{ team: Team }>('/teams', json('POST', { name })),
    addMember: (teamId: string, email: string) => request<{ team: Team }>(`/teams/${teamId}/add`, json('POST', { email })),
    removeMember: (teamId: string, memberId: string) => request<{ team: Team }>(`/teams/${teamId}/members/${memberId}`, json('DELETE')),
    remove: (teamId: string) => request<{ message: string }>(`/teams/${teamId}`, json('DELETE')),
  },
  projects: {
    byTeam: (teamId: string) => request<Project[]>(`/projects/team/${teamId}`),
    get: (id: string) => request<ProjectDetail>(`/projects/${id}`),
    create: (data: { teamId: string; name: string; description?: string }) => request<{ project: Project }>('/projects', json('POST', data)),
    update: (id: string, data: { name?: string; description?: string }) => request<{ project: Project }>(`/projects/${id}`, json('PATCH', data)),
    remove: (id: string) => request<{ message: string }>(`/projects/${id}`, json('DELETE')),
  },
  tasks: {
    byProject: (projectId: string) => request<Task[]>(`/tasks/project/${projectId}`),
    create: (data: Partial<Task> & { projectId: string; title: string }) => request<{ task: Task }>('/tasks', json('POST', data)),
    update: (id: string, data: Partial<Task>) => request<{ task: Task }>(`/tasks/${id}`, json('PATCH', data)),
    remove: (id: string) => request<{ message: string }>(`/tasks/${id}`, json('DELETE')),
  },
  users: {
    updateAvatar: (userId: string, avatarUrl: string) => request<{ user: User }>(`/users/${userId}/avatar`, json('PATCH', { avatarUrl })),
    upload: (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return request<{ fileUrl: string }>('/upload', { method: 'POST', body: form });
    },
  },
  chat: {
    start: (email: string) => request<{ conversation: Conversation }>('/chat/start', json('POST', { email })),
    conversations: () => request<Conversation[]>('/chat/conversations'),
    messages: (conversationId: string) => request<Message[]>(`/chat/messages/${conversationId}`),
    send: (conversationId: string, content: string) => request<{ message: Message }>('/chat/messages', json('POST', { conversationId, content })),
  },
};

export const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong');
