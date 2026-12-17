import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Button from '@/components/common/Button';
import Input from '@/components/common/Input';
import type { Project } from '@/types/project';
import type { ProjectPayload } from '@/services/projectService';

const projectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Назва має містити щонайменше 2 символи')
    .max(100, 'Назва не може перевищувати 100 символів'),
  description: z.string().max(1000, 'Опис не може перевищувати 1000 символів'),
  status: z.enum(['ACTIVE', 'COMPLETED', 'ARCHIVED']),
});

type ProjectFormValues = z.infer<typeof projectSchema>;

interface ProjectFormProps {
  project?: Project | null;
  isSubmitting: boolean;
  onSubmit: (data: ProjectPayload) => void;
  onCancel: () => void;
}

export default function ProjectForm({
  project,
  isSubmitting,
  onSubmit,
  onCancel,
}: ProjectFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: project?.name ?? '',
      description: project?.description ?? '',
      status: project?.status ?? 'ACTIVE',
    },
  });

  useEffect(() => {
    reset({
      name: project?.name ?? '',
      description: project?.description ?? '',
      status: project?.status ?? 'ACTIVE',
    });
  }, [project, reset]);

  const submitForm = (values: ProjectFormValues) => {
    onSubmit({
      name: values.name,
      description: values.description,
      status: values.status,
    });
  };

  return (
    <form onSubmit={handleSubmit(submitForm)} className="space-y-5">
      <div>
        <Input id="project-name" placeholder="Введіть назву проєкту" {...register('name')} />
        {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>}
      </div>

      <div>
        <label
          htmlFor="project-description"
          className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300"
        >
          Опис проєкту
        </label>
        <textarea
          id="project-description"
          rows={4}
          placeholder="Опишіть мету та завдання проєкту"
          {...register('description')}
          className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:focus:ring-blue-950"
        />
        {errors.description && (
          <p className="mt-1 text-sm text-red-600">{errors.description.message}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="project-status"
          className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300"
        >
          Статус проєкту
        </label>
        <select
          id="project-status"
          {...register('status')}
          className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-blue-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
        >
          <option value="ACTIVE">Активний</option>
          <option value="COMPLETED">Завершений</option>
          <option value="ARCHIVED">Архівований</option>
        </select>
      </div>

      <div className="flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Скасувати
        </Button>

        <Button type="submit" isLoading={isSubmitting}>
          {project ? 'Зберегти зміни' : 'Створити проєкт'}
        </Button>
      </div>
    </form>
  );
}
