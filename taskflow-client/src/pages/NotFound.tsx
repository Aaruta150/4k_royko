import { Link } from 'react-router';
import Button from '@/components/common/Button';

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <h1 className="text-8xl font-bold text-blue-600">404</h1>

      <h2 className="mt-4 text-2xl font-semibold text-gray-900 dark:text-white">
        Сторінку не знайдено
      </h2>

      <p className="mt-3 text-gray-600 dark:text-gray-400">
        Сторінка, яку ви шукаєте, не існує або була переміщена.
      </p>

      <Link to="/" className="mt-6">
        <Button>На головну</Button>
      </Link>
    </div>
  );
}
