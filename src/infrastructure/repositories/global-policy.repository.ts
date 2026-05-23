import { Knex } from 'knex';
import { GlobalPolicy } from '../../domain/models';

export class GlobalPolicyRepository {
  constructor(private readonly db: Knex) {}

  /** Get all global policies */
  async findAll(): Promise<GlobalPolicy[]> {
    return this.db<GlobalPolicy>('global_policies').select('*');
  }

  /**
   * Find a blocking policy for the given combination.
   * Returns the policy if one exists (= notification is blocked),
   * or undefined if no blocking policy exists (= allowed).
   */
  async findBlockingPolicy(
    notificationType: string,
    channel: string,
    region: string,
  ): Promise<GlobalPolicy | undefined> {
    return this.db<GlobalPolicy>('global_policies')
      .where({
        notification_type: notificationType,
        channel,
        region,
      })
      .first();
  }

  /** Upsert a global policy (for test setup and admin use) */
  async upsert(
    notificationType: string,
    channel: string,
    region: string,
    reason?: string,
  ): Promise<void> {
    await this.db('global_policies')
      .insert({
        notification_type: notificationType,
        channel,
        region,
        reason: reason || null,
      })
      .onConflict(['notification_type', 'channel', 'region'])
      .merge({
        reason: reason || null,
        updated_at: this.db.fn.now(),
      });
  }

  /** Remove a global policy */
  async delete(
    notificationType: string,
    channel: string,
    region: string,
  ): Promise<void> {
    await this.db('global_policies')
      .where({
        notification_type: notificationType,
        channel,
        region,
      })
      .delete();
  }
}
