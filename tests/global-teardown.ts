import knex from 'knex';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Global test teardown: rollback migrations and close connection.
 */
export default async function globalTeardown() {
  const connectionUrl =
    process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5433/notifications_test';

  const db = knex({
    client: 'pg',
    connection: connectionUrl,
    migrations: {
      directory: __dirname + '/../src/infrastructure/database/migrations',
    },
  });

  await db.migrate.rollback(undefined, true);
  await db.destroy();
}
