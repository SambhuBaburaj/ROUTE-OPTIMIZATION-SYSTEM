import { Router } from 'express';
import {
  createRouteController,
  deleteRouteController,
  getRouteByIdController,
  listRoutesController,
  toggleRouteBlockController,
} from '../controllers';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import { UserRole } from '../types/auth';
import {
  createRouteSchema,
  listRoutesSchema,
  routeIdSchema,
  toggleRouteBlockSchema,
} from '../validators';

export const routeRouter = Router();

routeRouter.use(authenticate);

routeRouter.get('/', validateRequest(listRoutesSchema), listRoutesController);
routeRouter.get('/:id', validateRequest(routeIdSchema), getRouteByIdController);
routeRouter.post(
  '/',
  authorize(UserRole.ADMIN, UserRole.DISPATCHER),
  validateRequest(createRouteSchema),
  createRouteController,
);
routeRouter.patch(
  '/:id/block',
  authorize(UserRole.ADMIN, UserRole.DISPATCHER),
  validateRequest(toggleRouteBlockSchema),
  toggleRouteBlockController,
);
routeRouter.delete(
  '/:id',
  authorize(UserRole.ADMIN, UserRole.DISPATCHER),
  validateRequest(routeIdSchema),
  deleteRouteController,
);
