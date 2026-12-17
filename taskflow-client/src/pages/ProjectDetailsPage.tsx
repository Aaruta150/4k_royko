import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { projectService } from '@/services/projectService';
import { useTasks } from '@/hooks/useTasks';
import Button from '@/components/common/Button';
import { ErrorState, EmptyState } from '@/components/common/Feedback';
import { TableSkeleton } from '@/components/common/Skeleton';
export default function ProjectDetailsPage() {
  const id = Number(useParams().id);
  const project = useQuery({
    queryKey: ['project', id],
    queryFn: () => projectService.getById(id),
    enabled: Number.isInteger(id) && id > 0,
  });
  const tasks = useTasks({ projectId: id, limit: 100 });
  if (project.isPending) return <TableSkeleton />;
  if (project.isError || !project.data)
    return <ErrorState message="Не вдалося завантажити проєкт" onRetry={() => project.refetch()} />;
  const p = project.data.project;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to="/projects" className="text-sm text-blue-600 hover:underline">
            ← Усі проєкти
          </Link>
          <h1 className="mt-3 text-3xl font-bold">{p.name}</h1>
          <p className="mt-2 text-gray-500 dark:text-gray-400">
            {p.description || 'Опис відсутній'}
          </p>
        </div>
        <Link to={`/tasks/create?projectId=${id}`}>
          <Button>Додати завдання</Button>
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 p-5 dark:border-gray-800">
          <p className="text-sm text-gray-500">Статус</p>
          <p className="mt-2 font-semibold">{p.status}</p>
        </div>
        <div className="rounded-xl border border-gray-200 p-5 dark:border-gray-800">
          <p className="text-sm text-gray-500">Учасники</p>
          <p className="mt-2 font-semibold">{p.members?.length ?? 0}</p>
        </div>
        <div className="rounded-xl border border-gray-200 p-5 dark:border-gray-800">
          <p className="text-sm text-gray-500">Завдання</p>
          <p className="mt-2 font-semibold">{p._count?.tasks ?? 0}</p>
        </div>
      </div>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Завдання проєкту</h2>
        {tasks.isPending ? (
          <TableSkeleton />
        ) : tasks.isError ? (
          <ErrorState onRetry={() => tasks.refetch()} />
        ) : tasks.data.tasks.length === 0 ? (
          <EmptyState title="У проєкті ще немає завдань" />
        ) : (
          <div className="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
            {tasks.data.tasks.map((t) => (
              <Link
                key={t.id}
                to={`/tasks/${t.id}`}
                className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-gray-50 dark:hover:bg-gray-900"
              >
                <span className="font-medium">{t.title}</span>
                <span className="text-sm text-gray-500">
                  {t.status} · {t.priority}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
