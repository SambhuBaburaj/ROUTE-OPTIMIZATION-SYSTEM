import { EventEmitter } from 'node:events';
import { logger } from '../config/logger';
import {
  DomainEventListener,
  DomainEventMap,
  DomainEventName,
  EventBus,
} from '../interfaces';

/**
 * Functional typed EventBus built on Node's EventEmitter (zero classes).
 * Async listener errors are caught and logged so one failing subscriber
 * cannot break other listeners or the publisher.
 */
export const createEventBus = (): EventBus => {
  const emitter = new EventEmitter();
  emitter.setMaxListeners(50);

  const wrappedListeners = new WeakMap<
    (...args: never[]) => unknown,
    (payload: unknown) => void
  >();

  const wrap = <K extends DomainEventName>(
    event: K,
    listener: DomainEventListener<K>,
  ): ((payload: unknown) => void) => {
    const handler = (payload: unknown): void => {
      try {
        const result = listener(payload as DomainEventMap[K]);
        if (result && typeof (result as Promise<void>).catch === 'function') {
          (result as Promise<void>).catch((err: unknown) => {
            logger.error({ err, event }, 'Async domain event listener failed');
          });
        }
      } catch (err) {
        logger.error({ err, event }, 'Domain event listener failed');
      }
    };
    wrappedListeners.set(listener as (...args: never[]) => unknown, handler);
    return handler;
  };

  return {
    emit: <K extends DomainEventName>(event: K, payload: DomainEventMap[K]): void => {
      emitter.emit(event, payload);
    },

    on: <K extends DomainEventName>(
      event: K,
      listener: DomainEventListener<K>,
    ): (() => void) => {
      const handler = wrap(event, listener);
      emitter.on(event, handler);
      return () => {
        emitter.off(event, handler);
      };
    },

    once: <K extends DomainEventName>(
      event: K,
      listener: DomainEventListener<K>,
    ): (() => void) => {
      const handler = wrap(event, listener);
      emitter.once(event, handler);
      return () => {
        emitter.off(event, handler);
      };
    },

    off: <K extends DomainEventName>(
      event: K,
      listener: DomainEventListener<K>,
    ): void => {
      const handler = wrappedListeners.get(listener as (...args: never[]) => unknown);
      if (handler) {
        emitter.off(event, handler);
      }
    },

    removeAllListeners: (event?: DomainEventName): void => {
      if (event) {
        emitter.removeAllListeners(event);
      } else {
        emitter.removeAllListeners();
      }
    },
  };
};

export const eventBus: EventBus = createEventBus();
