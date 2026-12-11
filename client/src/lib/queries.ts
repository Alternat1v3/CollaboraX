import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export const useTeams = () => useQuery({ queryKey: ['teams'], queryFn: api.teams.list });
export const useOverview = () => useQuery({ queryKey: ['overview'], queryFn: api.overview });
export const useTeamProjects = (teamId?: string) =>
  useQuery({ queryKey: ['projects', teamId], queryFn: () => api.projects.byTeam(teamId!), enabled: !!teamId });
export const useProject = (id?: string) =>
  useQuery({ queryKey: ['project', id], queryFn: () => api.projects.get(id!), enabled: !!id, retry: false });
export const useTasks = (projectId?: string) =>
  useQuery({ queryKey: ['tasks', projectId], queryFn: () => api.tasks.byProject(projectId!), enabled: !!projectId });
export const useConversations = () => useQuery({ queryKey: ['conversations'], queryFn: api.chat.conversations });
export const useMessages = (conversationId?: string | null) =>
  useQuery({ queryKey: ['messages', conversationId], queryFn: () => api.chat.messages(conversationId!), enabled: !!conversationId });
