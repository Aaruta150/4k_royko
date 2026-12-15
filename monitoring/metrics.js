import client from 'prom-client';
import redis from '../src/config/redis.js';
import { getNotificationQueueMetrics } from '../src/queues/notification.queue.js';
import { getSocketConnectionCount } from '../src/socket/index.js';

export const register = new client.Registry();

register.setDefaultLabels({
  application: 'taskflow'
});

client.collectDefaultMetrics({
  register,
  prefix: 'taskflow_'
});

export const httpRequestsTotal = new client.Counter({
  name: 'taskflow_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register]
});

export const httpRequestDuration = new client.Histogram({
  name: 'taskflow_http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register]
});

export const activeSocketConnections = new client.Gauge({
  name: 'taskflow_websocket_connections_active',
  help: 'Number of active local WebSocket connections',
  registers: [register]
});

export const redisAvailable = new client.Gauge({
  name: 'taskflow_redis_available',
  help: 'Redis availability: 1 when available, 0 otherwise',
  registers: [register]
});

export const notificationQueueJobs = new client.Gauge({
  name: 'taskflow_notification_queue_jobs',
  help: 'Number of notification jobs by state',
  labelNames: ['state'],
  registers: [register]
});

export function collectHttpMetrics(req, res, next) {
  if (req.path === '/metrics') {
    return next();
  }

  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const route = req.route
      ? `${req.baseUrl || ''}${req.route.path}`
      : 'unmatched';

    const labels = {
      method: req.method,
      route,
      status_code: String(res.statusCode)
    };

    const duration = Number(process.hrtime.bigint() - start) / 1e9;

    httpRequestsTotal.inc(labels);
    httpRequestDuration.observe(labels, duration);
  });

  next();
}

export async function updateRuntimeMetrics() {
  activeSocketConnections.set(getSocketConnectionCount());

  try {
    const result = await redis.ping();
    redisAvailable.set(result === 'PONG' ? 1 : 0);
  } catch {
    redisAvailable.set(0);
  }

  try {
    const counts = await getNotificationQueueMetrics();

    for (const state of ['waiting', 'active', 'completed', 'failed', 'delayed']) {
      notificationQueueJobs.set(
        { state },
        counts[state] || 0
      );
    }
  } catch {
    for (const state of ['waiting', 'active', 'completed', 'failed', 'delayed']) {
      notificationQueueJobs.set({ state }, 0);
    }
  }
}

export async function getMetrics() {
  await updateRuntimeMetrics();
  return register.metrics();
}

export function getMetricsContentType() {
  return register.contentType;
}

