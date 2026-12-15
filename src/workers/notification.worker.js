import { Worker } from 'bullmq';
import Redis from 'ioredis';
import { emitUserEvent } from '../socket/index.js';

const connection = new Redis(
  process.env.REDIS_URL || 'redis://127.0.0.1:6379',
  {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    retryStrategy(times) {
      return Math.min(times * 200, 2000);
    }
  }
);

connection.on('error', error => {
  process.stderr.write(`Notification worker Redis error: ${error.message}\n`);
});

let worker = null;

export function startNotificationWorker() {
  if (worker) return worker;

  worker = new Worker(
    'notifications',
    async job => {
      const notifications = job.data.notifications;

      if (!Array.isArray(notifications)) {
        throw new Error('Некоректні дані завдання сповіщень');
      }

      for (const notification of notifications) {
        await emitUserEvent(
          notification.userId,
          'notification:new',
          notification
        );
      }

      return {
        processed: notifications.length
      };
    },
    {
      connection,
      concurrency: 5,
      limiter: {
        max: 100,
        duration: 1000
      }
    }
  );

  worker.on('completed', job => {
    process.stdout.write(
      `Notification batch completed: ${job.id}\n`
    );
  });

  worker.on('failed', (job, error) => {
    process.stderr.write(
      `Notification batch failed (${job?.id}): ${error.message}\n`
    );
  });

  worker.on('error', error => {
    process.stderr.write(
      `Notification worker error: ${error.message}\n`
    );
  });

  return worker;
}

export async function closeNotificationWorker() {
  if (worker) {
    await worker.close();
    worker = null;
  }

  if (connection.status !== 'end') {
    await connection.quit();
  }
}
