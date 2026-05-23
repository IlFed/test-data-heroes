import { DateTime } from 'luxon';
import { DefaultPreferenceRepository } from '../../infrastructure/repositories/default-preference.repository';
import { UserPreferenceRepository } from '../../infrastructure/repositories/user-preference.repository';
import { QuietHoursRepository } from '../../infrastructure/repositories/quiet-hours.repository';
import { GlobalPolicyRepository } from '../../infrastructure/repositories/global-policy.repository';
import { EvaluationRequest, EvaluationResult, QuietHours } from '../models';
import { isTransactional } from '../types';
import { Logger } from '../../infrastructure/logger';

export class EvaluationService {
  constructor(
    private readonly defaultPrefRepo: DefaultPreferenceRepository,
    private readonly userPrefRepo: UserPreferenceRepository,
    private readonly quietHoursRepo: QuietHoursRepository,
    private readonly globalPolicyRepo: GlobalPolicyRepository,
    private readonly logger: Logger,
  ) {}

  /**
   * Evaluates whether a notification can be sent.
   *
   * Priority chain:
   * 1. Global policy (highest) — blocks by type/channel/region
   * 2. Quiet hours — blocks non-transactional during quiet hours
   * 3. User preference — explicit user enable/disable
   * 4. Default preference — system-wide default
   *
   * Metrics roadmap (production):
   *   Counter: evaluation_total { decision, reason, notification_type, channel }
   *   Histogram: evaluation_duration_seconds { notification_type }
   */
  async evaluate(request: EvaluationRequest): Promise<EvaluationResult> {
    const { userId, notificationType, channel, region, datetime } = request;

    // ── Step 1: Global policy check ──────────────────────────
    const policy = await this.globalPolicyRepo.findBlockingPolicy(
      notificationType,
      channel,
      region,
    );

    if (policy) {
      const result: EvaluationResult = {
        decision: 'deny',
        reason: 'blocked_by_global_policy',
      };
      this.logger.info({ ...request, ...result }, 'Evaluation: denied by global policy');
      return result;
    }

    // ── Step 2: Quiet hours check ────────────────────────────
    if (!isTransactional(notificationType)) {
      const quietHours = await this.quietHoursRepo.findByUserId(userId);

      if (quietHours && this.isInQuietHours(datetime, quietHours)) {
        const result: EvaluationResult = {
          decision: 'deny',
          reason: 'blocked_by_quiet_hours',
        };
        this.logger.info({ ...request, ...result }, 'Evaluation: denied by quiet hours');
        return result;
      }
    }

    // ── Step 3: User preference check ────────────────────────
    const userPref = await this.userPrefRepo.findByUserTypeChannel(
      userId,
      notificationType,
      channel,
    );

    if (userPref) {
      if (!userPref.enabled) {
        const result: EvaluationResult = {
          decision: 'deny',
          reason: 'disabled_by_user_preference',
        };
        this.logger.info({ ...request, ...result }, 'Evaluation: denied by user preference');
        return result;
      }
      // User explicitly enabled — allow
      const result: EvaluationResult = { decision: 'allow' };
      this.logger.info({ ...request, ...result }, 'Evaluation: allowed by user preference');
      return result;
    }

    // ── Step 4: Default preference fallback ──────────────────
    const defaultPref = await this.defaultPrefRepo.findByTypeAndChannel(
      notificationType,
      channel,
    );

    if (defaultPref && !defaultPref.enabled) {
      const result: EvaluationResult = {
        decision: 'deny',
        reason: 'disabled_by_default',
      };
      this.logger.info({ ...request, ...result }, 'Evaluation: denied by default preference');
      return result;
    }

    // No blocking rule found — allow
    const result: EvaluationResult = { decision: 'allow' };
    this.logger.info({ ...request, ...result }, 'Evaluation: allowed (no blocking rules)');
    return result;
  }

  /**
   * Checks if the given ISO datetime falls within the user's quiet hours,
   * converted to the user's timezone.
   *
   * Handles overnight ranges (e.g. 22:00 → 08:00):
   *   - If start < end: quiet window is [start, end) on the same day
   *   - If start > end: quiet window spans midnight — [start, 24:00) ∪ [00:00, end)
   */
  private isInQuietHours(isoDatetime: string, qh: QuietHours): boolean {
    const userTime = DateTime.fromISO(isoDatetime, { zone: 'utc' }).setZone(qh.timezone);

    if (!userTime.isValid) {
      this.logger.warn({ isoDatetime, timezone: qh.timezone }, 'Invalid datetime or timezone for quiet hours check');
      return false;
    }

    const currentMinutes = userTime.hour * 60 + userTime.minute;

    const [startH, startM] = qh.start_time.split(':').map(Number);
    const [endH, endM] = qh.end_time.split(':').map(Number);
    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;

    if (startMinutes <= endMinutes) {
      // Same-day range, e.g. 09:00 → 17:00
      return currentMinutes >= startMinutes && currentMinutes < endMinutes;
    } else {
      // Overnight range, e.g. 22:00 → 08:00
      return currentMinutes >= startMinutes || currentMinutes < endMinutes;
    }
  }
}
