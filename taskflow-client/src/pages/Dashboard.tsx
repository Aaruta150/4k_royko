import { Link } from 'react-router';
import { useProjects } from '@/hooks/useProjects';
import { useTasks } from '@/hooks/useTasks';
import { CardSkeleton } from '@/components/common/Skeleton';
import { ErrorState, EmptyState } from '@/components/common/Feedback';
import Button from '@/components/common/Button';
const statusLabels = {
  TODO: 'До виконання',
  IN_PROGRESS: 'У роботі',
  REVIEW: 'На перевірці',
  DONE: 'Виконано',
};
const priorityLabels = {
  LOW: 'Низький',
  MEDIUM: 'Середній',
  HIGH: 'Високий',
  URGENT: 'Терміновий',
};
const projectStatusLabels = {
  ACTIVE: 'Активний',
  COMPLETED: 'Завершений',
  ARCHIVED: 'Архівований',
};
export default function Dashboard() {
  const projectsQuery = useProjects({ limit: 100 });
  const tasksQuery = useTasks({ limit: 100 });
  const projects = projectsQuery.data?.projects ?? [];
  const tasks = tasksQuery.data?.tasks ?? [];
  if (projectsQuery.isPending || tasksQuery.isPending)
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Панель керування</h1>
        <CardSkeleton count={4} />
      </div>
    );
  if (projectsQuery.isError || tasksQuery.isError)
    return (
      <ErrorState
        onRetry={() => {
          projectsQuery.refetch();
          tasksQuery.refetch();
        }}
      />
    );
  const completed = tasks.filter((task) => task.status === 'DONE').length;
  const inProgress = tasks.filter((task) => task.status === 'IN_PROGRESS').length;
  const stats = [
    { label: 'Усього проєктів', value: projectsQuery.data.pagination.total },
    { label: 'Усього завдань', value: tasksQuery.data.pagination.total },
    { label: 'У роботі', value: inProgress },
    { label: 'Виконано', value: completed },
  ];
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Панель керування</h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">Огляд робочого простору TaskFlow.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/projects">
            <Button variant="secondary">Усі проєкти</Button>
          </Link>
          <Link to="/tasks">
            <Button>Усі завдання</Button>
          </Link>
        </div>
      </div>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900"
          >
            <p className="text-sm text-gray-500 dark:text-gray-400">{stat.label}</p>
            <p className="mt-2 text-3xl font-bold">{stat.value}</p>
          </div>
        ))}
      </section>
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Мої проєкти</h2>
          <Link to="/projects" className="text-sm text-blue-600 hover:underline">
            Переглянути всі
          </Link>
        </div>
        {projects.length === 0 ? (
          <EmptyState
            title="Поки що немає проєктів"
            description="Створіть перший проєкт, щоб почати роботу."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.slice(0, 6).map((project) => (
              <Link
                key={project.id}
                to={`/projects/${project.id}`}
                className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-gray-800 dark:bg-gray-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold">{project.name}</h3>
                  <span className="rounded-full bg-blue-50 px-2 py-1 text-xs text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    {projectStatusLabels[project.status]}
                  </span>
                </div>
                <p className="mt-3 min-h-10 text-sm text-gray-500 dark:text-gray-400">
                  {project.description || 'Опис відсутній'}
                </p>
                <p className="mt-4 text-xs text-gray-500">
                  Учасники: {project._count.members ?? 0} · Завдання: {project._count.tasks}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Останні завдання</h2>
          <Link to="/tasks" className="text-sm text-blue-600 hover:underline">
            Переглянути всі
          </Link>
        </div>
        {tasks.length === 0 ? (
          <EmptyState title="Поки що немає завдань" />
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {tasks.slice(0, 5).map((task) => (
                <Link
                  key={task.id}
                  to={`/tasks/${task.id}`}
                  className="flex flex-col justify-between gap-3 p-4 hover:bg-gray-50 sm:flex-row sm:items-center dark:hover:bg-gray-800"
                >
                  <div>
                    <h3 className="font-medium">{task.title}</h3>
                    <p className="mt-1 text-sm text-gray-500">
                      {task.assignee
                        ? `Виконавець: ${task.assignee.name}`
                        : 'Виконавця не призначено'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                      {statusLabels[task.status]}
                    </span>
                    <span className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                      {priorityLabels[task.priority]}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
