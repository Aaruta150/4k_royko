import Card from '@/components/common/Card';

export default function About() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Про TaskFlow</h1>

      <Card title="Призначення проєкту">
        <p className="leading-relaxed text-gray-600 dark:text-gray-400">
          TaskFlow — вебсистема для управління завданнями та проєктами. Вона призначена для
          спрощення планування роботи, розподілу завдань між учасниками та контролю їх виконання.
        </p>
      </Card>

      <Card title="Технології">
        <ul className="list-inside list-disc space-y-2 text-gray-600 dark:text-gray-400">
          <li>React та TypeScript</li>
          <li>Vite</li>
          <li>Tailwind CSS</li>
          <li>React Router</li>
          <li>Axios</li>
          <li>Node.js та Express.js</li>
          <li>PostgreSQL</li>
        </ul>
      </Card>
    </div>
  );
}
