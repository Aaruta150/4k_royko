import { Queue } from 'bullmq';
import Redis from 'ioredis';

let connection = null;
let notificationQueue = null;

function getNotificationQueue() {
  if (!notificationQueue) {
    connection = new Redis(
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
      process.stderr.write(
        `Notification queue Redis error: ${error.message}\n`
      );
    });

    notificationQueue = new Queue('notifications', {
      connection,
      defaultJobOptions: {
        attempts: 5,
        backoff: {
          type: 'exponential',
          delay: 1000
        },
        removeOnComplete: {
          age: 86400,
          count: 1000
        },
        removeOnFail: {
          age: 604800
        }
      }
    });
  }

  return notificationQueue;
}

export async function enqueueNotificationBatch(notifications) {
  if (!Array.isArray(notifications) || notifications.length === 0) {
    return [];
  }

  const queue = getNotificationQueue();
  const batchSize = 50;
  const jobs = [];

  for (let i = 0; i < notifications.length; i += batchSize) {
    jobs.push({
      name: 'deliver-notification-batch',
      data: {
        notifications: notifications.slice(i, i + batchSize)
      }
    });
  }

  return queue.addBulk(jobs);
}

export async function waitForNotificationQueue() {
  await getNotificationQueue().waitUntilReady();
}

export async function closeNotificationQueue() {
  if (notificationQueue) {
    await notificationQueue.close();
    notificationQueue = null;
  }

  if (connection && connection.status !== 'end') {
    await connection.quit();
  }

  connection = null;
}

export async function getNotificationQueueMetrics() {
    const queue = getNotificationQueue();
  
    return queue.getJobCounts(
      'waiting',
      'active',
      'completed',
      'failed',
      'delayed'
    );
  }