import { createApp } from './app';
import { HttpTokenVerifier } from './clients/authClient';
import { loadConfig } from './config';
import { runMigrations } from './db/migrate';
import { createPool } from './db/pool';
import { SmtpEmailProvider } from './providers/emailProvider';
import { PostgresMessageRepository } from './repositories/postgresMessageRepository';
import { NotificationService } from './services/notificationService';

async function start(): Promise<void> {
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);

  await runMigrations(pool);

  const repo = new PostgresMessageRepository(pool);
  const emailProvider = new SmtpEmailProvider({
    host: config.smtpHost,
    port: config.smtpPort,
    from: config.mailFrom,
  });
  const notificationService = new NotificationService(repo, emailProvider, config.ownerEmail);
  const verifier = new HttpTokenVerifier(config.authServiceUrl, config.requestTimeoutMs);

  const app = createApp({ notificationService, verifier });

  app.listen(config.port, () => {
    console.log(`notification-service listening on port ${config.port}`);
  });
}

start().catch((error) => {
  console.error('Failed to start notification-service:', error);
  process.exit(1);
});
