import Redis from 'ioredis';
import { config } from './index';

let redis: Redis | null = null;

export function getRedis(): Redis {
  if (!redis) {
    redis = new Redis(config.redisUrl, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
      retryStrategy(times) {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
    });

    redis.on('error', (err) => {
      console.error('Redis error:', err.message);
    });

    redis.on('connect', () => {
      if (config.isDev) console.log('✅ Redis connected');
    });
  }
  return redis;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const client = getRedis();
    const data = await client.get(key);
    if (!data) return null;
    return JSON.parse(data) as T;
  } catch (error) {
    console.error(`Cache GET error for key ${key}:`, error);
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds = config.cacheTtl): Promise<void> {
  try {
    const client = getRedis();
    await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch (error) {
    console.error(`Cache SET error for key ${key}:`, error);
  }
}

export async function cacheDel(key: string | string[]): Promise<void> {
  try {
    const client = getRedis();
    if (Array.isArray(key)) {
      if (key.length > 0) await client.del(...key);
    } else {
      await client.del(key);
    }
  } catch (error) {
    console.error(`Cache DEL error:`, error);
  }
}

export async function cacheDelPattern(pattern: string): Promise<void> {
  try {
    const client = getRedis();
    const keys = await client.keys(pattern);
    if (keys.length > 0) {
      await client.del(...keys);
    }
  } catch (error) {
    console.error(`Cache DEL pattern error for ${pattern}:`, error);
  }
}

export function buildCacheKey(...parts: (string | number)[]): string {
  return `eventful:${parts.join(':')}`;
}

export default getRedis;
