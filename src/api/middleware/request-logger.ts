import { Request, Response, NextFunction } from 'express';
import { Logger } from '../../infrastructure/logger';

/**
 * Request logging middleware.
 * Logs method, URL, status code, and response time for every request.
 *
 * ────────────────────────────────────────────────────────────
 * Metrics (production roadmap):
 *
 * In production, this middleware is the ideal place to expose
 * Prometheus-style counters and histograms:
 *
 *   Counter:   http_requests_total { method, route, status_code }
 *   Histogram: http_request_duration_seconds { method, route }
 *              buckets: [0.005, 0.01, 0.05, 0.1, 0.5, 1, 5]
 *
 * Implementation sketch:
 *   const requestCounter = new promClient.Counter({ ... });
 *   const requestDuration = new promClient.Histogram({ ... });
 *
 *   // Inside the middleware:
 *   const end = requestDuration.startTimer({ method, route });
 *   res.on('finish', () => {
 *     end({ status_code: res.statusCode });
 *     requestCounter.inc({ method, route, status_code: res.statusCode });
 *   });
 *
 * Expose via GET /metrics endpoint for scraping.
 * ────────────────────────────────────────────────────────────
 */
export function requestLogger(logger: Logger) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const start = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - start;
      logger.info(
        {
          method: req.method,
          url: req.originalUrl,
          statusCode: res.statusCode,
          durationMs: duration,
        },
        'Request completed',
      );
    });

    next();
  };
}

