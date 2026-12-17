import { useQuery } from '@tanstack/react-query';
import { projectService } from '@/services/projectService';

export function useProjects(params: Parameters<typeof projectService.getAll>[0] = {}) {
  return useQuery({
    queryKey: ['projects', params],
    queryFn: () => projectService.getAll(params),
  });
}
