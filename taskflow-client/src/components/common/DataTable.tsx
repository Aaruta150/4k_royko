import type { ReactNode } from 'react';
export interface DataColumn<T> {
  key: string;
  title: string;
  render: (item: T) => ReactNode;
}
export default function DataTable<T extends { id: number }>({
  columns,
  rows,
}: {
  columns: DataColumn<T>[];
  rows: T[];
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-800">
        <thead className="bg-gray-50 dark:bg-gray-800">
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500"
              >
                {c.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
          {rows.map((row) => (
            <tr key={row.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/60">
              {columns.map((c) => (
                <td key={c.key} className="px-5 py-4 text-sm text-gray-700 dark:text-gray-300">
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
