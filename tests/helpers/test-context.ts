import knex, { Knex } from 'knex';
import { createApp } from '../../src/app';
import { createLogger } from '../../src/infrastructure/logger';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Creates a test context with a fresh database connection and Express app.
 * Call cleanup() in afterAll to destroy the connection.
 */
export function createTestContext() {
  const connectionUrl =
    process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5433/notifications_test';

  const db = knex({
    client: 'pg',
    connection: connectionUrl,
    migrations: {
      directory: __dirname + '/../../src/infrastructure/database/migrations',
    },
    seeds: {
      directory: __dirname + '/../../src/infrastructure/database/seeds',
    },
  });

  const logger = createLogger();
  const app = createApp(db, logger);

  return { db, app, logger };
}

/**
 * Truncates user-specific tables to isolate test cases.
 * Leaves default_preferences intact (they are seeded once).
 */
export async function cleanUserData(db: Knex) {
  await db('user_preferences').del();
  await db('user_quiet_hours').del();
  await db('global_policies').del();
}
