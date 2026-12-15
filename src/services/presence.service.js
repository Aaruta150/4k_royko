import redis from '../config/redis.js';

const PRESENCE_TTL = 90;
const HEARTBEAT_INTERVAL = 30;

const registerScript = `
  redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[1])
  local count = redis.call('ZCARD', KEYS[1])
  redis.call('ZADD', KEYS[1], ARGV[2], ARGV[3])
  redis.call('EXPIRE', KEYS[1], ARGV[4])
  if count == 0 then return 1 end
  return 0
`;

const refreshScript = `
  redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[1])
  redis.call('ZADD', KEYS[1], ARGV[2], ARGV[3])
  redis.call('EXPIRE', KEYS[1], ARGV[4])
  return 1
`;

const unregisterScript = `
  redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[1])
  redis.call('ZREM', KEYS[1], ARGV[2])
  local count = redis.call('ZCARD', KEYS[1])
  if count == 0 then
    redis.call('DEL', KEYS[1])
    return 1
  end
  redis.call('EXPIRE', KEYS[1], ARGV[3])
  return 0
`;

function getPresenceKey(userId) {
  return `presence:user:${userId}`;
}

function getTimestamps() {
  const now = Date.now();
  return {
    now,
    expiresAt: now + PRESENCE_TTL * 1000
  };
}

export async function registerSocket(userId, socketId) {
  const { now, expiresAt } = getTimestamps();

  const result = await redis.eval(
    registerScript,
    1,
    getPresenceKey(userId),
    now,
    expiresAt,
    socketId,
    PRESENCE_TTL
  );

  return Number(result) === 1;
}

export async function refreshSocket(userId, socketId) {
  const { now, expiresAt } = getTimestamps();

  await redis.eval(
    refreshScript,
    1,
    getPresenceKey(userId),
    now,
    expiresAt,
    socketId,
    PRESENCE_TTL
  );
}

export async function unregisterSocket(userId, socketId) {
  const { now } = getTimestamps();

  const result = await redis.eval(
    unregisterScript,
    1,
    getPresenceKey(userId),
    now,
    socketId,
    PRESENCE_TTL
  );

  return Number(result) === 1;
}

export function getPresenceHeartbeatInterval() {
  return HEARTBEAT_INTERVAL * 1000;
}
