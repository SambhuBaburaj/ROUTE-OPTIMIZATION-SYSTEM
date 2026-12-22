import { Router } from 'express';
import { updateTrafficController } from '../controllers';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import { UserRole } from '../types/auth';
import { updateTrafficSchema } from '../validators';

export const trafficRouter = Router();

trafficRouter.post(
  '/update',
  authenticate,
  authorize(UserRole.ADMIN, UserRole.DISPATCHER),
  validateRequest(updateTrafficSchema),
  updateTrafficController,
);
