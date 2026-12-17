import { useState } from 'react';
import { Link } from 'react-router';
import Input from '@/components/common/Input';
import Button from '@/components/common/Button';
import Pagination from '@/components/common/Pagination';
import DataTable from '@/components/common/DataTable';
import { TableSkeleton } from '@/components/common/Skeleton';
import { EmptyState, ErrorState } from '@/components/common/Feedback';
import { useTasks } from '@/hooks/useTasks';
import { useDebounce } from '@/hooks/useDebounce';
import { useDeleteTask } from '@/hooks/useTaskMutations';
import type { Task, TaskStatus, TaskPriority } from '@/types/task';

const statusLabel: Record<TaskStatus, string> = {
  TODO: 'До виконання',
  IN_PROGRESS: 'У роботі',
  REVIEW: 'На перевірці',
  DONE: 'Виконано',
};
const priorityLabel: Record<TaskPriority, string> = {
  LOW: 'Низький',
  MEDIUM: 'Середній',
  HIGH: 'Високий',
  URGENT: 'Терміновий',
};
export default function TasksPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const term = useDebounce(search);
  const query = useTasks({
    page,
    limit: 10,
    search: term || undefined,
    status: (status || undefined) as TaskStatus | undefined,
    priority: (priority || undefined) as TaskPriority | undefined,
    sortBy,
    order,
  });
  const remove = useDeleteTask();
  const columns = [
    {
      key: 'title',
      title: 'Завдання',
      render: (t: Task) => (
        <Link className="font-semibold text-blue-600 hover:underline" to={`/tasks/${t.id}`}>
          {t.title}
        </Link>
      ),
    },
    { key: 'project', title: 'Проєкт', render: (t: Task) => <span>#{t.projectId}</span> },
    { key: 'status', title: 'Статус', render: (t: Task) => statusLabel[t.status] },
    { key: 'priority', title: 'Пріоритет', render: (t: Task) => priorityLabel[t.priority] },
    {
      key: 'assignee',
      title: 'Виконавець',
      render: (t: Task) => t.assignee?.name ?? 'Не призначено',
    },
    {
      key: 'actions',
      title: 'Дії',
      render: (t: Task) => (
        <div className="flex gap-2">
          <Link to={`/tasks/${t.id}/edit`}>
            <Button size="sm" variant="secondary">
              Змінити
            </Button>
          </Link>
          <Button
            size="sm"
            variant="danger"
            disabled={remove.isPending}
            onClick={() => {
              if (window.confirm(`Видалити завдання «${t.title}»?`)) remove.mutate(t.id);
            }}
          >
            Видалити
          </Button>
        </div>
      ),
    },
  ];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Завдання</h1>
          <p className="mt-1 text-gray-500 dark:text-gray-400">
            Пошук, фільтрація та керування завданнями
          </p>
        </div>
        <Link to="/tasks/create">
          <Button>Створити завдання</Button>
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          aria-label="Пошук завдань"
          placeholder="Пошук..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          aria-label="Фільтр статусу"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
        >
          <option value="">Усі статуси</option>
          {Object.entries(statusLabel).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <select
          aria-label="Фільтр пріоритету"
          value={priority}
          onChange={(e) => {
            setPriority(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
        >
          <option value="">Усі пріоритети</option>
          {Object.entries(priorityLabel).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            aria-label="Сортування"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
          >
            <option value="createdAt">За датою створення</option>
            <option value="updatedAt">За оновленням</option>
            <option value="dueDate">За терміном</option>
            <option value="title">За назвою</option>
            <option value="priority">За пріоритетом</option>
            <option value="status">За статусом</option>
          </select>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setOrder(order === 'asc' ? 'desc' : 'asc')}
          >
            {order === 'asc' ? '↑' : '↓'}
          </Button>
        </div>
      </div>
      {query.isPending ? (
        <TableSkeleton />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : query.data.tasks.length === 0 ? (
        <EmptyState
          title="Завдань не знайдено"
          description="Спробуйте змінити фільтри або створити завдання."
        />
      ) : (
        <DataTable columns={columns} rows={query.data.tasks} />
      )}
      {query.data && (
        <Pagination
          page={query.data.pagination.page}
          totalPages={query.data.pagination.totalPages}
          onChange={setPage}
        />
      )}
    </div>
  );
}
