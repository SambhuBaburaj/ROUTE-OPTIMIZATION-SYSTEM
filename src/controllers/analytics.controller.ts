import { analyticsService } from '../services';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const getTopRoutesController = asyncHandler(async (req, res) => {
  const { limit } = req.query as unknown as { limit?: number };
  const result = await analyticsService.getTopFastestRoutes(limit ?? 5);
  sendSuccess(res, result, `Top ${result.routes.length} fastest routes retrieved`);
});

export const getCyclesController = asyncHandler(async (req, res) => {
  const { minCycleLength } = req.query as unknown as { minCycleLength?: number };
  const result = await analyticsService.getCircularRoutes(minCycleLength ?? 2);
  sendSuccess(
    res,
    result,
    result.hasCycles
      ? `Detected ${result.cycleCount} circular route(s)`
      : 'No circular routes detected',
  );
});
