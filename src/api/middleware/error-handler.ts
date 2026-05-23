import { Request, Response, NextFunction } from 'express';
import { Logger } from '../../infrastructure/logger';
import { ZodError } from 'zod';

/**
 * Centralized error handler middleware.
 * Formats Zod validation errors and unexpected errors uniformly.
 */
export function errorHandler(logger: Logger) {
  return (err: Error, _req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof ZodError) {
      res.status(400).json({
        error: 'Validation error',
        details: err.errors.map((e) => ({
          path: e.path.join('.'),
          message: e.message,
        })),
      });
      return;
    }

    logger.error({ err: err.message, stack: err.stack }, 'Unhandled error');

    res.status(500).json({
      error: 'Internal server error',
    });
  };
}
