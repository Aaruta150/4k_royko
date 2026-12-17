import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { projectService } from '@/services/projectService';
import type { ProjectPayload } from '@/services/projectService';
export function useCreateProject() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (data: ProjectPayload) => projectService.create(data),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['projects'] }),
        client.invalidateQueries({ queryKey: ['project'] }),
        client.invalidateQueries({ queryKey: ['tasks'] }),
      ]);
      toast.success('Проєкт успішно створено');
    },
    onError: () => toast.error('Не вдалося створити проєкт'),
  });
}
export function useUpdateProject() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<ProjectPayload> }) =>
      projectService.update(id, data),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['projects'] }),
        client.invalidateQueries({ queryKey: ['project'] }),
        client.invalidateQueries({ queryKey: ['tasks'] }),
      ]);
      toast.success('Проєкт успішно оновлено');
    },
    onError: () => toast.error('Не вдалося оновити проєкт'),
  });
}
export function useDeleteProject() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => projectService.delete(id),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['projects'] }),
        client.invalidateQueries({ queryKey: ['project'] }),
        client.invalidateQueries({ queryKey: ['tasks'] }),
      ]);
      toast.success('Проєкт успішно видалено');
    },
    onError: () => toast.error('Не вдалося видалити проєкт'),
  });
}
