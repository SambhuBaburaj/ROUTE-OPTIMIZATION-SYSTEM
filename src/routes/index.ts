import { Router } from 'express';
import { healthRouter } from './health.routes';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);

// Future phase routes will be mounted here:
// apiRouter.use('/auth', authRouter);
// apiRouter.use('/hubs', hubRouter);
// apiRouter.use('/routes', routeRouter);
// apiRouter.use('/deliveries', deliveryRouter);
// apiRouter.use('/optimize', optimizeRouter);
// apiRouter.use('/traffic', trafficRouter);
// apiRouter.use('/analytics', analyticsRouter);
