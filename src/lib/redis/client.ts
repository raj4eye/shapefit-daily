import { Redis } from '@upstash/redis';

// Singleton Redis client (Upstash serverless-friendly)
const globalForRedis = globalThis as unknown as { redis: Redis };

export const redis =
  globalForRedis.redis ??
  new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  });

if (process.env.NODE_ENV !== 'production') {
  globalForRedis.redis = redis;
}

// Key helpers
export const leaderboardKey = (date: string) => `leaderboard:${date}`;
export const dailyPlayKey = (userId: string, date: string) => `plays:${userId}:${date}`;
export const rateLimitKey = (ip: string) => `ratelimit:${ip}`;
