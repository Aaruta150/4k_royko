import { createServer } from 'node:http';
import app from './app.js';
import { prisma } from './db.js';
import redis from './config/redis.js';
import {
  initializeSocket,
  connectSocketRedis,
  closeSocketRedis
} from './socket/index.js';
import {
  waitForNotificationQueue,
  closeNotificationQueue
} from './queues/notification.queue.js';
import {
  startNotificationWorker,
  closeNotificationWorker
} from './workers/notification.worker.js';
import { updateRuntimeMetrics } from '../monitoring/metrics.js';

const port = Number(process.env.PORT || 3000);

async function start() {
  if (!process.env.DATABASE_URL) {
    throw new Error('Не задано DATABASE_URL у файлі .env');
  }

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET має містити щонайменше 32 символи');
  }

  if (
    !process.env.REFRESH_TOKEN_SECRET ||
    process.env.REFRESH_TOKEN_SECRET.length < 32
  ) {
    throw new Error('REFRESH_TOKEN_SECRET має містити щонайменше 32 символи');
  }

  await prisma.$connect();

  const redisStatus = await redis.ping();

  if (redisStatus !== 'PONG') {
    throw new Error('Не вдалося підключитися до Redis');
  }

  await connectSocketRedis();
  await waitForNotificationQueue();

  const httpServer = createServer(app);
  const io = initializeSocket(httpServer);

  const notificationWorker = startNotificationWorker();
  await notificationWorker.waitUntilReady();

  await updateRuntimeMetrics();

  const metricsTimer = setInterval(() => {
    updateRuntimeMetrics().catch(error => {
      process.stderr.write(
        `Metrics collection error: ${error.message}\n`
      );
    });
  }, 15000);

  metricsTimer.unref();

  httpServer.listen(port, () => {
    process.stdout.write(
      `TaskFlow API запущено: http://localhost:${port}\nДокументація: http://localhost:${port}/api/docs\n`
    );
    process.stdout.write('Redis успішно підключено\n');
    process.stdout.write('Socket.IO сервер запущено\n');
    process.stdout.write('BullMQ notification worker запущено\n');
    process.stdout.write(`Prometheus metrics: http://localhost:${port}/metrics\n`);
  });

  let shuttingDown = false;

  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;

    clearInterval(metricsTimer);

    io.close(async () => {
      await Promise.allSettled([
        prisma.$disconnect(),
        redis.quit(),
        closeSocketRedis(),
        closeNotificationWorker(),
        closeNotificationQueue()
      ]);

      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch(async error => {
  process.stderr.write(`${error.message}\n`);

  await Promise.allSettled([
    prisma.$disconnect(),
    closeSocketRedis(),
    closeNotificationWorker(),
    closeNotificationQueue()
  ]);

  redis.disconnect();
  process.exit(1);
});
