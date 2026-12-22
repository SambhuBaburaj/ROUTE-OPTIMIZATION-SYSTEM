import { optimizationService } from '../services';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const optimizeRouteController = asyncHandler(async (req, res) => {
  const { source, destination, k, bypassCache } = req.query as unknown as {
    source: string;
    destination: string;
    k?: number;
    bypassCache?: boolean;
  };

  // Optional K-shortest paths mode when ?k= is provided
  if (typeof k === 'number' && k > 1) {
    const result = await optimizationService.getKShortestPaths(source, destination, k);
    if (!result.found) {
      throw AppError.notFound(
        'No available path found between the specified hubs',
        'NO_PATH_FOUND',
      );
    }
    sendSuccess(res, result, `Top ${result.paths.length} shortest paths calculated`);
    return;
  }

  const result = await optimizationService.optimizeRoute(
    source,
    destination,
    Boolean(bypassCache),
  );

  if (!result.found) {
    throw AppError.notFound(
      'No available path found between the specified hubs',
      'NO_PATH_FOUND',
    );
  }

  sendSuccess(res, result, 'Optimal delivery route calculated');
});
