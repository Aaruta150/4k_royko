import { Link } from 'react-router';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import Badge from '@/components/common/Badge';

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="py-12 text-center sm:py-20">
        <Badge variant="info">TaskFlow Project</Badge>

        <h1 className="mt-5 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl dark:text-white">
          Керуйте завданнями ефективніше
        </h1>

        <p className="mx-auto mt-5 max-w-2xl text-lg text-gray-600 dark:text-gray-400">
          TaskFlow — система управління завданнями та проєктами, яка допомагає організовувати
          роботу, контролювати процеси та досягати цілей.
        </p>

        <div className="mt-8">
          <Link to="/about">
            <Button size="lg">Дізнатися більше</Button>
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <Card title="Управління завданнями">
          <p className="text-gray-600 dark:text-gray-400">
            Створюйте завдання, визначайте пріоритети та відстежуйте їх виконання.
          </p>
        </Card>

        <Card title="Спільна робота">
          <p className="text-gray-600 dark:text-gray-400">
            Організовуйте проєкти та взаємодійте з учасниками команди.
          </p>
        </Card>

        <Card title="Контроль процесів">
          <p className="text-gray-600 dark:text-gray-400">
            Слідкуйте за статусами завдань і прогресом виконання роботи.
          </p>
        </Card>
      </section>
    </div>
  );
}
