import { z } from 'zod';
import { RequestValidationSchema } from '../interfaces';
import { objectIdSchema } from './common.validator';

const singleTrafficUpdateSchema = z
  .object({
    routeId: objectIdSchema,
    trafficMultiplier: z.coerce.number().min(0.1).max(10).optional(),
    blocked: z.boolean().optional(),
  })
  .refine(
    (data) => typeof data.trafficMultiplier === 'number' || typeof data.blocked === 'boolean',
    {
      message: 'Each update must include trafficMultiplier and/or blocked',
    },
  );

export const updateTrafficSchema: RequestValidationSchema = {
  body: z.union([
    z.object({
      updates: z.array(singleTrafficUpdateSchema).min(1).max(500),
    }),
    singleTrafficUpdateSchema,
  ]),
};
