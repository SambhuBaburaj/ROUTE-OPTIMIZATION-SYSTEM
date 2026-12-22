import http from 'http';
import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/env';
import { logger } from './config/logger';
import { SocketServerHandle } from './interfaces';
import { recalculationQueue, registerRecalculationWorker } from './queues';
import { initializeSocketServer } from './sockets';

const app = createApp();
const server = http.createServer(app);
let socketHandle: SocketServerHandle | null = null;
let isShuttingDown = false;

const shutdown = async (signal: string): Promise<void> => {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  logger.info({ signal }, 'Graceful shutdown initiated');

  server.close(async (closeError) => {
    if (closeError) {
      logger.error({ err: closeError }, 'Error while closing HTTP server');
    }

    try {
      await recalculationQueue.drain();
      if (socketHandle) {
        await socketHandle.close();
      }
      await disconnectDatabase();
      process.exit(closeError ? 1 : 0);
    } catch (cleanupError) {
      logger.error({ err: cleanupError }, 'Error during graceful shutdown');
      process.exit(1);
    }
  });

  // Force exit if shutdown hangs
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10_000).unref();
};

const bootstrap = async (): Promise<void> => {
  try {
    await connectDatabase();

    socketHandle = initializeSocketServer(server);
    registerRecalculationWorker();

    server.listen(env.PORT, () => {
      logger.info(
        {
          port: env.PORT,
          env: env.NODE_ENV,
          redisEnabled: env.REDIS_ENABLED,
          realtime: 'socket.io',
          queue: 'in-process',
        },
        `Logistics Route Optimization API listening on http://localhost:${env.PORT}`,
      );
    });
  } catch (error) {
    logger.fatal({ err: error }, 'Failed to start server');
    process.exit(1);
  }
};

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Unhandled promise rejection');
  void shutdown('unhandledRejection');
});
process.on('uncaughtException', (error) => {
  logger.fatal({ err: error }, 'Uncaught exception');
  process.exit(1);
});

void bootstrap();
