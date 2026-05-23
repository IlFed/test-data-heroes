import { DefaultPreferenceRepository } from '../../infrastructure/repositories/default-preference.repository';
import { UserPreferenceRepository } from '../../infrastructure/repositories/user-preference.repository';
import { QuietHoursRepository } from '../../infrastructure/repositories/quiet-hours.repository';
import {
  PreferenceView,
  UserPreferencesResponse,
  PreferenceChange,
  QuietHoursInput,
} from '../models';
import { Logger } from '../../infrastructure/logger';

export class PreferenceService {
  constructor(
    private readonly defaultPrefRepo: DefaultPreferenceRepository,
    private readonly userPrefRepo: UserPreferenceRepository,
    private readonly quietHoursRepo: QuietHoursRepository,
    private readonly logger: Logger,
  ) {}

  /**
   * Get merged preferences for a user.
   * Overlays user-specific overrides on top of system defaults.
   */
  async getUserPreferences(userId: string): Promise<UserPreferencesResponse> {
    const [defaults, userPrefs, quietHours] = await Promise.all([
      this.defaultPrefRepo.findAll(),
      this.userPrefRepo.findByUserId(userId),
      this.quietHoursRepo.findByUserId(userId),
    ]);

    // Build a lookup map for user overrides
    const userOverrides = new Map<string, boolean>();
    for (const pref of userPrefs) {
      const key = `${pref.notification_type}:${pref.channel}`;
      userOverrides.set(key, pref.enabled);
    }

    // Merge defaults with user overrides
    const preferences: PreferenceView[] = defaults.map((def) => {
      const key = `${def.notification_type}:${def.channel}`;
      const hasOverride = userOverrides.has(key);

      return {
        notificationType: def.notification_type,
        channel: def.channel,
        enabled: hasOverride ? userOverrides.get(key)! : def.enabled,
        source: hasOverride ? 'user' as const : 'default' as const,
      };
    });

    // Include user preferences that don't have a matching default
    for (const pref of userPrefs) {
      const key = `${pref.notification_type}:${pref.channel}`;
      const existsInDefaults = defaults.some(
        (d) => `${d.notification_type}:${d.channel}` === key,
      );
      if (!existsInDefaults) {
        preferences.push({
          notificationType: pref.notification_type,
          channel: pref.channel,
          enabled: pref.enabled,
          source: 'user',
        });
      }
    }

    return {
      userId,
      preferences,
      quietHours: quietHours
        ? {
            startTime: quietHours.start_time.slice(0, 5), // HH:mm
            endTime: quietHours.end_time.slice(0, 5),
            timezone: quietHours.timezone,
          }
        : null,
    };
  }

  /**
   * Update user preferences. Idempotent — repeated calls with the
   * same payload produce the same result (ON CONFLICT ... DO UPDATE).
   */
  async updatePreferences(
    userId: string,
    changes?: PreferenceChange[],
    quietHours?: QuietHoursInput | null,
  ): Promise<void> {
    // Apply preference changes
    if (changes && changes.length > 0) {
      for (const change of changes) {
        await this.userPrefRepo.upsert(
          userId,
          change.notificationType,
          change.channel,
          change.enabled,
        );

        this.logger.info(
          { userId, notificationType: change.notificationType, channel: change.channel, enabled: change.enabled },
          'User preference updated',
        );
      }
    }

    // Apply quiet hours
    if (quietHours !== undefined) {
      if (quietHours === null) {
        // Explicit null = remove quiet hours
        await this.quietHoursRepo.deleteByUserId(userId);
        this.logger.info({ userId }, 'Quiet hours removed');
      } else {
        await this.quietHoursRepo.upsert(
          userId,
          quietHours.startTime,
          quietHours.endTime,
          quietHours.timezone,
        );
        this.logger.info(
          { userId, startTime: quietHours.startTime, endTime: quietHours.endTime, timezone: quietHours.timezone },
          'Quiet hours updated',
        );
      }
    }
  }
}
