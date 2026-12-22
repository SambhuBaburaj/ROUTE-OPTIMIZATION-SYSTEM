import { eventBus } from '../events';
import {
  CreateRouteInput,
  IRoute,
  PaginatedResult,
  PaginationOptions,
  RouteFilterOptions,
} from '../interfaces';
import { enqueueTrafficRecalculation } from '../queues';
import { hubRepository, routeRepository } from '../repositories';
import { AppError } from '../utils/AppError';
import { invalidateRouteCaches } from './cacheKeys';

export const createRoute = async (input: CreateRouteInput): Promise<IRoute> => {
  const sourceId = input.sourceHub.toString();
  const destinationId = input.destinationHub.toString();

  if (sourceId === destinationId) {
    throw AppError.badRequest('Source hub and destination hub cannot be the same');
  }

  const [sourceHub, destinationHub, existing] = await Promise.all([
    hubRepository.findById(sourceId),
    hubRepository.findById(destinationId),
    routeRepository.findByHubPair(sourceId, destinationId),
  ]);

  if (!sourceHub) {
    throw AppError.notFound('Source hub not found', 'SOURCE_HUB_NOT_FOUND');
  }
  if (!destinationHub) {
    throw AppError.notFound('Destination hub not found', 'DESTINATION_HUB_NOT_FOUND');
  }
  if (existing) {
    throw AppError.conflict('A route between these hubs already exists');
  }

  const created = await routeRepository.create(input);
  const route = created.toJSON() as IRoute;

  await invalidateRouteCaches();

  eventBus.emit('route.created', {
    routeId: route._id.toString(),
    sourceHub: sourceId,
    destinationHub: destinationId,
    blocked: route.blocked,
    timestamp: new Date().toISOString(),
  });

  if (!route.blocked) {
    enqueueTrafficRecalculation([route._id.toString()], 'route_created');
  }

  return route;
};

export const getRouteById = async (id: string): Promise<IRoute> => {
  const route = await routeRepository.findById(id);
  if (!route) {
    throw AppError.notFound('Route not found', 'ROUTE_NOT_FOUND');
  }
  return route;
};

export const listRoutes = async (
  filters: RouteFilterOptions = {},
  pagination: PaginationOptions = {},
): Promise<PaginatedResult<IRoute>> => {
  return routeRepository.findAll(filters, pagination);
};

export const toggleRouteBlock = async (
  id: string,
  blocked: boolean,
): Promise<IRoute> => {
  const updated = await routeRepository.setBlockedStatus(id, blocked);
  if (!updated) {
    throw AppError.notFound('Route not found', 'ROUTE_NOT_FOUND');
  }

  await invalidateRouteCaches();

  eventBus.emit('route.blocked', {
    routeId: updated._id.toString(),
    sourceHub: updated.sourceHub.toString(),
    destinationHub: updated.destinationHub.toString(),
    blocked: updated.blocked,
    timestamp: new Date().toISOString(),
  });

  enqueueTrafficRecalculation(
    [updated._id.toString()],
    blocked ? 'route_blocked' : 'route_unblocked',
  );

  return updated;
};

export const removeRoute = async (id: string): Promise<IRoute> => {
  const deleted = await routeRepository.softDelete(id);
  if (!deleted) {
    throw AppError.notFound('Route not found', 'ROUTE_NOT_FOUND');
  }

  await invalidateRouteCaches();

  eventBus.emit('route.blocked', {
    routeId: deleted._id.toString(),
    sourceHub: deleted.sourceHub.toString(),
    destinationHub: deleted.destinationHub.toString(),
    blocked: true,
    timestamp: new Date().toISOString(),
  });

  enqueueTrafficRecalculation([deleted._id.toString()], 'route_blocked');
  return deleted;
};

export const routeService = {
  create: createRoute,
  getById: getRouteById,
  list: listRoutes,
  toggleBlock: toggleRouteBlock,
  remove: removeRoute,
};
