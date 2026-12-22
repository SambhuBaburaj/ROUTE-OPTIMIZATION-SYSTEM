import { Router } from 'express';
import {
  createDeliveryController,
  getDeliveryByIdController,
  getDeliveryByTrackingIdController,
  listDeliveriesController,
  updateDeliveryStatusController,
} from '../controllers';
import { authenticate, authorize } from '../middlewares/auth';
import { validateRequest } from '../middlewares/validateRequest';
import { UserRole } from '../types/auth';
import {
  createDeliverySchema,
  deliveryIdSchema,
  listDeliveriesSchema,
  trackingParamsSchema,
  updateDeliveryStatusSchema,
} from '../validators';

export const deliveryRouter = Router();

deliveryRouter.use(authenticate);

deliveryRouter.get('/', validateRequest(listDeliveriesSchema), listDeliveriesController);
deliveryRouter.get(
  '/tracking/:trackingId',
  validateRequest(trackingParamsSchema),
  getDeliveryByTrackingIdController,
);
deliveryRouter.get(
  '/:id',
  validateRequest(deliveryIdSchema),
  getDeliveryByIdController,
);
deliveryRouter.post(
  '/',
  authorize(UserRole.ADMIN, UserRole.DISPATCHER),
  validateRequest(createDeliverySchema),
  createDeliveryController,
);
deliveryRouter.patch(
  '/:id/status',
  authorize(UserRole.ADMIN, UserRole.DISPATCHER, UserRole.DRIVER),
  validateRequest(updateDeliveryStatusSchema),
  updateDeliveryStatusController,
);
