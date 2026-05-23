import express from 'express';
import { Knex } from 'knex';
import { createPreferencesRouter } from './api/routes/preferences.routes';
import { createEvaluateRouter } from './api/routes/evaluate.routes';
import { errorHandler } from './api/middleware/error-handler';
import { requestLogger } from './api/middleware/request-logger';
import { DefaultPreferenceRepository } from './infrastructure/repositories/default-preference.repository';
import { UserPreferenceRepository } from './infrastructure/repositories/user-preference.repository';
import { QuietHoursRepository } from './infrastructure/repositories/quiet-hours.repository';
import { GlobalPolicyRepository } from './infrastructure/repositories/global-policy.repository';
import { PreferenceService } from './domain/services/preference.service';
import { EvaluationService } from './domain/services/evaluation.service';
import { Logger } from './infrastructure/logger';

/**
 * Creates and configures the Express application.
 * Accepts a Knex database instance and logger via dependency injection
 * to support both production and test environments.
 */
export function createApp(db: Knex, logger: Logger) {
  const app = express();

  // ── Middleware ──────────────────────────────────────────────
  app.use(express.json());
  app.use(requestLogger(logger));

  // ── Repositories ───────────────────────────────────────────
  const defaultPrefRepo = new DefaultPreferenceRepository(db);
  const userPrefRepo = new UserPreferenceRepository(db);
  const quietHoursRepo = new QuietHoursRepository(db);
  const globalPolicyRepo = new GlobalPolicyRepository(db);

  // ── Domain services ────────────────────────────────────────
  const preferenceService = new PreferenceService(
    defaultPrefRepo,
    userPrefRepo,
    quietHoursRepo,
    logger,
  );

  const evaluationService = new EvaluationService(
    defaultPrefRepo,
    userPrefRepo,
    quietHoursRepo,
    globalPolicyRepo,
    logger,
  );

  // ── Routes ─────────────────────────────────────────────────
  app.use('/users', createPreferencesRouter(preferenceService));
  app.use('/evaluate', createEvaluateRouter(evaluationService));

  // Health check
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // ── Error handling ─────────────────────────────────────────
  app.use(errorHandler(logger));

  return app;
}
