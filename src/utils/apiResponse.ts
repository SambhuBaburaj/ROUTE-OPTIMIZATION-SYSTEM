import { Response } from 'express';
import { ApiResponseBody } from '../interfaces';

export const sendSuccess = <T>(
  res: Response,
  data: T,
  message = 'Success',
  statusCode = 200,
  meta?: Record<string, unknown>,
): Response<ApiResponseBody<T>> => {
  const payload: ApiResponseBody<T> = {
    success: true,
    message,
    data,
  };

  if (meta) {
    payload.meta = meta;
  }

  return res.status(statusCode).json(payload);
};
