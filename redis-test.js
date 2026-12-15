import Redis from 'ioredis';

const redis = new Redis({
  host: '127.0.0.1',
  port: 6379,
  maxRetriesPerRequest: 1
});

try {
  const result = await redis.ping();
  console.log('Redis connection:', result);
} catch (error) {
  console.error('Redis connection failed:', error.message);
  process.exitCode = 1;
} finally {
  await redis.quit();
}