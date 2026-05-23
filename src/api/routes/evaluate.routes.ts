import { Router, Request, Response, NextFunction } from 'express';
import { EvaluationService } from '../../domain/services/evaluation.service';
import { evaluateSchema } from '../validators/evaluate.validator';

export function createEvaluateRouter(evaluationService: EvaluationService): Router {
  const router = Router();

  /**
   * POST /evaluate
   *
   * Checks whether a notification can be sent, considering:
   * - Global policies (type/channel/region blocks)
   * - User quiet hours (timezone-aware)
   * - User preference overrides
   * - System default preferences
   */
  router.post('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = evaluateSchema.parse(req.body);
      const result = await evaluationService.evaluate(body);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
