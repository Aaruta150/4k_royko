import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { taskService } from '@/services/taskService';
import type { TaskPayload } from '@/types/task';
export function useCreateTask() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (data: TaskPayload) => taskService.create(data),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['tasks'] }),
        client.invalidateQueries({ queryKey: ['projects'] }),
      ]);
      toast.success('Завдання створено');
    },
    onError: () => toast.error('Не вдалося створити завдання'),
  });
}
export function useUpdateTask() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<TaskPayload> }) =>
      taskService.update(id, data),
    onSuccess: async (_result, variables) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['tasks'] }),
        client.invalidateQueries({ queryKey: ['task', variables.id] }),
        client.invalidateQueries({ queryKey: ['projects'] }),
      ]);
      toast.success('Завдання оновлено');
    },
    onError: () => toast.error('Не вдалося оновити завдання'),
  });
}
export function useDeleteTask() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => taskService.delete(id),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['tasks'] }),
        client.invalidateQueries({ queryKey: ['projects'] }),
      ]);
      toast.success('Завдання видалено');
    },
    onError: () => toast.error('Не вдалося видалити завдання'),
  });
}
