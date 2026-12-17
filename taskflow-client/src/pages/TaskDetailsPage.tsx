import { Link, useNavigate, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { taskService } from '@/services/taskService';
import { useDeleteTask } from '@/hooks/useTaskMutations';
import Button from '@/components/common/Button';
import { ErrorState } from '@/components/common/Feedback';
import { TableSkeleton } from '@/components/common/Skeleton';
export default function TaskDetailsPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ['task', id],
    queryFn: () => taskService.getById(id),
    enabled: id > 0,
  });
  const remove = useDeleteTask();
  if (query.isPending) return <TableSkeleton />;
  if (query.isError || !query.data)
    return <ErrorState message="Не вдалося завантажити завдання" onRetry={() => query.refetch()} />;
  const task = query.data.task;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/tasks" className="text-sm text-blue-600 hover:underline">
        ← Усі завдання
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{task.title}</h1>
          <p className="mt-2 text-gray-500 dark:text-gray-400">
            {task.project?.name ?? `Проєкт #${task.projectId}`}
          </p>
        </div>
        <div className="flex gap-2">
          <Link to={`/tasks/${id}/edit`}>
            <Button variant="secondary">Редагувати</Button>
          </Link>
          <Button
            variant="danger"
            isLoading={remove.isPending}
            onClick={() => {
              if (window.confirm(`Видалити завдання «${task.title}»?`))
                remove.mutate(id, { onSuccess: () => navigate('/tasks') });
            }}
          >
            Видалити
          </Button>
        </div>
      </div>
      <div className="rounded-xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-900">
        <h2 className="font-semibold">Опис</h2>
        <p className="mt-2 whitespace-pre-wrap text-gray-600 dark:text-gray-300">
          {task.description || 'Опис відсутній'}
        </p>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <p className="text-sm text-gray-500">Статус</p>
            <p className="mt-1 font-medium">{task.status}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Пріоритет</p>
            <p className="mt-1 font-medium">{task.priority}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Виконавець</p>
            <p className="mt-1 font-medium">{task.assignee?.name ?? 'Не призначено'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Автор</p>
            <p className="mt-1 font-medium">{task.createdBy.name}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Термін виконання</p>
            <p className="mt-1 font-medium">
              {task.dueDate ? new Date(task.dueDate).toLocaleDateString('uk-UA') : 'Не встановлено'}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Коментарі / вкладення</p>
            <p className="mt-1 font-medium">
              {task._count.comments} / {task._count.attachments}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
