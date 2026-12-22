import { logger } from '../config/logger';
import { eventBus } from '../events';
import { recalculateAffectedDeliveries } from '../services/optimization.service';
import { recalculationQueue } from './recalculation.queue';

let registered = false;

/**
 * Registers the async recalculation worker on the in-process queue.
 * Called once from server.ts so unit tests importing services don't start background work.
 */
export const registerRecalculationWorker = (): void => {
  if (registered) {
    return;
  }

  recalculationQueue.setProcessor(async (job) => {
    logger.info(
      { jobId: job.id, reason: job.data.reason, routeCount: job.data.routeIds.length },
      'Processing route recalculation job',
    );

    const summary = await recalculateAffectedDeliveries(
      job.data.routeIds,
      job.data.reason,
    );

    eventBus.emit('recalculation.completed', {
      jobId: job.id,
      reason: job.data.reason,
      ...summary,
      timestamp: new Date().toISOString(),
    });

    logger.info({ jobId: job.id, ...summary }, 'Route recalculation job completed');
  });

  registered = true;
};
