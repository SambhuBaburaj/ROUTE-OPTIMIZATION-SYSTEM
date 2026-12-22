import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createEventBus } from '../src/events';
import { createAsyncQueue } from '../src/queues';

describe('Functional EventBus', () => {
  it('delivers typed payloads and supports unsubscribe', () => {
    const bus = createEventBus();
    const received: string[] = [];

    const unsubscribe = bus.on('route.created', (payload) => {
      received.push(payload.routeId);
    });

    bus.emit('route.created', {
      routeId: 'r1',
      sourceHub: 'A',
      destinationHub: 'B',
      timestamp: new Date().toISOString(),
    });

    unsubscribe();

    bus.emit('route.created', {
      routeId: 'r2',
      sourceHub: 'B',
      destinationHub: 'C',
      timestamp: new Date().toISOString(),
    });

    assert.deepEqual(received, ['r1']);
  });

  it('isolates failing listeners so subsequent listeners still run', () => {
    const bus = createEventBus();
    let secondRan = false;

    bus.on('traffic.updated', () => {
      throw new Error('Listener failure');
    });
    bus.on('traffic.updated', () => {
      secondRan = true;
    });

    bus.emit('traffic.updated', {
      updatedRouteIds: ['r1'],
      blockedRouteIds: [],
      updates: [{ routeId: 'r1', trafficMultiplier: 2 }],
      timestamp: new Date().toISOString(),
    });

    assert.equal(secondRan, true);
  });
});

describe('Functional In-Process Async Queue', () => {
  it('processes jobs in FIFO order and tracks completed stats', async () => {
    const queue = createAsyncQueue<{ id: number }>('test-fifo', { concurrency: 1 });
    const order: number[] = [];

    queue.setProcessor(async (job) => {
      order.push(job.data.id);
    });

    queue.enqueue({ id: 1 });
    queue.enqueue({ id: 2 });
    queue.enqueue({ id: 3 });

    await queue.drain();

    assert.deepEqual(order, [1, 2, 3]);
    assert.deepEqual(queue.getStats(), {
      name: 'test-fifo',
      queued: 0,
      active: 0,
      completed: 3,
      failed: 0,
    });
  });

  it('retries failed jobs up to maxAttempts and records success on retry', async () => {
    const queue = createAsyncQueue<string>('test-retry', {
      concurrency: 1,
      maxAttempts: 2,
      retryDelayMs: 10,
    });
    let attempts = 0;

    queue.setProcessor(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error('Transient error');
      }
    });

    queue.enqueue('retry-me');
    await new Promise((resolve) => setTimeout(resolve, 60));
    await queue.drain();

    assert.equal(attempts, 2);
    assert.equal(queue.getStats().completed, 1);
    assert.equal(queue.getStats().failed, 0);
  });
});
