import type { ReactNode } from 'react';
export default function DataList({ children }: { children: ReactNode }) {
  return (
    <div className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white dark:divide-gray-800 dark:border-gray-800 dark:bg-gray-900">
      {children}
    </div>
  );
}
