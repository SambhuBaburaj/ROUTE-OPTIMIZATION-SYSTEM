import { UpdateTrafficInput } from '../interfaces';
import { trafficService } from '../services';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const updateTrafficController = asyncHandler(async (req, res) => {
  const body = req.body as { updates?: UpdateTrafficInput[] } & UpdateTrafficInput;
  const updates: UpdateTrafficInput[] = Array.isArray(body.updates)
    ? body.updates
    : [body];

  const result = await trafficService.updateTrafficConditions(updates);

  sendSuccess(
    res,
    result,
    result.status === 'queued'
      ? 'Traffic conditions updated and route recalculation queued'
      : 'No matching routes found to update',
    result.status === 'queued' ? 202 : 200,
  );
});
