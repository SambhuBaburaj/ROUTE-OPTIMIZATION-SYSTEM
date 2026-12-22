import { Router } from 'express';
import {
  createHubController,
  deleteHubController,
  getHubByIdController,
  listHubsController,
  updateHubController,
} from '../controllers';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import { UserRole } from '../types/auth';
import {
  createHubSchema,
  hubIdSchema,
  listHubsSchema,
  updateHubSchema,
} from '../validators';

export const hubRouter = Router();

hubRouter.use(authenticate);

hubRouter.get('/', validateRequest(listHubsSchema), listHubsController);
hubRouter.get('/:id', validateRequest(hubIdSchema), getHubByIdController);
hubRouter.post(
  '/',
  authorize(UserRole.ADMIN),
  validateRequest(createHubSchema),
  createHubController,
);
hubRouter.patch(
  '/:id',
  authorize(UserRole.ADMIN),
  validateRequest(updateHubSchema),
  updateHubController,
);
hubRouter.delete(
  '/:id',
  authorize(UserRole.ADMIN),
  validateRequest(hubIdSchema),
  deleteHubController,
);
