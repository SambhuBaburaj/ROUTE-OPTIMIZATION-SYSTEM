import {
  CreateDeliveryRequest,
  DeliveryFilterOptions,
  IDelivery,
  PaginatedResult,
  PaginationOptions,
} from '../interfaces';
import { deliveryRepository, hubRepository } from '../repositories';
import { DeliveryStatus } from '../types/domain';
import { AppError } from '../utils/AppError';
import { optimizationService } from './optimization.service';

export const createDelivery = async (
  input: CreateDeliveryRequest,
): Promise<IDelivery> => {
  if (input.sourceHub === input.destinationHub) {
    throw AppError.badRequest('Source hub and destination hub cannot be the same');
  }

  const [sourceHub, destinationHub, existing] = await Promise.all([
    hubRepository.findById(input.sourceHub),
    hubRepository.findById(input.destinationHub),
    deliveryRepository.findByTrackingId(input.trackingId),
  ]);

  if (!sourceHub) {
    throw AppError.notFound('Source hub not found', 'SOURCE_HUB_NOT_FOUND');
  }
  if (!destinationHub) {
    throw AppError.notFound('Destination hub not found', 'DESTINATION_HUB_NOT_FOUND');
  }
  if (existing) {
    throw AppError.conflict(`Delivery with trackingId ${input.trackingId} already exists`);
  }

  const optimal = await optimizationService.optimizeRoute(
    input.sourceHub,
    input.destinationHub,
  );

  const created = await deliveryRepository.create({
    trackingId: input.trackingId,
    sourceHub: input.sourceHub,
    destinationHub: input.destinationHub,
    assignedRouteIds: optimal.found ? optimal.routeIds : [],
    pathHubIds: optimal.found ? optimal.pathHubIds : [],
    totalCost: optimal.found ? optimal.totalCost : 0,
    estimatedTime: optimal.found ? optimal.totalTravelTime : 0,
    status: optimal.found ? DeliveryStatus.PENDING : DeliveryStatus.UNROUTABLE,
    priority: input.priority,
    notes: input.notes,
  });

  return created.toJSON() as IDelivery;
};

export const getDeliveryById = async (id: string): Promise<IDelivery> => {
  const delivery = await deliveryRepository.findById(id);
  if (!delivery) {
    throw AppError.notFound('Delivery not found', 'DELIVERY_NOT_FOUND');
  }
  return delivery;
};

export const getDeliveryByTrackingId = async (
  trackingId: string,
): Promise<IDelivery> => {
  const delivery = await deliveryRepository.findByTrackingId(trackingId);
  if (!delivery) {
    throw AppError.notFound('Delivery not found', 'DELIVERY_NOT_FOUND');
  }
  return delivery;
};

export const listDeliveries = async (
  filters: DeliveryFilterOptions = {},
  pagination: PaginationOptions = {},
): Promise<PaginatedResult<IDelivery>> => {
  return deliveryRepository.findAll(filters, pagination);
};

export const updateDeliveryStatus = async (
  id: string,
  status: DeliveryStatus,
): Promise<IDelivery> => {
  const updated = await deliveryRepository.updateStatus(id, status);
  if (!updated) {
    throw AppError.notFound('Delivery not found', 'DELIVERY_NOT_FOUND');
  }
  return updated;
};

export const deliveryService = {
  create: createDelivery,
  getById: getDeliveryById,
  getByTrackingId: getDeliveryByTrackingId,
  list: listDeliveries,
  updateStatus: updateDeliveryStatus,
};
