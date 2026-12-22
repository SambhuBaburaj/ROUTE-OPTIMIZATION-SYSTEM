import { z } from 'zod';
import { RequestValidationSchema } from '../interfaces';
import { DeliveryPriority, DeliveryStatus } from '../types/domain';
import {
  idParamsSchema,
  objectIdSchema,
  paginationQuerySchema,
} from './common.validator';

export const createDeliverySchema: RequestValidationSchema = {
  body: z
    .object({
      trackingId: z.string().trim().toUpperCase().min(3).max(40),
      sourceHub: objectIdSchema,
      destinationHub: objectIdSchema,
      priority: z.nativeEnum(DeliveryPriority).optional(),
      notes: z.string().trim().max(500).optional(),
    })
    .refine((data) => data.sourceHub !== data.destinationHub, {
      message: 'Source hub and destination hub cannot be the same',
      path: ['destinationHub'],
    }),
};

export const deliveryIdSchema: RequestValidationSchema = {
  params: idParamsSchema,
};

export const trackingParamsSchema: RequestValidationSchema = {
  params: z.object({
    trackingId: z.string().trim().toUpperCase().min(3).max(40),
  }),
};

export const updateDeliveryStatusSchema: RequestValidationSchema = {
  params: idParamsSchema,
  body: z.object({
    status: z.nativeEnum(DeliveryStatus),
  }),
};

export const listDeliveriesSchema: RequestValidationSchema = {
  query: paginationQuerySchema.extend({
    status: z.nativeEnum(DeliveryStatus).optional(),
    priority: z.nativeEnum(DeliveryPriority).optional(),
    sourceHub: objectIdSchema.optional(),
    destinationHub: objectIdSchema.optional(),
  }),
};
