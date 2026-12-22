export interface CacheClient {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
  delByPrefix(prefix: string): Promise<void>;
  clear(): Promise<void>;
  readonly provider: 'memory' | 'redis';
}

export interface CacheEntry<T> {
  value: T;
  expiresAt: number | null;
}
