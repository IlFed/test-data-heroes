import { Knex } from 'knex';
import { UserPreference } from '../../domain/models';

export class UserPreferenceRepository {
  constructor(private readonly db: Knex) {}

  /** Get all preferences for a user */
  async findByUserId(userId: string): Promise<UserPreference[]> {
    return this.db<UserPreference>('user_preferences')
      .where({ user_id: userId })
      .select('*');
  }

  /** Get a specific user preference */
  async findByUserTypeChannel(
    userId: string,
    notificationType: string,
    channel: string,
  ): Promise<UserPreference | undefined> {
    return this.db<UserPreference>('user_preferences')
      .where({
        user_id: userId,
        notification_type: notificationType,
        channel,
      })
      .first();
  }

  /**
   * Upsert a user preference.
   * Uses ON CONFLICT to ensure idempotency — calling this with
   * the same parameters twice produces the same result.
   */
  async upsert(
    userId: string,
    notificationType: string,
    channel: string,
    enabled: boolean,
  ): Promise<void> {
    await this.db('user_preferences')
      .insert({
        user_id: userId,
        notification_type: notificationType,
        channel,
        enabled,
      })
      .onConflict(['user_id', 'notification_type', 'channel'])
      .merge({
        enabled,
        updated_at: this.db.fn.now(),
      });
  }
}
