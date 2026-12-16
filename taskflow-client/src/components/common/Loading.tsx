interface LoadingProps {
  text?: string;
  className?: string;
}

export default function Loading({ text = 'Завантаження...', className = '' }: LoadingProps) {
  return (
    <div
      className={`flex items-center justify-center gap-3 py-6 ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600" />
      <span className="text-sm text-gray-600 dark:text-gray-300">{text}</span>
    </div>
  );
}
