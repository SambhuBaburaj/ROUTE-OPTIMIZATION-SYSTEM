import { cache } from '../utils/cache';

export const CACHE_TTL_SECONDS = {
  GRAPH: 60,
  OPTIMIZE: 30,
  TOP_ROUTES: 30,
  CYCLES: 60,
} as const;

export const CACHE_KEYS = {
  activeGraph: 'routes:graph:active',
  optimize: (sourceHubId: string, destinationHubId: string): string =>
    `optimize:${sourceHubId}:${destinationHubId}`,
  topRoutes: (limit: number): string => `analytics:top-routes:${limit}`,
  cycles: (minCycleLength: number): string => `analytics:cycles:${minCycleLength}`,
} as const;

export const invalidateRouteCaches = async (): Promise<void> => {
  await Promise.all([
    cache.del(CACHE_KEYS.activeGraph),
    cache.delByPrefix('optimize:'),
    cache.delByPrefix('analytics:'),
  ]);
};
