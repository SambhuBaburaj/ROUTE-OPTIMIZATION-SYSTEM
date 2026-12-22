import { Router } from 'express';
import { optimizeRouteController } from '../controllers';
import { authenticate } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import { optimizeQuerySchema } from '../validators';

export const optimizeRouter = Router();

optimizeRouter.get(
  '/',
  authenticate,
  validateRequest(optimizeQuerySchema),
  optimizeRouteController,
);
