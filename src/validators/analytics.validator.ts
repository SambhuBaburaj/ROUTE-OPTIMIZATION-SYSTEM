import { z } from 'zod';
import { RequestValidationSchema } from '../interfaces';

export const topRoutesQuerySchema: RequestValidationSchema = {
  query: z.object({
    limit: z.coerce.number().int().min(1).max(50).optional().default(5),
  }),
};

export const cyclesQuerySchema: RequestValidationSchema = {
  query: z.object({
    minCycleLength: z.coerce.number().int().min(2).max(20).optional().default(2),
  }),
};
