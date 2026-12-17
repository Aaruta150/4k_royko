import { useState } from 'react';
import { Link } from 'react-router';
import { useProjects } from '@/hooks/useProjects';
import { useCreateProject, useDeleteProject, useUpdateProject } from '@/hooks/useProjectMutations';
import { useDebounce } from '@/hooks/useDebounce';
import ProjectForm from '@/components/projects/ProjectForm';
import Button from '@/components/common/Button';
import Input from '@/components/common/Input';
import Pagination from '@/components/common/Pagination';
import DataGrid from '@/components/common/DataGrid';
import { CardSkeleton } from '@/components/common/Skeleton';
import { EmptyState, ErrorState } from '@/components/common/Feedback';
import type { Project } from '@/types/project';
import type { ProjectPayload } from '@/services/projectService';

const statusNames = { ACTIVE: 'Активний', COMPLETED: 'Завершений', ARCHIVED: 'Архівований' };
export default function ProjectsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState<Project | null>(null);
  const [creating, setCreating] = useState(false);
  const term = useDebounce(search);
  const query = useProjects({
    page,
    limit: 9,
    search: term || undefined,
    status: (status || undefined) as Project['status'] | undefined,
  });
  const create = useCreateProject();
  const update = useUpdateProject();
  const remove = useDeleteProject();
  const submit = (data: ProjectPayload) => {
    if (editing) update.mutate({ id: editing.id, data }, { onSuccess: () => setEditing(null) });
    else create.mutate(data, { onSuccess: () => setCreating(false) });
  };
  const deleteProject = (project: Project) => {
    if (window.confirm(`Видалити проєкт «${project.name}» разом із пов'язаними завданнями?`))
      remove.mutate(project.id);
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold">Проєкти</h1>
          <p className="mt-1 text-gray-500 dark:text-gray-400">Керування робочими проєктами</p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setCreating(true);
          }}
        >
          Створити проєкт
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
        <Input
          aria-label="Пошук проєктів"
          placeholder="Пошук за назвою або описом..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          aria-label="Фільтр за статусом"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-800"
        >
          <option value="">Усі статуси</option>
          <option value="ACTIVE">Активні</option>
          <option value="COMPLETED">Завершені</option>
          <option value="ARCHIVED">Архівовані</option>
        </select>
      </div>
      {query.isPending ? (
        <CardSkeleton count={6} />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : query.data.projects.length === 0 ? (
        <EmptyState
          title="Проєктів не знайдено"
          description="Змініть параметри пошуку або створіть новий проєкт."
        />
      ) : (
        <DataGrid>
          {query.data.projects.map((p) => (
            <article
              key={p.id}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold">{p.name}</h2>
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  {statusNames[p.status]}
                </span>
              </div>
              <p className="mt-3 min-h-12 text-sm text-gray-500 dark:text-gray-400">
                {p.description || 'Опис відсутній'}
              </p>
              <div className="mt-4 flex gap-4 text-xs text-gray-500">
                <span>Учасники: {p._count.members}</span>
                <span>Завдання: {p._count.tasks}</span>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link to={`/projects/${p.id}`}>
                  <Button size="sm">Відкрити</Button>
                </Link>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setCreating(false);
                    setEditing(p);
                  }}
                >
                  Редагувати
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={remove.isPending}
                  onClick={() => deleteProject(p)}
                >
                  Видалити
                </Button>
              </div>
            </article>
          ))}
        </DataGrid>
      )}
      {query.data && (
        <Pagination
          page={query.data.pagination.page}
          totalPages={query.data.pagination.totalPages}
          onChange={setPage}
        />
      )}
      {(creating || editing) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setCreating(false);
              setEditing(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-dialog-title"
            className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl dark:bg-gray-900"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="project-dialog-title" className="text-xl font-semibold">
                {editing ? 'Редагувати проєкт' : 'Новий проєкт'}
              </h2>
              <button
                type="button"
                aria-label="Закрити"
                onClick={() => {
                  setCreating(false);
                  setEditing(null);
                }}
                className="text-2xl text-gray-500"
              >
                ×
              </button>
            </div>
            <ProjectForm
              project={editing}
              isSubmitting={create.isPending || update.isPending}
              onSubmit={submit}
              onCancel={() => {
                setCreating(false);
                setEditing(null);
              }}
            />
          </section>
        </div>
      )}
    </div>
  );
}
