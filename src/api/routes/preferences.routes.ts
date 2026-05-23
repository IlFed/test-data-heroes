import { Router, Request, Response, NextFunction } from 'express';
import { PreferenceService } from '../../domain/services/preference.service';
import { updatePreferencesSchema } from '../validators/preferences.validator';

export function createPreferencesRouter(preferenceService: PreferenceService): Router {
  const router = Router();

  /**
   * GET /users/:id/preferences
   *
   * Returns merged preferences (defaults + user overrides) and quiet hours.
   */
  router.get('/:id/preferences', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.params.id;
      const result = await preferenceService.getUserPreferences(userId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /users/:id/preferences
   *
   * Idempotent upsert of user preferences and/or quiet hours.
   */
  router.post('/:id/preferences', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.params.id;
      const body = updatePreferencesSchema.parse(req.body);

      await preferenceService.updatePreferences(
        userId,
        body.preferences,
        body.quietHours,
      );

      // Return the updated state
      const result = await preferenceService.getUserPreferences(userId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
