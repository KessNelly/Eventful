import dotenv from 'dotenv';
dotenv.config({ path: '.env' });

// Increase timeout for integration tests
jest.setTimeout(30000);

// Mock Redis if not available in CI
jest.mock('../src/config/redis', () => {
  const cache = new Map<string, string>();
  return {
    getRedis: () => ({
      connect: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn(),
      on: jest.fn(),
    }),
    cacheGet: jest.fn(async (key: string) => {
      const val = cache.get(key);
      return val ? JSON.parse(val) : null;
    }),
    cacheSet: jest.fn(async (key: string, value: unknown) => {
      cache.set(key, JSON.stringify(value));
    }),
    cacheDel: jest.fn(async (key: string | string[]) => {
      if (Array.isArray(key)) key.forEach((k) => cache.delete(k));
      else cache.delete(key);
    }),
    cacheDelPattern: jest.fn(async () => {}),
    buildCacheKey: (...parts: (string | number)[]) => `eventful:${parts.join(':')}`,
  };
});
