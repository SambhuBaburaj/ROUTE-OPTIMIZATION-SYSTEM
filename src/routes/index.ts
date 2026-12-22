import { Router } from 'express';
import { analyticsRouter } from './analytics.routes';
import { authRouter } from './auth.routes';
import { deliveryRouter } from './delivery.routes';
import { healthRouter } from './health.routes';
import { hubRouter } from './hub.routes';
import { optimizeRouter } from './optimize.routes';
import { routeRouter } from './route.routes';
import { trafficRouter } from './traffic.routes';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/hubs', hubRouter);
apiRouter.use('/routes', routeRouter);
apiRouter.use('/deliveries', deliveryRouter);
apiRouter.use('/optimize', optimizeRouter);
apiRouter.use('/traffic', trafficRouter);
apiRouter.use('/analytics', analyticsRouter);
