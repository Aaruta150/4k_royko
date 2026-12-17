import { Link, useLocation } from 'react-router';
const labels: Record<string, string> = {
  dashboard: 'Панель керування',
  projects: 'Проєкти',
  tasks: 'Завдання',
  create: 'Створення',
  edit: 'Редагування',
};
export default function Breadcrumbs() {
  const location = useLocation();
  const parts = location.pathname.split('/').filter(Boolean);
  if (!parts.length || ['login', 'register'].includes(parts[0])) return null;
  const entries = [{ label: 'Головна', to: '/' }];
  let path = '';
  parts.forEach((part) => {
    path += `/${part}`;
    entries.push({ label: /^\d+$/.test(part) ? `#${part}` : (labels[part] ?? part), to: path });
  });
  return (
    <nav
      aria-label="Хлібні крихти"
      className="mb-6 flex flex-wrap items-center gap-2 text-sm text-gray-500 dark:text-gray-400"
    >
      {entries.map((entry, i) => (
        <span key={entry.to} className="flex items-center gap-2">
          {i > 0 && <span aria-hidden="true">/</span>}
          {i === entries.length - 1 ? (
            <span className="font-medium text-gray-900 dark:text-white">{entry.label}</span>
          ) : (
            <Link className="hover:text-blue-600" to={entry.to}>
              {entry.label}
            </Link>
          )}
        </span>
      ))}
    </nav>
  );
}
