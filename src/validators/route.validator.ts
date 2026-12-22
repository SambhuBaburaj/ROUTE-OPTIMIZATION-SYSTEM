import { z } from 'zod';
import { RequestValidationSchema } from '../interfaces';
import {
  booleanQuerySchema,
  idParamsSchema,
  objectIdSchema,
  paginationQuerySchema,
} from './common.validator';

export const createRouteSchema: RequestValidationSchema = {
  body: z
    .object({
      sourceHub: objectIdSchema,
      destinationHub: objectIdSchema,
      distance: z.coerce.number().min(0, 'Distance cannot be negative'),
      travelTime: z.coerce.number().min(0, 'Travel time cannot be negative'),
      fuelCost: z.coerce.number().min(0, 'Fuel cost cannot be negative'),
      trafficMultiplier: z.coerce.number().min(0.1).max(10).optional().default(1),
      blocked: z.boolean().optional().default(false),
    })
    .refine((data) => data.sourceHub !== data.destinationHub, {
      message: 'Source hub and destination hub cannot be the same',
      path: ['destinationHub'],
    }),
};

export const routeIdSchema: RequestValidationSchema = {
  params: idParamsSchema,
};

export const toggleRouteBlockSchema: RequestValidationSchema = {
  params: idParamsSchema,
  body: z.object({
    blocked: z.boolean(),
  }),
};

export const listRoutesSchema: RequestValidationSchema = {
  query: paginationQuerySchema.extend({
    sourceHub: objectIdSchema.optional(),
    destinationHub: objectIdSchema.optional(),
    blocked: booleanQuerySchema.optional(),
    isActive: booleanQuerySchema.optional(),
  }),
};
