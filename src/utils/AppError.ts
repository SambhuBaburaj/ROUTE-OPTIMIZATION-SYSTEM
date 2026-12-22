import { AppErrorShape } from '../interfaces';

export const createAppError = (
  message: string,
  statusCode = 500,
  code = 'INTERNAL_ERROR',
  details?: unknown,
  isOperational = true,
): AppErrorShape => {
  const error = new Error(message) as AppErrorShape;
  error.name = 'AppError';
  Object.assign(error, {
    statusCode,
    code,
    isOperational,
    details,
  });

  if (Error.captureStackTrace) {
    Error.captureStackTrace(error, createAppError);
  }

  return error;
};

export const isAppError = (err: unknown): err is AppErrorShape => {
  return (
    err instanceof Error &&
    err.name === 'AppError' &&
    typeof (err as Partial<AppErrorShape>).statusCode === 'number' &&
    typeof (err as Partial<AppErrorShape>).code === 'string'
  );
};

export const AppError = {
  create: createAppError,
  badRequest: (message: string, details?: unknown, code = 'BAD_REQUEST'): AppErrorShape =>
    createAppError(message, 400, code, details),
  unauthorized: (message = 'Authentication required', code = 'UNAUTHORIZED'): AppErrorShape =>
    createAppError(message, 401, code),
  forbidden: (message = 'Insufficient permissions', code = 'FORBIDDEN'): AppErrorShape =>
    createAppError(message, 403, code),
  notFound: (message = 'Resource not found', code = 'NOT_FOUND'): AppErrorShape =>
    createAppError(message, 404, code),
  conflict: (message: string, details?: unknown, code = 'CONFLICT'): AppErrorShape =>
    createAppError(message, 409, code, details),
  unprocessable: (
    message: string,
    details?: unknown,
    code = 'UNPROCESSABLE_ENTITY',
  ): AppErrorShape => createAppError(message, 422, code, details),
};
