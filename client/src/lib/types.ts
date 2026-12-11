export interface User {
  _id: string;
  name: string;
  email: string;
  avatarUrl?: string;
}

export interface Team {
  _id: string;
  name: string;
  members: User[];
  createdBy: string;
  createdAt?: string;
}

export interface TaskCounts {
  total: number;
  todo: number;
  doing: number;
  done: number;
}

export interface Project {
  _id: string;
  teamId: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt?: string;
  counts?: TaskCounts;
}

export interface ProjectDetail extends Project {
  team: Team;
}

export type TaskStatus = 'todo' | 'doing' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface Task {
  _id: string;
  projectId: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: string[];
  dueDate?: string | null;
  order: number;
  createdBy?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Message {
  _id: string;
  conversationId: string;
  sender: User;
  content: string;
  createdAt: string;
}

export interface Conversation {
  _id: string;
  members: User[];
  lastMessage?: Message;
  updatedAt: string;
}

export type ActivityType =
  | 'team.created' | 'member.added' | 'member.removed'
  | 'project.created' | 'project.updated' | 'project.deleted'
  | 'task.created' | 'task.updated' | 'task.moved' | 'task.deleted';

export interface Activity {
  _id: string;
  team: string;
  actor: User;
  type: ActivityType;
  project?: { id: string; name: string };
  task?: { id: string; title: string };
  meta: { from?: string; to?: string; name?: string; fields?: string[] };
  createdAt: string;
}

export interface Overview {
  counts: {
    teams: number;
    projects: number;
    total: number;
    todo: number;
    doing: number;
    done: number;
    overdue: number;
    doneThisWeek: number;
  };
  myTasks: (Task & { projectName: string })[];
  projects: { _id: string; name: string; teamId: string; teamName: string; total: number; done: number; doing: number }[];
  activity: Activity[];
}

/** Who made a change, sent alongside task socket events. */
export interface Actor {
  _id: string;
  name: string;
  avatarUrl?: string;
}
