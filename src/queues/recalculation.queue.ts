import crypto from 'node:crypto';
import { logger } from '../config/logger';
import {
  AsyncJobQueue,
  AsyncQueueOptions,
  QueueJob,
  QueueStats,
  RecalculationJobData,
} from '../interfaces';

/**
 * Functional in-process async job queue (zero classes, zero Redis required).
 * Mirrors BullMQ semantics (FIFO jobs, concurrency cap, retries, stats, drain)
 * so swapping in BullMQ later only touches this folder.
 */
export const createAsyncQueue = <T>(
  name: string,
  options: AsyncQueueOptions = {},
): AsyncJobQueue<T> => {
  const concurrency = Math.max(1, options.concurrency ?? 1);
  const maxAttempts = Math.max(1, options.maxAttempts ?? 2);
  const retryDelayMs = Math.max(0, options.retryDelayMs ?? 150);

  const pending: QueueJob<T>[] = [];
  const drainWaiters: Array<() => void> = [];
  let processor: ((job: QueueJob<T>) => Promise<void>) | null = null;
  let active = 0;
  let completed = 0;
  let failed = 0;

  const notifyIfDrained = (): void => {
    if (active === 0 && pending.length === 0) {
      while (drainWaiters.length > 0) {
        const resolve = drainWaiters.shift();
        resolve?.();
      }
    }
  };

  const runNext = (): void => {
    if (!processor) {
      return;
    }

    while (active < concurrency && pending.length > 0) {
      const job = pending.shift() as QueueJob<T>;
      active += 1;
      job.attempts += 1;

      processor(job)
        .then(() => {
          completed += 1;
        })
        .catch((err: unknown) => {
          if (job.attempts < job.maxAttempts) {
            logger.warn(
              { err, queue: name, jobId: job.id, attempt: job.attempts },
              'Queue job failed, scheduling retry',
            );
            setTimeout(() => {
              pending.push(job);
              runNext();
            }, retryDelayMs).unref?.();
          } else {
            failed += 1;
            logger.error(
              { err, queue: name, jobId: job.id, attempts: job.attempts },
              'Queue job permanently failed',
            );
          }
        })
        .finally(() => {
          active -= 1;
          runNext();
          notifyIfDrained();
        });
    }
  };

  return {
    enqueue: (data: T, jobName = name): QueueJob<T> => {
      const job: QueueJob<T> = {
        id: crypto.randomUUID(),
        name: jobName,
        data,
        attempts: 0,
        maxAttempts,
        createdAt: new Date().toISOString(),
      };
      pending.push(job);
      setImmediate(runNext);
      return job;
    },

    setProcessor: (fn: (job: QueueJob<T>) => Promise<void>): void => {
      processor = fn;
      runNext();
    },

    getStats: (): QueueStats => ({
      name,
      queued: pending.length,
      active,
      completed,
      failed,
    }),

    drain: async (): Promise<void> => {
      if (active === 0 && pending.length === 0) {
        return;
      }
      await new Promise<void>((resolve) => {
        drainWaiters.push(resolve);
      });
    },

    clear: (): void => {
      pending.length = 0;
    },
  };
};

export const recalculationQueue: AsyncJobQueue<RecalculationJobData> =
  createAsyncQueue<RecalculationJobData>('route-recalculation', {
    concurrency: 1, // serialize recalculations to prevent overlapping bulk writes
    maxAttempts: 2,
    retryDelayMs: 250,
  });

export const enqueueTrafficRecalculation = (
  routeIds: string[],
  reason: RecalculationJobData['reason'],
): QueueJob<RecalculationJobData> => {
  return recalculationQueue.enqueue(
    {
      routeIds,
      reason,
      requestedAt: new Date().toISOString(),
    },
    reason,
  );
};
