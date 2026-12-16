export default function Footer() {
  return (
    <footer className="border-t border-gray-200 bg-gray-100 py-6 dark:border-gray-800 dark:bg-gray-900">
      <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          © {new Date().getFullYear()} TaskFlow. Система управління завданнями.
        </p>
      </div>
    </footer>
  );
}
