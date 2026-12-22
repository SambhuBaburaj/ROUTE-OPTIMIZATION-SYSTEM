import { hubService } from '../services';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const createHubController = asyncHandler(async (req, res) => {
  const hub = await hubService.create(req.body);
  sendSuccess(res, hub, 'Hub created successfully', 201);
});

export const getHubByIdController = asyncHandler(async (req, res) => {
  const hub = await hubService.getById(req.params.id);
  sendSuccess(res, hub, 'Hub retrieved');
});

export const listHubsController = asyncHandler(async (req, res) => {
  const { page, limit, sortBy, sortOrder, city, isActive, search } = req.query as Record<
    string,
    unknown
  >;

  const result = await hubService.list(
    {
      city: city as string | undefined,
      isActive: isActive as boolean | undefined,
      search: search as string | undefined,
    },
    {
      page: page as number | undefined,
      limit: limit as number | undefined,
      sortBy: sortBy as string | undefined,
      sortOrder: sortOrder as 'asc' | 'desc' | undefined,
    },
  );

  sendSuccess(res, result.items, 'Hubs retrieved', 200, {
    page: result.page,
    limit: result.limit,
    totalItems: result.totalItems,
    totalPages: result.totalPages,
    hasNextPage: result.hasNextPage,
    hasPreviousPage: result.hasPreviousPage,
  });
});

export const updateHubController = asyncHandler(async (req, res) => {
  const hub = await hubService.update(req.params.id, req.body);
  sendSuccess(res, hub, 'Hub updated successfully');
});

export const deleteHubController = asyncHandler(async (req, res) => {
  const hub = await hubService.remove(req.params.id);
  sendSuccess(res, hub, 'Hub deactivated successfully');
});
