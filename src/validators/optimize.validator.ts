import { z } from 'zod';
import { RequestValidationSchema } from '../interfaces';
import { booleanQuerySchema, objectIdSchema } from './common.validator';

export const optimizeQuerySchema: RequestValidationSchema = {
  query: z.object({
    source: objectIdSchema,
    destination: objectIdSchema,
    k: z.coerce.number().int().min(1).max(10).optional(),
    bypassCache: booleanQuerySchema.optional(),
  }),
};
