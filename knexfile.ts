import type { Knex } from 'knex';
import dotenv from 'dotenv';

dotenv.config();

const baseConfig: Knex.Config = {
  client: 'pg',
  connection: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5433/notifications',
  migrations: {
    directory: './src/infrastructure/database/migrations',
  },
  seeds: {
    directory: './src/infrastructure/database/seeds',
  },
  pool: {
    min: 2,
    max: 10,
  },
};

const config: Record<string, Knex.Config> = {
  development: baseConfig,
  test: {
    ...baseConfig,
    connection: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5433/notifications_test',
  },
  production: {
    ...baseConfig,
    pool: { min: 5, max: 30 },
  },
};

export default config;
module.exports = config;
