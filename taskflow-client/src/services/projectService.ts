import api from '@/services/api';
import type { Project, ProjectsResponse, ProjectStatus } from '@/types/project';
export interface ProjectPayload {
  name: string;
  description?: string | null;
  status?: ProjectStatus;
}
interface ProjectMutationResponse {
  project: Project;
}
interface ProjectDeleteResponse {
  message: string;
}
interface GetProjectsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: ProjectStatus;
}
export const projectService = {
  async getAll(params: GetProjectsParams = {}): Promise<ProjectsResponse> {
    const response = await api.get<ProjectsResponse>('/projects', { params });
    return response.data;
  },
  async getById(id: number): Promise<ProjectMutationResponse> {
    const response = await api.get<ProjectMutationResponse>(`/projects/${id}`);
    return response.data;
  },
  async create(data: ProjectPayload): Promise<ProjectMutationResponse> {
    const response = await api.post<ProjectMutationResponse>('/projects', data);
    return response.data;
  },
  async update(id: number, data: Partial<ProjectPayload>): Promise<ProjectMutationResponse> {
    const response = await api.put<ProjectMutationResponse>(`/projects/${id}`, data);
    return response.data;
  },
  async delete(id: number): Promise<ProjectDeleteResponse> {
    const response = await api.delete<ProjectDeleteResponse>(`/projects/${id}`);
    return response.data;
  },
};
