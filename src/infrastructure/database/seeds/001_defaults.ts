import { Knex } from 'knex';

/**
 * Seeds default notification preferences.
 * Uses ON CONFLICT to be idempotent — safe to run multiple times.
 */
export async function seed(knex: Knex): Promise<void> {
  const defaults = [
    // Transactional — enabled on email, sms, push by default
    { notification_type: 'transactional', channel: 'email', enabled: true },
    { notification_type: 'transactional', channel: 'sms', enabled: true },
    { notification_type: 'transactional', channel: 'push', enabled: true },
    { notification_type: 'transactional', channel: 'messenger', enabled: false },

    // Marketing — only push enabled by default
    { notification_type: 'marketing', channel: 'email', enabled: false },
    { notification_type: 'marketing', channel: 'sms', enabled: false },
    { notification_type: 'marketing', channel: 'push', enabled: true },
    { notification_type: 'marketing', channel: 'messenger', enabled: false },

    // System — email and push enabled
    { notification_type: 'system', channel: 'email', enabled: true },
    { notification_type: 'system', channel: 'sms', enabled: false },
    { notification_type: 'system', channel: 'push', enabled: true },
    { notification_type: 'system', channel: 'messenger', enabled: false },

    // Social — email, push, and messenger enabled
    { notification_type: 'social', channel: 'email', enabled: true },
    { notification_type: 'social', channel: 'sms', enabled: false },
    { notification_type: 'social', channel: 'push', enabled: true },
    { notification_type: 'social', channel: 'messenger', enabled: true },
  ];

  for (const row of defaults) {
    await knex('default_preferences')
      .insert(row)
      .onConflict(['notification_type', 'channel'])
      .merge({ enabled: row.enabled, updated_at: knex.fn.now() });
  }
}
