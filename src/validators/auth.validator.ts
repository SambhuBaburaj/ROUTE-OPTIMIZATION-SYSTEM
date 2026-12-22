import { z } from 'zod';
import { RequestValidationSchema } from '../interfaces';

export const registerSchema: RequestValidationSchema = {
  body: z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(6).max(128),
  }),
};

export const loginSchema: RequestValidationSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(1).max(128),
  }),
};
