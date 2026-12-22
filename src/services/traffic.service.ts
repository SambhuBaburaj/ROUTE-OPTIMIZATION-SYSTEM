import { eventBus } from '../events';
import { TrafficUpdateResult, UpdateTrafficInput } from '../interfaces';
import { enqueueTrafficRecalculation } from '../queues';
import { routeRepository } from '../repositories';
import { AppError } from '../utils/AppError';
import { invalidateRouteCaches } from './cacheKeys';

export const updateTrafficConditions = async (
  updates: UpdateTrafficInput[],
): Promise<TrafficUpdateResult> => {
  if (updates.length === 0) {
    throw AppError.badRequest('At least one traffic update is required');
  }

  const updatedRouteIds = await routeRepository.bulkUpdateTraffic(updates);
  const updatedSet = new Set(updatedRouteIds);
  const notFoundRouteIds = updates
    .map((item) => item.routeId)
    .filter((id) => !updatedSet.has(id));

  if (updatedRouteIds.length === 0) {
    return {
      updatedRouteIds: [],
      blockedRouteIds: [],
      notFoundRouteIds,
      recalculationJobId: null,
      status: 'skipped',
    };
  }

  const blockedRouteIds = updates
    .filter((item) => item.blocked === true && updatedSet.has(item.routeId))
    .map((item) => item.routeId);

  await invalidateRouteCaches();

  const timestamp = new Date().toISOString();

  eventBus.emit('traffic.updated', {
    updatedRouteIds,
    blockedRouteIds,
    updates: updates.filter((item) => updatedSet.has(item.routeId)),
    timestamp,
  });

  const job = enqueueTrafficRecalculation(updatedRouteIds, 'traffic_update');

  return {
    updatedRouteIds,
    blockedRouteIds,
    notFoundRouteIds,
    recalculationJobId: job.id,
    status: 'queued',
  };
};

export const trafficService = {
  updateTrafficConditions,
};
