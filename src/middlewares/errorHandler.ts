import { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { isProduction } from '../config/env';
import { logger } from '../config/logger';
import { AppError, isAppError } from '../utils/AppError';

interface MongooseErrorLike extends Error {
  code?: number;
  keyValue?: Record<string, unknown>;
  path?: string;
  value?: unknown;
  errors?: Record<string, { message: string }>;
}

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`, 'ROUTE_NOT_FOUND'));
};

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Internal server error';
  let details: unknown;

  if (isAppError(err)) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Request validation failed';
    details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
  } else if (err instanceof Error) {
    const mongoErr = err as MongooseErrorLike;

    if (mongoErr.name === 'CastError') {
      statusCode = 400;
      code = 'INVALID_IDENTIFIER';
      message = `Invalid ${mongoErr.path ?? 'identifier'}: ${String(mongoErr.value ?? '')}`;
    } else if (mongoErr.name === 'ValidationError' && mongoErr.errors) {
      statusCode = 400;
      code = 'DB_VALIDATION_ERROR';
      message = 'Database validation failed';
      details = Object.values(mongoErr.errors).map((item) => item.message);
    } else if (mongoErr.code === 11000 && mongoErr.keyValue) {
      statusCode = 409;
      code = 'DUPLICATE_KEY';
      const field = Object.keys(mongoErr.keyValue).join(', ');
      message = `Duplicate value for field: ${field}`;
      details = mongoErr.keyValue;
    } else if (mongoErr.name === 'JsonWebTokenError') {
      statusCode = 401;
      code = 'INVALID_TOKEN';
      message = 'Invalid authentication token';
    } else if (mongoErr.name === 'TokenExpiredError') {
      statusCode = 401;
      code = 'TOKEN_EXPIRED';
      message = 'Authentication token has expired';
    } else if (!isProduction) {
      message = mongoErr.message;
    }
  }

  if (statusCode >= 500) {
    logger.error({ err, method: req.method, url: req.originalUrl }, 'Unhandled request error');
  } else {
    logger.warn({ statusCode, code, method: req.method, url: req.originalUrl }, message);
  }

  const response: Record<string, unknown> = {
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
      ...(!isProduction && err instanceof Error && statusCode >= 500 ? { stack: err.stack } : {}),
    },
  };

  res.status(statusCode).json(response);
};
