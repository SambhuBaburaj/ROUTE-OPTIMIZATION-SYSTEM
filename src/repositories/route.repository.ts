import { AnyBulkWriteOperation, FilterQuery, Types } from 'mongoose';
import {
  CreateRouteInput,
  IRoute,
  PaginatedResult,
  PaginationOptions,
  RouteFilterOptions,
  UpdateTrafficInput,
} from '../interfaces';
import { RouteDocument, RouteModel } from '../models';
import {
  calculateEffectiveCost,
  calculateEffectiveTravelTime,
} from '../utils/costCalculator';
import { buildPaginatedResult, normalizePagination } from './pagination.util';

const ALLOWED_ROUTE_SORT_FIELDS = [
  'createdAt',
  'distance',
  'travelTime',
  'fuelCost',
  'trafficMultiplier',
  'effectiveTravelTime',
  'effectiveCost',
] as const;

export const createRoute = async (input: CreateRouteInput): Promise<RouteDocument> => {
  return RouteModel.create(input);
};

export const findRouteById = async (id: string): Promise<IRoute | null> => {
  return RouteModel.findById(id).lean<IRoute | null>();
};

export const findRouteByHubPair = async (
  sourceHub: string | Types.ObjectId,
  destinationHub: string | Types.ObjectId,
): Promise<IRoute | null> => {
  return RouteModel.findOne({ sourceHub, destinationHub }).lean<IRoute | null>();
};

export const findAllRoutes = async (
  filters: RouteFilterOptions = {},
  pagination: PaginationOptions = {},
): Promise<PaginatedResult<IRoute>> => {
  const query: FilterQuery<IRoute> = {};

  if (filters.sourceHub) {
    query.sourceHub = filters.sourceHub;
  }
  if (filters.destinationHub) {
    query.destinationHub = filters.destinationHub;
  }
  if (typeof filters.blocked === 'boolean') {
    query.blocked = filters.blocked;
  }
  if (typeof filters.isActive === 'boolean') {
    query.isActive = filters.isActive;
  }

  const { page, limit, skip, sort } = normalizePagination(
    pagination,
    'createdAt',
    ALLOWED_ROUTE_SORT_FIELDS,
  );

  const [items, totalItems] = await Promise.all([
    RouteModel.find(query)
      .populate('sourceHub', 'name code city')
      .populate('destinationHub', 'name code city')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean<IRoute[]>(),
    RouteModel.countDocuments(query),
  ]);

  return buildPaginatedResult(items, totalItems, page, limit);
};

export const findActiveRoutes = async (includeBlocked = false): Promise<IRoute[]> => {
  const query: FilterQuery<IRoute> = { isActive: true };
  if (!includeBlocked) {
    query.blocked = false;
  }
  return RouteModel.find(query).lean<IRoute[]>();
};

export const findTopFastestRoutes = async (limit = 5): Promise<IRoute[]> => {
  return RouteModel.find({ isActive: true, blocked: false })
    .sort({ effectiveTravelTime: 1, effectiveCost: 1 })
    .limit(limit)
    .populate('sourceHub', 'name code city')
    .populate('destinationHub', 'name code city')
    .lean<IRoute[]>();
};

export const updateRouteTraffic = async (
  input: UpdateTrafficInput,
): Promise<IRoute | null> => {
  const existing = await RouteModel.findById(input.routeId).lean<IRoute | null>();
  if (!existing) {
    return null;
  }

  const nextMultiplier =
    typeof input.trafficMultiplier === 'number'
      ? input.trafficMultiplier
      : existing.trafficMultiplier;
  const nextBlocked =
    typeof input.blocked === 'boolean' ? input.blocked : existing.blocked;

  const effectiveTravelTime = calculateEffectiveTravelTime(
    existing.travelTime,
    nextMultiplier,
  );
  const effectiveCost = calculateEffectiveCost(
    existing.distance,
    existing.travelTime,
    existing.fuelCost,
    nextMultiplier,
  );

  return RouteModel.findByIdAndUpdate(
    input.routeId,
    {
      trafficMultiplier: nextMultiplier,
      blocked: nextBlocked,
      effectiveTravelTime,
      effectiveCost,
      lastTrafficUpdate: new Date(),
    },
    { new: true, runValidators: true },
  ).lean<IRoute | null>();
};

export const bulkUpdateRouteTraffic = async (
  updates: UpdateTrafficInput[],
): Promise<string[]> => {
  if (updates.length === 0) {
    return [];
  }

  const ids = updates.map((item) => item.routeId);
  const existingRoutes = await RouteModel.find({ _id: { $in: ids } }).lean<IRoute[]>();
  const existingMap = new Map(existingRoutes.map((route) => [route._id.toString(), route]));

  const operations: AnyBulkWriteOperation<IRoute>[] = [];
  const updatedIds: string[] = [];
  const now = new Date();

  for (const item of updates) {
    const existing = existingMap.get(item.routeId);
    if (!existing) {
      continue;
    }

    const nextMultiplier =
      typeof item.trafficMultiplier === 'number'
        ? item.trafficMultiplier
        : existing.trafficMultiplier;
    const nextBlocked =
      typeof item.blocked === 'boolean' ? item.blocked : existing.blocked;

    const effectiveTravelTime = calculateEffectiveTravelTime(
      existing.travelTime,
      nextMultiplier,
    );
    const effectiveCost = calculateEffectiveCost(
      existing.distance,
      existing.travelTime,
      existing.fuelCost,
      nextMultiplier,
    );

    operations.push({
      updateOne: {
        filter: { _id: existing._id },
        update: {
          $set: {
            trafficMultiplier: nextMultiplier,
            blocked: nextBlocked,
            effectiveTravelTime,
            effectiveCost,
            lastTrafficUpdate: now,
          },
        },
      },
    });
    updatedIds.push(existing._id.toString());
  }

  if (operations.length > 0) {
    await RouteModel.bulkWrite(operations, { ordered: false });
  }

  return updatedIds;
};

export const setRouteBlockedStatus = async (
  id: string,
  blocked: boolean,
): Promise<IRoute | null> => {
  return RouteModel.findByIdAndUpdate(
    id,
    { blocked, lastTrafficUpdate: new Date() },
    { new: true, runValidators: true },
  ).lean<IRoute | null>();
};

export const softDeleteRoute = async (id: string): Promise<IRoute | null> => {
  return RouteModel.findByIdAndUpdate(
    id,
    { isActive: false, blocked: true },
    { new: true },
  ).lean<IRoute | null>();
};

export const routeRepository = {
  create: createRoute,
  findById: findRouteById,
  findByHubPair: findRouteByHubPair,
  findAll: findAllRoutes,
  findActiveRoutes,
  findTopFastestRoutes,
  updateTraffic: updateRouteTraffic,
  bulkUpdateTraffic: bulkUpdateRouteTraffic,
  setBlockedStatus: setRouteBlockedStatus,
  softDelete: softDeleteRoute,
};
