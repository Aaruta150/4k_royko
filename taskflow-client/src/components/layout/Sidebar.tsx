import { useState } from 'react';
import { NavLink } from 'react-router';
const links = [
  { to: '/dashboard', label: 'Огляд', icon: '⌂' },
  { to: '/projects', label: 'Проєкти', icon: '▦' },
  { to: '/tasks', label: 'Завдання', icon: '✓' },
];
export default function Sidebar() {
  const [open, setOpen] = useState(false);
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition ${isActive ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300' : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'}`;
  return (
    <>
      <div className="mb-5 lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm dark:border-gray-700"
        >
          {open ? 'Закрити меню' : '☰ Меню розділів'}
        </button>
        {open && (
          <nav className="mt-3 grid gap-1 rounded-xl border border-gray-200 bg-white p-2 dark:border-gray-800 dark:bg-gray-900">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={() => setOpen(false)}
                className={linkClass}
              >
                <span>{link.icon}</span>
                {link.label}
              </NavLink>
            ))}
          </nav>
        )}
      </div>
      <aside className="hidden w-56 shrink-0 lg:block">
        <div className="sticky top-6 rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-900">
          <p className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
            Робочий простір
          </p>
          <nav className="grid gap-1">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} className={linkClass}>
                <span>{link.icon}</span>
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>
    </>
  );
}
