import { Router } from 'express';
import {
  getMeController,
  loginController,
  registerController,
} from '../controllers';
import { authenticate } from '../middlewares/auth';
import { authRateLimiter } from '../middlewares/security';
import { validateRequest } from '../middlewares/validateRequest';
import { loginSchema, registerSchema } from '../validators';

export const authRouter = Router();

authRouter.post(
  '/register',
  authRateLimiter,
  validateRequest(registerSchema),
  registerController,
);
authRouter.post(
  '/login',
  authRateLimiter,
  validateRequest(loginSchema),
  loginController,
);
authRouter.get('/me', authenticate, getMeController);
