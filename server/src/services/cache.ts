import Redis from 'ioredis';
import { env } from '../config/env';

/** Redis-backed cache with an in-memory fallback so local dev and tests need no Redis. */
const mem = new Map<string, { v: string; exp: number }>();
let redis: Redis | null = null;

if (env.REDIS_URL) {
  redis = new Redis(env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1, enableOfflineQueue: false });
  redis.on('error', () => undefined); // never crash the API because the cache is down
  redis.connect().catch(() => { redis = null; });
}

export const cache = {
  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = redis ? await redis.get(key) : (mem.get(key) && mem.get(key)!.exp > Date.now() ? mem.get(key)!.v : null);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch { return null; }
  },
  async set(key: string, value: unknown, ttlSec = 30) {
    const raw = JSON.stringify(value);
    try {
      if (redis) await redis.set(key, raw, 'EX', ttlSec);
      else mem.set(key, { v: raw, exp: Date.now() + ttlSec * 1000 });
    } catch { /* ignore */ }
  },
  async del(...keys: string[]) {
    try {
      if (redis) await redis.del(...keys);
      keys.forEach((k) => mem.delete(k));
    } catch { /* ignore */ }
  },
  /** Read-through helper. */
  async wrap<T>(key: string, ttlSec: number, fn: () => Promise<T>): Promise<T> {
    const hit = await cache.get<T>(key);
    if (hit) return hit;
    const fresh = await fn();
    await cache.set(key, fresh, ttlSec);
    return fresh;
  },
};
