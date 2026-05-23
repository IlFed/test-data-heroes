import { config } from './config';
import { createDatabase } from './infrastructure/database/connection';
import { createLogger } from './infrastructure/logger';
import { createApp } from './app';

async function main() {
  const logger = createLogger();
  const db = createDatabase(config.database.url);

  // Run migrations on startup
  logger.info('Running database migrations...');
  await db.migrate.latest();
  logger.info('Migrations completed');

  // Seed default data
  logger.info('Seeding default preferences...');
  await db.seed.run();
  logger.info('Seeds completed');

  const app = createApp(db, logger);

  app.listen(config.port, () => {
    logger.info({ port: config.port, env: config.nodeEnv }, 'Notification Preferences Service started');
  });

  // Graceful shutdown
  const shutdown = async () => {
    logger.info('Shutting down...');
    await db.destroy();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
