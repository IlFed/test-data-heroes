import knex, { Knex } from 'knex';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Global test setup: creates a shared database connection,
 * runs migrations, and seeds default data.
 *
 * The connection URL is stored as a global so individual test files
 * can retrieve it without importing this module directly.
 */
export default async function globalSetup() {
  const connectionUrl =
    process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5433/notifications_test';

  const db = knex({
    client: 'pg',
    connection: connectionUrl,
    migrations: {
      directory: __dirname + '/../src/infrastructure/database/migrations',
    },
    seeds: {
      directory: __dirname + '/../src/infrastructure/database/seeds',
    },
  });

  // Run migrations and seeds
  await db.migrate.latest();
  await db.seed.run();

  // Store the connection URL for test files
  (globalThis as any).__TEST_DATABASE_URL__ = connectionUrl;

  await db.destroy();
}
