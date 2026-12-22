import {
  buildRouteGraph,
  findKShortestPaths as findKShortestPathsAlgo,
  findShortestPath,
} from '../algorithms';
import { eventBus } from '../events';
import {
  KShortestPathsResult,
  OptimizeResult,
  RecalculationSummary,
  RouteGraph,
  UpdateDeliveryRouteInput,
} from '../interfaces';
import { deliveryRepository, routeRepository } from '../repositories';
import { DeliveryStatus } from '../types/domain';
import { cache } from '../utils/cache';
import { CACHE_KEYS, CACHE_TTL_SECONDS } from './cacheKeys';

const sameIdList = (a: string[], b: string[]): boolean => {
  if (a.length !== b.length) {
    return false;
  }
  return a.every((value, index) => value === b[index]);
};

export const getActiveGraph = async (forceRefresh = false): Promise<RouteGraph> => {
  if (!forceRefresh) {
    const cached = await cache.get<RouteGraph>(CACHE_KEYS.activeGraph);
    if (cached) {
      return cached;
    }
  }

  const routes = await routeRepository.findActiveRoutes(false);
  const graph = buildRouteGraph(routes, { includeBlocked: false });
  await cache.set(CACHE_KEYS.activeGraph, graph, CACHE_TTL_SECONDS.GRAPH);
  return graph;
};

export const optimizeRoute = async (
  sourceHubId: string,
  destinationHubId: string,
  bypassCache = false,
): Promise<OptimizeResult> => {
  const cacheKey = CACHE_KEYS.optimize(sourceHubId, destinationHubId);

  if (!bypassCache) {
    const cached = await cache.get<OptimizeResult>(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }
  }

  const graph = await getActiveGraph(bypassCache);
  const shortest = findShortestPath(graph, sourceHubId, destinationHubId);

  const result: OptimizeResult = {
    sourceHub: sourceHubId,
    destinationHub: destinationHubId,
    ...shortest,
    cached: false,
  };

  if (shortest.found) {
    await cache.set(cacheKey, result, CACHE_TTL_SECONDS.OPTIMIZE);
  }

  return result;
};

export const getKShortestPaths = async (
  sourceHubId: string,
  destinationHubId: string,
  k = 5,
): Promise<KShortestPathsResult> => {
  const graph = await getActiveGraph();
  return findKShortestPathsAlgo(graph, sourceHubId, destinationHubId, k);
};

/**
 * Recomputes optimal paths for pending/delayed/unroutable deliveries affected by
 * changed routes, persists updates in bulk, and emits domain events for Socket.IO.
 */
export const recalculateAffectedDeliveries = async (
  affectedRouteIds: string[],
  reason = 'traffic_update',
): Promise<RecalculationSummary> => {
  const startedAt = Date.now();

  const [graph, deliveries] = await Promise.all([
    getActiveGraph(true),
    affectedRouteIds.length > 0
      ? deliveryRepository.findAffectedPendingByRouteIds(affectedRouteIds)
      : deliveryRepository.findAllPending(),
  ]);

  const updates: UpdateDeliveryRouteInput[] = [];
  let reroutedCount = 0;
  let unroutableCount = 0;
  let unchangedCount = 0;
  const nowIso = new Date().toISOString();

  for (const delivery of deliveries) {
    const deliveryId = delivery._id.toString();
    const sourceHub = delivery.sourceHub.toString();
    const destinationHub = delivery.destinationHub.toString();
    const previousRouteIds = delivery.assignedRouteIds.map((id) => id.toString());

    const optimal = findShortestPath(graph, sourceHub, destinationHub);

    if (!optimal.found) {
      if (delivery.status !== DeliveryStatus.UNROUTABLE || previousRouteIds.length > 0) {
        updates.push({
          deliveryId,
          assignedRouteIds: [],
          pathHubIds: [],
          totalCost: 0,
          estimatedTime: 0,
          status: DeliveryStatus.UNROUTABLE,
        });
        unroutableCount += 1;

        eventBus.emit('delivery.unroutable', {
          deliveryId,
          trackingId: delivery.trackingId,
          sourceHub,
          destinationHub,
          reason,
          timestamp: nowIso,
        });
      } else {
        unchangedCount += 1;
      }
      continue;
    }

    const routeChanged = !sameIdList(previousRouteIds, optimal.routeIds);
    const costChanged = delivery.totalCost !== optimal.totalCost;
    const timeChanged = delivery.estimatedTime !== optimal.totalTravelTime;
    const wasUnroutable = delivery.status === DeliveryStatus.UNROUTABLE;

    if (!routeChanged && !costChanged && !timeChanged && !wasUnroutable) {
      unchangedCount += 1;
      continue;
    }

    const nextStatus =
      routeChanged && !wasUnroutable
        ? DeliveryStatus.DELAYED
        : optimal.totalTravelTime > delivery.estimatedTime && delivery.estimatedTime > 0
          ? DeliveryStatus.DELAYED
          : DeliveryStatus.PENDING;

    updates.push({
      deliveryId,
      assignedRouteIds: optimal.routeIds,
      pathHubIds: optimal.pathHubIds,
      totalCost: optimal.totalCost,
      estimatedTime: optimal.totalTravelTime,
      status: nextStatus,
    });
    reroutedCount += 1;

    eventBus.emit('delivery.rerouted', {
      deliveryId,
      trackingId: delivery.trackingId,
      previousRouteIds,
      newRouteIds: optimal.routeIds,
      pathHubIds: optimal.pathHubIds,
      previousCost: delivery.totalCost,
      newCost: optimal.totalCost,
      estimatedTime: optimal.totalTravelTime,
      status: nextStatus,
      timestamp: nowIso,
    });
  }

  if (updates.length > 0) {
    await deliveryRepository.bulkUpdateRouting(updates);
  }

  return {
    checkedCount: deliveries.length,
    reroutedCount,
    unroutableCount,
    unchangedCount,
    durationMs: Date.now() - startedAt,
  };
};

export const optimizationService = {
  getActiveGraph,
  optimizeRoute,
  getKShortestPaths,
  recalculateAffectedDeliveries,
};
