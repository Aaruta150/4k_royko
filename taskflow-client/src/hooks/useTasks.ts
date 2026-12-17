import { useQuery } from '@tanstack/react-query';
import { taskService } from '@/services/taskService';

export function useTasks(params: Parameters<typeof taskService.getAll>[0] = {}) {
  return useQuery({
    queryKey: ['tasks', params],
    queryFn: () => taskService.getAll(params),
  });
}
