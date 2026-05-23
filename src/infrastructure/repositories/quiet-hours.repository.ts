import { Knex } from 'knex';
import { QuietHours } from '../../domain/models';

export class QuietHoursRepository {
  constructor(private readonly db: Knex) {}

  /** Get quiet hours for a user */
  async findByUserId(userId: string): Promise<QuietHours | undefined> {
    return this.db<QuietHours>('user_quiet_hours')
      .where({ user_id: userId })
      .first();
  }

  /**
   * Upsert quiet hours for a user.
   * Each user has at most one quiet hours record (UNIQUE on user_id).
   */
  async upsert(
    userId: string,
    startTime: string,
    endTime: string,
    timezone: string,
  ): Promise<void> {
    await this.db('user_quiet_hours')
      .insert({
        user_id: userId,
        start_time: startTime,
        end_time: endTime,
        timezone,
      })
      .onConflict(['user_id'])
      .merge({
        start_time: startTime,
        end_time: endTime,
        timezone,
        updated_at: this.db.fn.now(),
      });
  }

  /** Remove quiet hours for a user */
  async deleteByUserId(userId: string): Promise<void> {
    await this.db('user_quiet_hours')
      .where({ user_id: userId })
      .delete();
  }
}
