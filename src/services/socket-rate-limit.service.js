import { randomUUID } from 'node:crypto';
import redis from '../config/redis.js';

const WINDOW_MS = 60 * 1000;

const RATE_LIMITS = {
  'project:join': 10,
  'project:leave': 20,
  'events:recover': 6
};

const rateLimitScript = `
  redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[1] - ARGV[2])

  local count = redis.call('ZCARD', KEYS[1])
  local limit = tonumber(ARGV[3])

  if count >= limit then
    local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
    local retryAfter = tonumber(oldest[2]) + tonumber(ARGV[2]) - tonumber(ARGV[1])

    return {0, math.max(1, math.ceil(retryAfter / 1000))}
  end

  redis.call('ZADD', KEYS[1], ARGV[1], ARGV[4])
  redis.call('PEXPIRE', KEYS[1], ARGV[2])

  return {1, 0}
`;

export async function consumeSocketRateLimit(userId, event) {
  const limit = RATE_LIMITS[event];

  if (!limit) {
    return {
      allowed: true,
      retryAfter: 0
    };
  }

  const now = Date.now();
  const key = `socket-rate-limit:${userId}:${event}`;

  const result = await redis.eval(
    rateLimitScript,
    1,
    key,
    now,
    WINDOW_MS,
    limit,
    `${now}:${randomUUID()}`
  );

  return {
    allowed: Number(result[0]) === 1,
    retryAfter: Number(result[1])
  };
}

export function getSocketRateLimits() {
  return {
    windowMs: WINDOW_MS,
    limits: { ...RATE_LIMITS }
  };
}
