import { AnyBulkWriteOperation, FilterQuery, Types } from 'mongoose';
import {
  CreateDeliveryInput,
  DeliveryFilterOptions,
  IDelivery,
  PaginatedResult,
  PaginationOptions,
  UpdateDeliveryRouteInput,
} from '../interfaces';
import { DeliveryDocument, DeliveryModel } from '../models';
import { DeliveryStatus } from '../types/domain';
import { buildPaginatedResult, normalizePagination } from './pagination.util';

const ALLOWED_DELIVERY_SORT_FIELDS = [
  'createdAt',
  'trackingId',
  'totalCost',
  'estimatedTime',
  'status',
  'priority',
] as const;

const ACTIVE_RECALCULABLE_STATUSES: DeliveryStatus[] = [
  DeliveryStatus.PENDING,
  DeliveryStatus.DELAYED,
  DeliveryStatus.UNROUTABLE,
];

export const createDelivery = async (
  input: CreateDeliveryInput,
): Promise<DeliveryDocument> => {
  return DeliveryModel.create(input);
};

export const findDeliveryById = async (id: string): Promise<IDelivery | null> => {
  return DeliveryModel.findById(id)
    .populate('sourceHub', 'name code city')
    .populate('destinationHub', 'name code city')
    .lean<IDelivery | null>();
};

export const findDeliveryByTrackingId = async (
  trackingId: string,
): Promise<IDelivery | null> => {
  return DeliveryModel.findOne({ trackingId: trackingId.toUpperCase().trim() })
    .populate('sourceHub', 'name code city')
    .populate('destinationHub', 'name code city')
    .lean<IDelivery | null>();
};

export const findAllDeliveries = async (
  filters: DeliveryFilterOptions = {},
  pagination: PaginationOptions = {},
): Promise<PaginatedResult<IDelivery>> => {
  const query: FilterQuery<IDelivery> = {};

  if (filters.status) {
    query.status = filters.status;
  }
  if (filters.priority) {
    query.priority = filters.priority;
  }
  if (filters.sourceHub) {
    query.sourceHub = filters.sourceHub;
  }
  if (filters.destinationHub) {
    query.destinationHub = filters.destinationHub;
  }

  const { page, limit, skip, sort } = normalizePagination(
    pagination,
    'createdAt',
    ALLOWED_DELIVERY_SORT_FIELDS,
  );

  const [items, totalItems] = await Promise.all([
    DeliveryModel.find(query)
      .populate('sourceHub', 'name code city')
      .populate('destinationHub', 'name code city')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean<IDelivery[]>(),
    DeliveryModel.countDocuments(query),
  ]);

  return buildPaginatedResult(items, totalItems, page, limit);
};

/**
 * Reverse lookup using the { status, assignedRouteIds } compound multikey index
 * to avoid scanning/recalculating unrelated deliveries.
 */
export const findAffectedPendingDeliveriesByRouteIds = async (
  routeIds: string[],
): Promise<IDelivery[]> => {
  if (routeIds.length === 0) {
    return [];
  }

  const objectIds = routeIds.map((id) => new Types.ObjectId(id));
  return DeliveryModel.find({
    status: { $in: ACTIVE_RECALCULABLE_STATUSES },
    $or: [
      { assignedRouteIds: { $in: objectIds } },
      { status: DeliveryStatus.UNROUTABLE },
    ],
  }).lean<IDelivery[]>();
};

export const findAllPendingDeliveries = async (): Promise<IDelivery[]> => {
  return DeliveryModel.find({
    status: { $in: ACTIVE_RECALCULABLE_STATUSES },
  }).lean<IDelivery[]>();
};

export const updateDeliveryRouting = async (
  input: UpdateDeliveryRouteInput,
): Promise<IDelivery | null> => {
  return DeliveryModel.findByIdAndUpdate(
    input.deliveryId,
    {
      $set: {
        assignedRouteIds: input.assignedRouteIds,
        pathHubIds: input.pathHubIds,
        totalCost: input.totalCost,
        estimatedTime: input.estimatedTime,
        status: input.status,
        lastRecalculatedAt: new Date(),
      },
      $inc: { recalculationCount: 1 },
    },
    { new: true, runValidators: true },
  ).lean<IDelivery | null>();
};

export const bulkUpdateDeliveryRouting = async (
  updates: UpdateDeliveryRouteInput[],
): Promise<number> => {
  if (updates.length === 0) {
    return 0;
  }

  const now = new Date();
  const operations: AnyBulkWriteOperation<IDelivery>[] = updates.map((item) => ({
    updateOne: {
      filter: { _id: new Types.ObjectId(item.deliveryId) },
      update: {
        $set: {
          assignedRouteIds: item.assignedRouteIds.map((id) => new Types.ObjectId(id)),
          pathHubIds: item.pathHubIds.map((id) => new Types.ObjectId(id)),
          totalCost: item.totalCost,
          estimatedTime: item.estimatedTime,
          status: item.status,
          lastRecalculatedAt: now,
        },
        $inc: { recalculationCount: 1 },
      },
    },
  }));

  const result = await DeliveryModel.bulkWrite(operations, { ordered: false });
  return result.modifiedCount;
};

export const updateDeliveryStatus = async (
  id: string,
  status: DeliveryStatus,
): Promise<IDelivery | null> => {
  return DeliveryModel.findByIdAndUpdate(
    id,
    { status },
    { new: true, runValidators: true },
  ).lean<IDelivery | null>();
};

export const deliveryRepository = {
  create: createDelivery,
  findById: findDeliveryById,
  findByTrackingId: findDeliveryByTrackingId,
  findAll: findAllDeliveries,
  findAffectedPendingByRouteIds: findAffectedPendingDeliveriesByRouteIds,
  findAllPending: findAllPendingDeliveries,
  updateRouting: updateDeliveryRouting,
  bulkUpdateRouting: bulkUpdateDeliveryRouting,
  updateStatus: updateDeliveryStatus,
};
