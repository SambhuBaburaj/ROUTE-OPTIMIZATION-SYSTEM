import { z } from 'zod';
import { RequestValidationSchema } from '../interfaces';
import {
  booleanQuerySchema,
  idParamsSchema,
  paginationQuerySchema,
} from './common.validator';

const geoPointSchema = z.object({
  type: z.literal('Point').default('Point'),
  coordinates: z
    .tuple([
      z.number().min(-180).max(180), // longitude
      z.number().min(-90).max(90), // latitude
    ]),
});

export const createHubSchema: RequestValidationSchema = {
  body: z.object({
    name: z.string().trim().min(2).max(120),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(2)
      .max(12)
      .regex(/^[A-Z0-9-]+$/, 'Code may only contain uppercase letters, numbers, and hyphens'),
    city: z.string().trim().min(1).max(100),
    address: z.string().trim().max(250).optional(),
    location: geoPointSchema.optional(),
    capacity: z.coerce.number().int().min(1).optional(),
  }),
};

export const updateHubSchema: RequestValidationSchema = {
  params: idParamsSchema,
  body: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      city: z.string().trim().min(1).max(100).optional(),
      address: z.string().trim().max(250).optional(),
      location: geoPointSchema.optional(),
      capacity: z.coerce.number().int().min(1).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const hubIdSchema: RequestValidationSchema = {
  params: idParamsSchema,
};

export const listHubsSchema: RequestValidationSchema = {
  query: paginationQuerySchema.extend({
    city: z.string().trim().min(1).optional(),
    isActive: booleanQuerySchema.optional(),
    search: z.string().trim().min(1).optional(),
  }),
};
