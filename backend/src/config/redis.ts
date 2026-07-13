import Redis from 'ioredis';
import { config } from './index';
import { logger } from '../utils/logger';

let redisClient: Redis | null = null;

export const getRedisClient = (): Redis => {
  if (!redisClient) {
    redisClient = new Redis(config.redis.url, {
      maxRetriesPerRequest: null,
      retryStrategy: (times) => Math.min(times * 200, 5000),
    });

    redisClient.on('connect', () => logger.info('Redis connected'));
    redisClient.on('error', (err) => logger.error('Redis error', { error: err.message }));
  }
  return redisClient;
};

export const cacheGet = async <T>(key: string): Promise<T | null> => {
  const data = await getRedisClient().get(key);
  return data ? JSON.parse(data) : null;
};

export const cacheSet = async (key: string, value: unknown, ttlSeconds?: number): Promise<void> => {
  const serialized = JSON.stringify(value);
  if (ttlSeconds) {
    await getRedisClient().setex(key, ttlSeconds, serialized);
  } else {
    await getRedisClient().set(key, serialized);
  }
};

export const cacheDel = async (key: string): Promise<void> => {
  await getRedisClient().del(key);
};

export const cacheDelPattern = async (pattern: string): Promise<void> => {
  const keys = await getRedisClient().keys(pattern);
  if (keys.length > 0) {
    await getRedisClient().del(...keys);
  }
};

export const getRedisStatus = (): string => {
  if (!redisClient) return 'disconnected';
  return redisClient.status === 'ready' ? 'connected' : redisClient.status;
};

export const disconnectRedis = async (): Promise<void> => {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
  }
};
