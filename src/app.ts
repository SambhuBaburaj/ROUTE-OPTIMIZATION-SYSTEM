import express, { Express } from 'express';
import { httpLogger } from './config/logger';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import {
  apiRateLimiter,
  corsMiddleware,
  helmetMiddleware,
  mongoSanitizeMiddleware,
} from './middlewares/security';
import { apiRouter } from './routes';
import { analyticsRouter } from './routes/analytics.routes';
import { docsRouter } from './routes/docs.routes';
import { healthRouter } from './routes/health.routes';
import { optimizeRouter } from './routes/optimize.routes';
import { routeRouter } from './routes/route.routes';
import { trafficRouter } from './routes/traffic.routes';

export const createApp = (): Express => {
  const app = express();

  app.set('trust proxy', 1);

  // Security & parsing middleware
  app.use(helmetMiddleware);
  app.use(corsMiddleware);
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(mongoSanitizeMiddleware);
  app.use(httpLogger);

  // Health & OpenAPI documentation
  app.use('/health', healthRouter);
  app.use('/docs', docsRouter);

  // Spec endpoint aliases mounted at root (matching assignment table)
  app.use('/routes', apiRateLimiter, routeRouter);
  app.use('/optimize', apiRateLimiter, optimizeRouter);
  app.use('/traffic', apiRateLimiter, trafficRouter);
  app.use('/analytics', apiRateLimiter, analyticsRouter);

  // Full versioned API
  app.use('/api/v1', apiRateLimiter, apiRouter);

  // 404 & global error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
