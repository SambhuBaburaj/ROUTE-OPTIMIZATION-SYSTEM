import express, { Express } from 'express';
import { httpLogger } from './config/logger';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import {
  apiRateLimiter,
  corsMiddleware,
  helmetMiddleware,
  mongoSanitizeMiddleware,
} from './middlewares/security';
import { healthRouter } from './routes/health.routes';
import { apiRouter } from './routes';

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

  // Spec endpoint alias: GET /health
  app.use('/health', healthRouter);

  // Rate-limited versioned API
  app.use('/api/v1', apiRateLimiter, apiRouter);

  // 404 & global error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
