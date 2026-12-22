import { Request, Response } from 'express';
import { getDatabaseStatus } from '../config/database';
import { env } from '../config/env';
import { sendSuccess } from '../utils/apiResponse';
import { cache } from '../utils/cache';

export const getHealth = (_req: Request, res: Response): void => {
  const dbStatus = getDatabaseStatus();
  const isHealthy = dbStatus === 'connected';

  sendSuccess(
    res,
    {
      status: isHealthy ? 'ok' : 'degraded',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      environment: env.NODE_ENV,
      services: {
        database: dbStatus,
        cache: env.REDIS_ENABLED ? 'redis-configured' : cache.provider,
      },
    },
    isHealthy ? 'Service is healthy' : 'Service is running without active database connection',
    isHealthy ? 200 : 503,
  );
};
