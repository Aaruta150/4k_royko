import { createHash } from 'node:crypto';
import redis from '../config/redis.js';

const VERSION_KEY = 'taskflow:cache:version';

function isTestEnvironment() {
  return process.env.NODE_ENV === 'test' ||
    Boolean(process.env.NODE_TEST_CONTEXT);
}

export function cacheResponse(namespace, ttl = 30) {
  return async (req, res, next) => {
    if (
      isTestEnvironment() ||
      req.method !== 'GET' ||
      !req.user
    ) {
      return next();
    }

    let cacheKey;

    try {
      const version = await redis.get(VERSION_KEY) || '1';
      const requestHash = createHash('sha256')
        .update(req.originalUrl)
        .digest('hex');

      cacheKey = [
        'taskflow:cache',
        `v${version}`,
        namespace,
        `user:${req.user.id}`,
        `role:${req.user.role}`,
        requestHash
      ].join(':');

      const cached = await redis.get(cacheKey);

      if (cached) {
        res.set('X-Cache', 'HIT');
        return res.json(JSON.parse(cached));
      }
    } catch (error) {
      process.stderr.write(
        `Cache read error: ${error.message}\n`
      );
      return next();
    }

    const originalJson = res.json.bind(res);

    res.json = body => {
      if (res.statusCode === 200 && cacheKey) {
        redis.set(
          cacheKey,
          JSON.stringify(body),
          'EX',
          ttl
        ).catch(error => {
          process.stderr.write(
            `Cache write error: ${error.message}\n`
          );
        });
      }

      res.set('X-Cache', 'MISS');
      return originalJson(body);
    };

    next();
  };
}

export async function invalidateCache(req, res, next) {
  if (isTestEnvironment()) {
    return next();
  }

  try {
    await redis.incr(VERSION_KEY);
  } catch (error) {
    process.stderr.write(
      `Cache invalidation error: ${error.message}\n`
    );
  }

  next();
}
