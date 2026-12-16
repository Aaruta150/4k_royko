import { Link, NavLink } from 'react-router';
import { useTheme } from '@/hooks/useTheme';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `text-sm font-medium transition-colors ${
    isActive
      ? 'text-blue-600 dark:text-blue-400'
      : 'text-gray-600 hover:text-blue-600 dark:text-gray-300 dark:hover:text-blue-400'
  }`;

export default function Header() {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="border-b border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <Link to="/" className="text-2xl font-bold text-blue-600">
          TaskFlow
        </Link>

        <div className="flex items-center gap-4 sm:gap-6">
          <NavLink to="/" end className={navLinkClass}>
            Головна
          </NavLink>

          <NavLink to="/about" className={navLinkClass}>
            Про проєкт
          </NavLink>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Увімкнути світлу тему' : 'Увімкнути темну тему'}
            title={theme === 'dark' ? 'Світла тема' : 'Темна тема'}
            className="rounded-lg border border-gray-300 px-3 py-2 text-lg transition hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-800"
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </div>
      </nav>
    </header>
  );
}
