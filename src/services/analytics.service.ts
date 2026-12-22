import {
  buildRouteGraph,
  detectCycles,
  findTopKFastestRoutes,
} from '../algorithms';
import { CycleAnalyticsResult, TopRoutesAnalyticsResult } from '../interfaces';
import { routeRepository } from '../repositories';
import { cache } from '../utils/cache';
import { CACHE_KEYS, CACHE_TTL_SECONDS } from './cacheKeys';

export const getTopFastestRoutes = async (
  limit = 5,
): Promise<TopRoutesAnalyticsResult> => {
  const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));
  const cacheKey = CACHE_KEYS.topRoutes(safeLimit);

  const cached = await cache.get<TopRoutesAnalyticsResult>(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const activeRoutes = await routeRepository.findActiveRoutes(false);
  const topRoutes = findTopKFastestRoutes(activeRoutes, safeLimit);

  const result: TopRoutesAnalyticsResult = {
    limit: safeLimit,
    routes: topRoutes,
    cached: false,
  };

  await cache.set(cacheKey, result, CACHE_TTL_SECONDS.TOP_ROUTES);
  return result;
};

export const getCircularRoutes = async (
  minCycleLength = 2,
): Promise<CycleAnalyticsResult> => {
  const safeMinLength = Math.max(2, Math.floor(minCycleLength));
  const cacheKey = CACHE_KEYS.cycles(safeMinLength);

  const cached = await cache.get<CycleAnalyticsResult>(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const activeRoutes = await routeRepository.findActiveRoutes(false);
  const graph = buildRouteGraph(activeRoutes, { includeBlocked: false });
  const detection = detectCycles(graph, { minCycleLength: safeMinLength });

  const result: CycleAnalyticsResult = {
    ...detection,
    minCycleLength: safeMinLength,
    cached: false,
  };

  await cache.set(cacheKey, result, CACHE_TTL_SECONDS.CYCLES);
  return result;
};

export const analyticsService = {
  getTopFastestRoutes,
  getCircularRoutes,
};
