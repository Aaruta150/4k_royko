import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Button from '@/components/common/Button';
import Input from '@/components/common/Input';
import type { Task, TaskPayload } from '@/types/task';
import type { Project } from '@/types/project';
const schema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Назва має містити щонайменше 2 символи')
    .max(200, 'Максимум 200 символів'),
  description: z.string().max(5000, 'Максимум 5000 символів'),
  projectId: z.coerce.number().int().positive('Оберіть проєкт'),
  status: z.enum(['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
  dueDate: z.string(),
});
type ValuesInput = z.input<typeof schema>;
type ValuesOutput = z.output<typeof schema>;
export default function TaskForm({
  task,
  projects,
  defaultProjectId,
  isSubmitting,
  onSubmit,
  onCancel,
}: {
  task?: Task | null;
  projects: Project[];
  defaultProjectId?: number;
  isSubmitting: boolean;
  onSubmit: (data: TaskPayload) => void;
  onCancel: () => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ValuesInput, unknown, ValuesOutput>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: task?.title ?? '',
      description: task?.description ?? '',
      projectId: task?.projectId ?? defaultProjectId ?? projects[0]?.id ?? 0,
      status: task?.status ?? 'TODO',
      priority: task?.priority ?? 'MEDIUM',
      dueDate: task?.dueDate ? task.dueDate.slice(0, 10) : '',
    },
  });
  useEffect(() => {
    reset({
      title: task?.title ?? '',
      description: task?.description ?? '',
      projectId: task?.projectId ?? defaultProjectId ?? projects[0]?.id ?? 0,
      status: task?.status ?? 'TODO',
      priority: task?.priority ?? 'MEDIUM',
      dueDate: task?.dueDate ? task.dueDate.slice(0, 10) : '',
    });
  }, [task, projects, defaultProjectId, reset]);
  return (
    <form
      className="space-y-5"
      noValidate
      onSubmit={handleSubmit((v) =>
        onSubmit({
          title: v.title,
          description: v.description || null,
          projectId: v.projectId,
          status: v.status,
          priority: v.priority,
          dueDate: v.dueDate || null,
        })
      )}
    >
      <div>
        <label htmlFor="task-title" className="mb-2 block text-sm font-medium">
          Назва завдання
        </label>
        <Input id="task-title" placeholder="Наприклад, підготувати звіт" {...register('title')} />
        {errors.title && <p className="mt-1 text-sm text-red-600">{errors.title.message}</p>}
      </div>
      <div>
        <label htmlFor="task-description" className="mb-2 block text-sm font-medium">
          Опис
        </label>
        <textarea
          id="task-description"
          rows={4}
          {...register('description')}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
        />
        {errors.description && (
          <p className="mt-1 text-sm text-red-600">{errors.description.message}</p>
        )}
      </div>
      <div>
        <label htmlFor="task-project" className="mb-2 block text-sm font-medium">
          Проєкт
        </label>
        <select
          id="task-project"
          {...register('projectId')}
          disabled={Boolean(task) || Boolean(defaultProjectId)}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {errors.projectId && (
          <p className="mt-1 text-sm text-red-600">{errors.projectId.message}</p>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="task-status" className="mb-2 block text-sm font-medium">
            Статус
          </label>
          <select
            id="task-status"
            {...register('status')}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
          >
            <option value="TODO">До виконання</option>
            <option value="IN_PROGRESS">У роботі</option>
            <option value="REVIEW">На перевірці</option>
            <option value="DONE">Виконано</option>
          </select>
        </div>
        <div>
          <label htmlFor="task-priority" className="mb-2 block text-sm font-medium">
            Пріоритет
          </label>
          <select
            id="task-priority"
            {...register('priority')}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
          >
            <option value="LOW">Низький</option>
            <option value="MEDIUM">Середній</option>
            <option value="HIGH">Високий</option>
            <option value="URGENT">Терміновий</option>
          </select>
        </div>
        <div>
          <label htmlFor="task-due" className="mb-2 block text-sm font-medium">
            Термін виконання
          </label>
          <Input id="task-due" type="date" {...register('dueDate')} />
        </div>
      </div>
      <div className="flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Скасувати
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
          {task ? 'Зберегти зміни' : 'Створити завдання'}
        </Button>
      </div>
    </form>
  );
}
