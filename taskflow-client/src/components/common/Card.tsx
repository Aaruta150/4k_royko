import type { ComponentProps } from 'react';

interface CardProps extends ComponentProps<'div'> {
  title?: string;
}

export default function Card({ title, className = '', children, ...props }: CardProps) {
  return (
    <div
      className={`rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-900 ${className}`}
      {...props}
    >
      {title && (
        <h3 className="mb-3 text-lg font-semibold text-gray-900 dark:text-white">{title}</h3>
      )}
      {children}
    </div>
  );
}
