export interface RecalculationJobData {
  routeIds: string[];
  reason: 'traffic_update' | 'route_blocked' | 'route_unblocked' | 'route_created' | 'manual';
  requestedAt: string;
}

export interface QueueJob<T> {
  id: string;
  name: string;
  data: T;
  attempts: number;
  maxAttempts: number;
  createdAt: string;
}

export interface QueueStats {
  name: string;
  queued: number;
  active: number;
  completed: number;
  failed: number;
}

export interface AsyncQueueOptions {
  concurrency?: number;
  maxAttempts?: number;
  retryDelayMs?: number;
}

export interface AsyncJobQueue<T> {
  enqueue: (data: T, name?: string) => QueueJob<T>;
  setProcessor: (processor: (job: QueueJob<T>) => Promise<void>) => void;
  getStats: () => QueueStats;
  drain: () => Promise<void>;
  clear: () => void;
}
