import knex, { Knex } from 'knex';

export function createDatabase(connectionUrl: string): Knex {
  return knex({
    client: 'pg',
    connection: connectionUrl,
    pool: {
      min: 2,
      max: 10,
    },
    migrations: {
      directory: __dirname + '/migrations',
    },
    seeds: {
      directory: __dirname + '/seeds',
    },
  });
}
