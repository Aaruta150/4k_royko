import Button from '@/components/common/Button';
export function ErrorState({
  message = 'Не вдалося завантажити дані',
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950"
    >
      <h2 className="font-semibold text-red-700 dark:text-red-300">{message}</h2>
      <p className="mt-1 text-sm text-red-600 dark:text-red-400">
        Перевір підключення до сервера та свої права доступу.
      </p>
      {onRetry && (
        <Button className="mt-4" variant="danger" onClick={onRetry}>
          Повторити
        </Button>
      )}
    </div>
  );
}
export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-gray-300 p-10 text-center dark:border-gray-700">
      <p className="font-medium text-gray-800 dark:text-gray-200">{title}</p>
      {description && (
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{description}</p>
      )}
    </div>
  );
}
