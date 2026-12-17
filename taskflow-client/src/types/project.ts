export type ProjectStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
export interface Project {
  id: number;
  name: string;
  description: string | null;
  status: ProjectStatus;
  createdById: number;
  createdAt: string;
  updatedAt: string;
  members?: Array<{ userId: number; user: { id: number; name: string; email: string } }>;
  _count: { members?: number; tasks: number };
}
export interface ProjectsResponse {
  projects: Project[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}
