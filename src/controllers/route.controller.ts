import { routeService } from '../services';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const createRouteController = asyncHandler(async (req, res) => {
  const route = await routeService.create(req.body);
  sendSuccess(res, route, 'Route created successfully', 201);
});

export const getRouteByIdController = asyncHandler(async (req, res) => {
  const route = await routeService.getById(req.params.id);
  sendSuccess(res, route, 'Route retrieved');
});

export const listRoutesController = asyncHandler(async (req, res) => {
  const { page, limit, sortBy, sortOrder, sourceHub, destinationHub, blocked, isActive } =
    req.query as Record<string, unknown>;

  const result = await routeService.list(
    {
      sourceHub: sourceHub as string | undefined,
      destinationHub: destinationHub as string | undefined,
      blocked: blocked as boolean | undefined,
      isActive: isActive as boolean | undefined,
    },
    {
      page: page as number | undefined,
      limit: limit as number | undefined,
      sortBy: sortBy as string | undefined,
      sortOrder: sortOrder as 'asc' | 'desc' | undefined,
    },
  );

  sendSuccess(res, result.items, 'Routes retrieved', 200, {
    page: result.page,
    limit: result.limit,
    totalItems: result.totalItems,
    totalPages: result.totalPages,
    hasNextPage: result.hasNextPage,
    hasPreviousPage: result.hasPreviousPage,
  });
});

export const toggleRouteBlockController = asyncHandler(async (req, res) => {
  const route = await routeService.toggleBlock(req.params.id, req.body.blocked);
  sendSuccess(
    res,
    route,
    req.body.blocked ? 'Route blocked and recalculation queued' : 'Route unblocked and recalculation queued',
  );
});

export const deleteRouteController = asyncHandler(async (req, res) => {
  const route = await routeService.remove(req.params.id);
  sendSuccess(res, route, 'Route deactivated and recalculation queued');
});
