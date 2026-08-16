import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';
import { sendError } from '../utils/response';
import { config } from '../config';

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): Response {
  if (err instanceof ZodError) {
    const details = err.errors.map((e) => ({
      path: e.path.join('.'),
      message: e.message,
    }));
    return sendError(res, 'Validation failed', 422, details);
  }

  if (err instanceof AppError) {
    return sendError(
      res,
      err.message,
      err.statusCode,
      err.details,
      config.isDev ? err.stack : undefined
    );
  }

  console.error('Unhandled error:', err);
  return sendError(
    res,
    config.isProd ? 'Internal server error' : err.message,
    500,
    undefined,
    config.isDev ? err.stack : undefined
  );
}

export function notFoundHandler(req: Request, res: Response): Response {
  return sendError(res, `Route ${req.method} ${req.originalUrl} not found`, 404);
}
