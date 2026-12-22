import { Router } from 'express';
import { getCyclesController, getTopRoutesController } from '../controllers';
import { authenticate } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import { cyclesQuerySchema, topRoutesQuerySchema } from '../validators';

export const analyticsRouter = Router();

analyticsRouter.use(authenticate);

analyticsRouter.get(
  '/top-routes',
  validateRequest(topRoutesQuerySchema),
  getTopRoutesController,
);
analyticsRouter.get(
  '/cycles',
  validateRequest(cyclesQuerySchema),
  getCyclesController,
);
