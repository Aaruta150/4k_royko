import { useEffect } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useProjects } from '@/hooks/useProjects';
import { taskService } from '@/services/taskService';
import { useCreateTask, useUpdateTask } from '@/hooks/useTaskMutations';
import TaskForm from '@/components/tasks/TaskForm';
import { ErrorState } from '@/components/common/Feedback';
import { TableSkeleton } from '@/components/common/Skeleton';
import { getErrorMessage } from '@/utils/getErrorMessage';
import toast from 'react-hot-toast';
import type { TaskPayload } from '@/types/task';
export default function TaskFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const defaultProjectId = Number(searchParams.get('projectId')) || undefined;
  const projects = useProjects({ limit: 100 });
  const task = useQuery({
    queryKey: ['task', id],
    queryFn: () => taskService.getById(id),
    enabled: mode === 'edit' && id > 0,
  });
  const create = useCreateTask();
  const update = useUpdateTask();
  useEffect(() => {
    if (projects.isError) toast.error('Не вдалося завантажити список проєктів');
  }, [projects.isError]);
  if (projects.isPending || (mode === 'edit' && task.isPending)) return <TableSkeleton />;
  if (projects.isError || (mode === 'edit' && (task.isError || !task.data)))
    return (
      <ErrorState
        message="Не вдалося завантажити форму"
        onRetry={() => {
          projects.refetch();
          task.refetch();
        }}
      />
    );
  const selectedTask = mode === 'edit' ? task.data?.task : null;
  const submit = (data: TaskPayload) => {
    if (mode === 'edit')
      update.mutate(
        { id, data },
        {
          onSuccess: () => navigate(`/tasks/${id}`),
          onError: (error) => toast.error(getErrorMessage(error, 'Не вдалося зберегти завдання')),
        }
      );
    else
      create.mutate(data, {
        onSuccess: (result) => navigate(`/tasks/${result.task.id}`),
        onError: (error) => toast.error(getErrorMessage(error, 'Не вдалося створити завдання')),
      });
  };
  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/tasks" className="text-sm text-blue-600 hover:underline">
        ← До списку завдань
      </Link>
      <h1 className="mb-6 mt-3 text-3xl font-bold">
        {mode === 'edit' ? 'Редагування завдання' : 'Нове завдання'}
      </h1>
      {projects.data.projects.length === 0 ? (
        <ErrorState message="Спочатку створіть проєкт, у якому можна додати завдання." />
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
          <TaskForm
            task={selectedTask}
            projects={projects.data.projects}
            defaultProjectId={defaultProjectId}
            isSubmitting={create.isPending || update.isPending}
            onSubmit={submit}
            onCancel={() => navigate(mode === 'edit' ? `/tasks/${id}` : '/tasks')}
          />
        </div>
      )}
    </div>
  );
}
