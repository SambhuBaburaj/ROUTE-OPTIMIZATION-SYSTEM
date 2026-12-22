import { CacheClient, CacheEntry } from '../interfaces';

/**
 * Default in-memory TTL cache factory so the project runs smoothly without Redis.
 * The CacheClient interface makes swapping in a Redis implementation straightforward later.
 */
export const createInMemoryCache = (): CacheClient => {
  const store = new Map<string, CacheEntry<unknown>>();

  return {
    provider: 'memory',

    async get<T>(key: string): Promise<T | null> {
      const entry = store.get(key);
      if (!entry) {
        return null;
      }

      if (entry.expiresAt !== null && Date.now() > entry.expiresAt) {
        store.delete(key);
        return null;
      }

      return entry.value as T;
    },

    async set<T>(key: string, value: T, ttlSeconds = 60): Promise<void> {
      const expiresAt = ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null;
      store.set(key, { value, expiresAt });
    },

    async del(key: string): Promise<void> {
      store.delete(key);
    },

    async delByPrefix(prefix: string): Promise<void> {
      for (const key of store.keys()) {
        if (key.startsWith(prefix)) {
          store.delete(key);
        }
      }
    },

    async clear(): Promise<void> {
      store.clear();
    },
  };
};

export const cache: CacheClient = createInMemoryCache();
