import api from '@/services/api';
import type { Task, TasksResponse, TaskPayload, TaskStatus, TaskPriority } from '@/types/task';
export interface GetTasksParams {
  page?: number;
  limit?: number;
  search?: string;
  projectId?: number;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: number;
  sortBy?: string;
  order?: 'asc' | 'desc';
}
export const taskService = {
  async getAll(params: GetTasksParams = {}): Promise<TasksResponse> {
    const response = await api.get<TasksResponse>('/tasks', { params });
    return response.data;
  },
  async getById(id: number): Promise<{ task: Task }> {
    const response = await api.get<{ task: Task }>(`/tasks/${id}`);
    return response.data;
  },
  async create(data: TaskPayload): Promise<{ task: Task }> {
    const response = await api.post<{ task: Task }>('/tasks', data);
    return response.data;
  },
  async update(id: number, data: Partial<TaskPayload>): Promise<{ task: Task }> {
    const response = await api.put<{ task: Task }>(`/tasks/${id}`, data);
    return response.data;
  },
  async delete(id: number): Promise<{ message: string }> {
    const response = await api.delete<{ message: string }>(`/tasks/${id}`);
    return response.data;
  },
};
