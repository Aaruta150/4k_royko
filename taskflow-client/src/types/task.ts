export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export interface Task {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  projectId: number;
  createdById: number;
  assigneeId: number | null;
  createdAt: string;
  updatedAt: string;
  assignee: { id: number; name: string; email: string } | null;
  createdBy: { id: number; name: string };
  project?: { id: number; name: string };
  _count: { comments: number; attachments: number };
}
export interface TasksResponse {
  tasks: Task[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}
export interface TaskPayload {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  projectId?: number;
  assigneeId?: number | null;
}
