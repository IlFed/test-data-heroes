import { Knex } from 'knex';
import { DefaultPreference } from '../../domain/models';

export class DefaultPreferenceRepository {
  constructor(private readonly db: Knex) {}

  /** Get all default preferences */
  async findAll(): Promise<DefaultPreference[]> {
    return this.db<DefaultPreference>('default_preferences').select('*');
  }

  /** Get default preference for a specific type + channel */
  async findByTypeAndChannel(
    notificationType: string,
    channel: string,
  ): Promise<DefaultPreference | undefined> {
    return this.db<DefaultPreference>('default_preferences')
      .where({ notification_type: notificationType, channel })
      .first();
  }
}
