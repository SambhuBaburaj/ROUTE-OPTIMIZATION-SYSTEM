import { authService } from '../services';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const registerController = asyncHandler(async (req, res) => {
  // Public registration always assigns VIEWER to prevent privilege escalation.
  const result = await authService.register({
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
  });
  sendSuccess(res, result, 'User registered successfully', 201);
});

export const loginController = asyncHandler(async (req, res) => {
  const result = await authService.login({
    email: req.body.email,
    password: req.body.password,
  });
  sendSuccess(res, result, 'Login successful');
});

export const getMeController = asyncHandler(async (req, res) => {
  if (!req.user) {
    throw AppError.unauthorized();
  }
  const user = await authService.getProfile(req.user.id);
  sendSuccess(res, user, 'User profile retrieved');
});
