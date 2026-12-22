import { deliveryService } from '../services';
import { DeliveryPriority, DeliveryStatus } from '../types/domain';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const createDeliveryController = asyncHandler(async (req, res) => {
  const delivery = await deliveryService.create(req.body);
  sendSuccess(res, delivery, 'Delivery created and optimal route assigned', 201);
});

export const getDeliveryByIdController = asyncHandler(async (req, res) => {
  const delivery = await deliveryService.getById(req.params.id);
  sendSuccess(res, delivery, 'Delivery retrieved');
});

export const getDeliveryByTrackingIdController = asyncHandler(async (req, res) => {
  const delivery = await deliveryService.getByTrackingId(req.params.trackingId);
  sendSuccess(res, delivery, 'Delivery retrieved');
});

export const listDeliveriesController = asyncHandler(async (req, res) => {
  const { page, limit, sortBy, sortOrder, status, priority, sourceHub, destinationHub } =
    req.query as Record<string, unknown>;

  const result = await deliveryService.list(
    {
      status: status as DeliveryStatus | undefined,
      priority: priority as DeliveryPriority | undefined,
      sourceHub: sourceHub as string | undefined,
      destinationHub: destinationHub as string | undefined,
    },
    {
      page: page as number | undefined,
      limit: limit as number | undefined,
      sortBy: sortBy as string | undefined,
      sortOrder: sortOrder as 'asc' | 'desc' | undefined,
    },
  );

  sendSuccess(res, result.items, 'Deliveries retrieved', 200, {
    page: result.page,
    limit: result.limit,
    totalItems: result.totalItems,
    totalPages: result.totalPages,
    hasNextPage: result.hasNextPage,
    hasPreviousPage: result.hasPreviousPage,
  });
});

export const updateDeliveryStatusController = asyncHandler(async (req, res) => {
  const delivery = await deliveryService.updateStatus(req.params.id, req.body.status);
  sendSuccess(res, delivery, 'Delivery status updated');
});
