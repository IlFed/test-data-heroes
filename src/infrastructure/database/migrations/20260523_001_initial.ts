import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Default preferences for new users
  await knex.schema.createTable('default_preferences', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('notification_type', 50).notNullable();
    table.string('channel', 20).notNullable();
    table.boolean('enabled').notNullable().defaultTo(true);
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.unique(['notification_type', 'channel']);
  });

  // Individual user preference overrides
  await knex.schema.createTable('user_preferences', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('user_id', 100).notNullable();
    table.string('notification_type', 50).notNullable();
    table.string('channel', 20).notNullable();
    table.boolean('enabled').notNullable();
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.unique(['user_id', 'notification_type', 'channel']);
    table.index(['user_id']);
  });

  // User quiet hours configuration
  await knex.schema.createTable('user_quiet_hours', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('user_id', 100).notNullable().unique();
    table.time('start_time').notNullable();
    table.time('end_time').notNullable();
    table.string('timezone', 50).notNullable();
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  // Global blocking policies (presence = deny)
  await knex.schema.createTable('global_policies', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('notification_type', 50).notNullable();
    table.string('channel', 20).notNullable();
    table.string('region', 20).notNullable();
    table.string('reason', 255);
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.unique(['notification_type', 'channel', 'region']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('global_policies');
  await knex.schema.dropTableIfExists('user_quiet_hours');
  await knex.schema.dropTableIfExists('user_preferences');
  await knex.schema.dropTableIfExists('default_preferences');
}
